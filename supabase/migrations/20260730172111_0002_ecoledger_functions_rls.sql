/*
# EcoLedger — Functions, Triggers, View, and RLS Policies

## Functions / Triggers
- update_updated_at() — Sets updated_at on row update.
- prevent_evidence_modification() — Blocks UPDATE/DELETE on promise_evidence (auditability).
- apply_evidence_debt_reduction() — Auto-reduces promise debt on evidence insert (capped at 50%).
- cap_daily_action_points() — Blocks insert exceeding 100 pts/day per action_type per employee.

## Views
- team_action_summary — Pre-aggregates employee_actions by company + action_type (privacy).

## Security (RLS)
All tables have RLS enabled. Policies scope data to the user's company via profiles.company_id.
- expense_records: only admin + finance roles can read.
- employee_actions: employees see only their own rows; admins see all in company.
- loopshare_listings: SELECT is public across companies (marketplace).
- emissions_factors: SELECT public to all authenticated.
*/

-- ============================================================
-- Functions
-- ============================================================
CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.prevent_evidence_modification()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'promise_evidence is an append-only ledger: modification is not permitted';
END;
$$;

CREATE OR REPLACE FUNCTION public.apply_evidence_debt_reduction()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  current_debt numeric;
  max_reduction numeric;
BEGIN
  SELECT debt_score INTO current_debt FROM public.promises WHERE id = NEW.promise_id;
  max_reduction := current_debt * 0.50;
  IF NEW.debt_reduction_amount > max_reduction THEN
    NEW.debt_reduction_amount := max_reduction;
  END IF;
  UPDATE public.promises
    SET debt_score = GREATEST(0, debt_score - NEW.debt_reduction_amount)
    WHERE id = NEW.promise_id;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.cap_daily_action_points()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  today_points integer;
BEGIN
  SELECT COALESCE(SUM(points_awarded), 0) INTO today_points
  FROM public.employee_actions
  WHERE employee_id = NEW.employee_id
    AND action_type = NEW.action_type
    AND created_at >= date_trunc('day', now());
  IF today_points + NEW.points_awarded > 100 THEN
    RAISE EXCEPTION 'Daily point cap (100) exceeded for action type "%"', NEW.action_type;
  END IF;
  RETURN NEW;
END;
$$;

-- ============================================================
-- Triggers
-- ============================================================
DO $$ BEGIN
  CREATE TRIGGER promises_updated_at
    BEFORE UPDATE ON public.promises
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TRIGGER no_update_evidence
    BEFORE UPDATE ON public.promise_evidence
    FOR EACH ROW EXECUTE FUNCTION public.prevent_evidence_modification();
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TRIGGER no_delete_evidence
    BEFORE DELETE ON public.promise_evidence
    FOR EACH ROW EXECUTE FUNCTION public.prevent_evidence_modification();
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TRIGGER evidence_apply_reduction
    AFTER INSERT ON public.promise_evidence
    FOR EACH ROW EXECUTE FUNCTION public.apply_evidence_debt_reduction();
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TRIGGER enforce_daily_cap
    BEFORE INSERT ON public.employee_actions
    FOR EACH ROW EXECUTE FUNCTION public.cap_daily_action_points();
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TRIGGER company_settings_updated_at
    BEFORE UPDATE ON public.company_settings
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ============================================================
-- View: team_action_summary (privacy: aggregate only)
-- ============================================================
CREATE OR REPLACE VIEW public.team_action_summary AS
SELECT
  company_id,
  action_type,
  SUM(points_awarded) AS total_points,
  COUNT(*) AS action_count,
  COUNT(*) FILTER (WHERE verified) AS verified_count
FROM public.employee_actions
GROUP BY company_id, action_type;

-- ============================================================
-- RLS: Enable on all tables
-- ============================================================
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promise_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loopshare_listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loopshare_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emissions_factors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_settings ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- RLS Policies: companies
-- ============================================================
DROP POLICY IF EXISTS "companies_select_own" ON public.companies;
CREATE POLICY "companies_select_own" ON public.companies
  FOR SELECT TO authenticated
  USING (id = (SELECT company_id FROM public.profiles WHERE profiles.id = auth.uid()));

DROP POLICY IF EXISTS "companies_manage_own" ON public.companies;
CREATE POLICY "companies_manage_own" ON public.companies
  FOR ALL TO authenticated
  USING (id = (SELECT company_id FROM public.profiles WHERE profiles.id = auth.uid()))
  WITH CHECK (id = (SELECT company_id FROM public.profiles WHERE profiles.id = auth.uid()));

-- ============================================================
-- RLS Policies: profiles
-- ============================================================
DROP POLICY IF EXISTS "profiles_select_own_company" ON public.profiles;
CREATE POLICY "profiles_select_own_company" ON public.profiles
  FOR SELECT TO authenticated
  USING (company_id = (SELECT company_id FROM public.profiles p WHERE p.id = auth.uid()));

DROP POLICY IF EXISTS "profiles_insert_self" ON public.profiles;
CREATE POLICY "profiles_insert_self" ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS "profiles_update_self" ON public.profiles;
CREATE POLICY "profiles_update_self" ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid()) WITH CHECK (id = auth.uid());

-- ============================================================
-- RLS Policies: promises
-- ============================================================
DROP POLICY IF EXISTS "promises_select_own_company" ON public.promises;
CREATE POLICY "promises_select_own_company" ON public.promises
  FOR SELECT TO authenticated
  USING (company_id = (SELECT company_id FROM public.profiles WHERE profiles.id = auth.uid()));

DROP POLICY IF EXISTS "promises_insert_own_company" ON public.promises;
CREATE POLICY "promises_insert_own_company" ON public.promises
  FOR INSERT TO authenticated
  WITH CHECK (company_id = (SELECT company_id FROM public.profiles WHERE profiles.id = auth.uid()));

DROP POLICY IF EXISTS "promises_update_own_company" ON public.promises;
CREATE POLICY "promises_update_own_company" ON public.promises
  FOR UPDATE TO authenticated
  USING (company_id = (SELECT company_id FROM public.profiles WHERE profiles.id = auth.uid()))
  WITH CHECK (company_id = (SELECT company_id FROM public.profiles WHERE profiles.id = auth.uid()));

DROP POLICY IF EXISTS "promises_delete_own_company" ON public.promises;
CREATE POLICY "promises_delete_own_company" ON public.promises
  FOR DELETE TO authenticated
  USING (company_id = (SELECT company_id FROM public.profiles WHERE profiles.id = auth.uid()));

-- ============================================================
-- RLS Policies: promise_evidence (insert-only)
-- ============================================================
DROP POLICY IF EXISTS "evidence_select_own_company" ON public.promise_evidence;
CREATE POLICY "evidence_select_own_company" ON public.promise_evidence
  FOR SELECT TO authenticated
  USING (promise_id IN (
    SELECT id FROM public.promises
    WHERE company_id = (SELECT company_id FROM public.profiles WHERE profiles.id = auth.uid())
  ));

DROP POLICY IF EXISTS "evidence_insert_own_company" ON public.promise_evidence;
CREATE POLICY "evidence_insert_own_company" ON public.promise_evidence
  FOR INSERT TO authenticated
  WITH CHECK (promise_id IN (
    SELECT id FROM public.promises
    WHERE company_id = (SELECT company_id FROM public.profiles WHERE profiles.id = auth.uid())
  ));

-- ============================================================
-- RLS Policies: expense_records (admin + finance only)
-- ============================================================
DROP POLICY IF EXISTS "expenses_select_admin_finance" ON public.expense_records;
CREATE POLICY "expenses_select_admin_finance" ON public.expense_records
  FOR SELECT TO authenticated
  USING (company_id = (SELECT company_id FROM public.profiles WHERE profiles.id = auth.uid())
    AND (SELECT role FROM public.profiles WHERE profiles.id = auth.uid()) IN ('admin','finance'));

DROP POLICY IF EXISTS "expenses_insert_own_company" ON public.expense_records;
CREATE POLICY "expenses_insert_own_company" ON public.expense_records
  FOR INSERT TO authenticated
  WITH CHECK (company_id = (SELECT company_id FROM public.profiles WHERE profiles.id = auth.uid()));

DROP POLICY IF EXISTS "expenses_update_own_company" ON public.expense_records;
CREATE POLICY "expenses_update_own_company" ON public.expense_records
  FOR UPDATE TO authenticated
  USING (company_id = (SELECT company_id FROM public.profiles WHERE profiles.id = auth.uid()))
  WITH CHECK (company_id = (SELECT company_id FROM public.profiles WHERE profiles.id = auth.uid()));

DROP POLICY IF EXISTS "expenses_delete_own_company" ON public.expense_records;
CREATE POLICY "expenses_delete_own_company" ON public.expense_records
  FOR DELETE TO authenticated
  USING (company_id = (SELECT company_id FROM public.profiles WHERE profiles.id = auth.uid()));

-- ============================================================
-- RLS Policies: employee_actions
-- ============================================================
DROP POLICY IF EXISTS "actions_select_own_or_company_admin" ON public.employee_actions;
CREATE POLICY "actions_select_own_or_company_admin" ON public.employee_actions
  FOR SELECT TO authenticated
  USING (
    employee_id = auth.uid()
    OR (
      company_id = (SELECT company_id FROM public.profiles WHERE profiles.id = auth.uid())
      AND (SELECT role FROM public.profiles WHERE profiles.id = auth.uid()) = 'admin'
    )
  );

DROP POLICY IF EXISTS "actions_insert_own" ON public.employee_actions;
CREATE POLICY "actions_insert_own" ON public.employee_actions
  FOR INSERT TO authenticated
  WITH CHECK (employee_id = auth.uid()
    AND company_id = (SELECT company_id FROM public.profiles WHERE profiles.id = auth.uid()));

DROP POLICY IF EXISTS "actions_update_company_admin" ON public.employee_actions;
CREATE POLICY "actions_update_company_admin" ON public.employee_actions
  FOR UPDATE TO authenticated
  USING (company_id = (SELECT company_id FROM public.profiles WHERE profiles.id = auth.uid())
    AND (SELECT role FROM public.profiles WHERE profiles.id = auth.uid()) = 'admin')
  WITH CHECK (company_id = (SELECT company_id FROM public.profiles WHERE profiles.id = auth.uid()));

-- ============================================================
-- RLS Policies: loopshare_listings (public SELECT, own-company writes)
-- ============================================================
DROP POLICY IF EXISTS "listings_select_public" ON public.loopshare_listings;
CREATE POLICY "listings_select_public" ON public.loopshare_listings
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "listings_insert_own_company" ON public.loopshare_listings;
CREATE POLICY "listings_insert_own_company" ON public.loopshare_listings
  FOR INSERT TO authenticated
  WITH CHECK (company_id = (SELECT company_id FROM public.profiles WHERE profiles.id = auth.uid()));

DROP POLICY IF EXISTS "listings_update_own_company" ON public.loopshare_listings;
CREATE POLICY "listings_update_own_company" ON public.loopshare_listings
  FOR UPDATE TO authenticated
  USING (company_id = (SELECT company_id FROM public.profiles WHERE profiles.id = auth.uid()))
  WITH CHECK (company_id = (SELECT company_id FROM public.profiles WHERE profiles.id = auth.uid()));

DROP POLICY IF EXISTS "listings_delete_own_company" ON public.loopshare_listings;
CREATE POLICY "listings_delete_own_company" ON public.loopshare_listings
  FOR DELETE TO authenticated
  USING (company_id = (SELECT company_id FROM public.profiles WHERE profiles.id = auth.uid()));

-- ============================================================
-- RLS Policies: loopshare_transactions
-- ============================================================
DROP POLICY IF EXISTS "tx_select_own_company" ON public.loopshare_transactions;
CREATE POLICY "tx_select_own_company" ON public.loopshare_transactions
  FOR SELECT TO authenticated
  USING (buyer_company_id = (SELECT company_id FROM public.profiles WHERE profiles.id = auth.uid())
     OR seller_company_id = (SELECT company_id FROM public.profiles WHERE profiles.id = auth.uid()));

DROP POLICY IF EXISTS "tx_insert_own_company" ON public.loopshare_transactions;
CREATE POLICY "tx_insert_own_company" ON public.loopshare_transactions
  FOR INSERT TO authenticated
  WITH CHECK (buyer_company_id = (SELECT company_id FROM public.profiles WHERE profiles.id = auth.uid())
     OR seller_company_id = (SELECT company_id FROM public.profiles WHERE profiles.id = auth.uid()));

DROP POLICY IF EXISTS "tx_update_own_company" ON public.loopshare_transactions;
CREATE POLICY "tx_update_own_company" ON public.loopshare_transactions
  FOR UPDATE TO authenticated
  USING (buyer_company_id = (SELECT company_id FROM public.profiles WHERE profiles.id = auth.uid())
     OR seller_company_id = (SELECT company_id FROM public.profiles WHERE profiles.id = auth.uid()))
  WITH CHECK (buyer_company_id = (SELECT company_id FROM public.profiles WHERE profiles.id = auth.uid())
     OR seller_company_id = (SELECT company_id FROM public.profiles WHERE profiles.id = auth.uid()));

-- ============================================================
-- RLS Policies: emissions_factors (public read, admin write)
-- ============================================================
DROP POLICY IF EXISTS "factors_select_all" ON public.emissions_factors;
CREATE POLICY "factors_select_all" ON public.emissions_factors
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "factors_insert_admin" ON public.emissions_factors;
CREATE POLICY "factors_insert_admin" ON public.emissions_factors
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT role FROM public.profiles WHERE profiles.id = auth.uid()) = 'admin');

DROP POLICY IF EXISTS "factors_update_admin" ON public.emissions_factors;
CREATE POLICY "factors_update_admin" ON public.emissions_factors
  FOR UPDATE TO authenticated
  USING ((SELECT role FROM public.profiles WHERE profiles.id = auth.uid()) = 'admin')
  WITH CHECK ((SELECT role FROM public.profiles WHERE profiles.id = auth.uid()) = 'admin');

-- ============================================================
-- RLS Policies: company_settings
-- ============================================================
DROP POLICY IF EXISTS "settings_select_own_company" ON public.company_settings;
CREATE POLICY "settings_select_own_company" ON public.company_settings
  FOR SELECT TO authenticated
  USING (company_id = (SELECT company_id FROM public.profiles WHERE profiles.id = auth.uid()));

DROP POLICY IF EXISTS "settings_update_own_company" ON public.company_settings;
CREATE POLICY "settings_update_own_company" ON public.company_settings
  FOR UPDATE TO authenticated
  USING (company_id = (SELECT company_id FROM public.profiles WHERE profiles.id = auth.uid()))
  WITH CHECK (company_id = (SELECT company_id FROM public.profiles WHERE profiles.id = auth.uid()));

DROP POLICY IF EXISTS "settings_insert_own_company" ON public.company_settings;
CREATE POLICY "settings_insert_own_company" ON public.company_settings
  FOR INSERT TO authenticated
  WITH CHECK (company_id = (SELECT company_id FROM public.profiles WHERE profiles.id = auth.uid()));
