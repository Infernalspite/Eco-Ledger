/*
# EcoLedger Core Schema — Tables

Creates all core tables for the EcoLedger sustainability accountability platform
with the integrated LoopShare marketplace. Policies and triggers added in a follow-up migration.

## New Tables
1. companies — Organizations using EcoLedger.
2. profiles — Extends auth.users with company membership and role.
3. promises — Sustainability commitments tracked as "debt."
4. promise_evidence — Append-only ledger reducing promise debt.
5. expense_records — Spending data for Carbon X-Ray.
6. employee_actions — Employee sustainability action logs with points.
7. loopshare_listings — Marketplace listings for surplus materials.
8. loopshare_transactions — Records of marketplace trades.
9. emissions_factors — Reference EPA/DEFRA category factors.
10. company_settings — Per-company privacy/consent configuration.
*/

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS public.companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  industry text,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'employee' CHECK (role IN ('admin','finance','employee','hr','external_buyer')),
  full_name text NOT NULL,
  email text NOT NULL,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.promises (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  description text NOT NULL,
  target_metric text NOT NULL,
  target_date date,
  source_type text NOT NULL DEFAULT 'manual' CHECK (source_type IN ('report','contract','manual')),
  source_url text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','on_track','overdue','fulfilled','retired')),
  debt_score numeric(12,2) NOT NULL DEFAULT 0,
  base_debt numeric(12,2) NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.promise_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  promise_id uuid NOT NULL REFERENCES public.promises(id) ON DELETE CASCADE,
  evidence_type text NOT NULL CHECK (evidence_type IN ('material_reuse','employee_action','purchase_swap')),
  linked_record_id uuid,
  description text NOT NULL DEFAULT '',
  debt_reduction_amount numeric(12,2) NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.expense_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  uploaded_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  vendor text NOT NULL,
  category text NOT NULL DEFAULT 'Uncategorized',
  amount numeric(14,2) NOT NULL,
  currency text NOT NULL DEFAULT 'USD',
  date date NOT NULL,
  estimated_emissions_kg numeric(14,2),
  is_estimated boolean NOT NULL DEFAULT false,
  source text NOT NULL DEFAULT 'manual_entry' CHECK (source IN ('csv_upload','manual_entry','api')),
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.employee_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  action_type text NOT NULL,
  description text NOT NULL DEFAULT '',
  evidence_url text,
  points_awarded integer NOT NULL DEFAULT 0,
  verified boolean NOT NULL DEFAULT false,
  created_at timestamptz DEFAULT now(),
  CONSTRAINT evidence_required_for_points CHECK (
    (points_awarded > 0 AND evidence_url IS NOT NULL) OR points_awarded = 0
  )
);

CREATE TABLE IF NOT EXISTS public.loopshare_listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  category text NOT NULL,
  quantity numeric(14,2) NOT NULL DEFAULT 1,
  unit text NOT NULL DEFAULT 'unit',
  condition text NOT NULL DEFAULT 'good',
  location_lat numeric(9,6),
  location_lng numeric(9,6),
  location_label text NOT NULL DEFAULT '',
  price numeric(14,2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'available' CHECK (status IN ('available','pending','sold')),
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.loopshare_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.loopshare_listings(id) ON DELETE CASCADE,
  buyer_company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  seller_company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  price numeric(14,2) NOT NULL DEFAULT 0,
  estimated_shipping_emissions_kg numeric(14,2) NOT NULL DEFAULT 0,
  distance_km numeric(14,2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','completed','cancelled')),
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.emissions_factors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL,
  kg_co2_per_unit numeric(10,4) NOT NULL,
  unit text NOT NULL DEFAULT 'USD',
  source text NOT NULL DEFAULT 'EPA' CHECK (source IN ('EPA','DEFRA')),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.company_settings (
  company_id uuid PRIMARY KEY REFERENCES public.companies(id) ON DELETE CASCADE,
  ai_categorization_consent boolean NOT NULL DEFAULT false,
  retain_csv_copies boolean NOT NULL DEFAULT false,
  data_retention_days integer NOT NULL DEFAULT 365,
  updated_at timestamptz DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_profiles_company ON public.profiles(company_id);
CREATE INDEX IF NOT EXISTS idx_promises_company ON public.promises(company_id);
CREATE INDEX IF NOT EXISTS idx_evidence_promise ON public.promise_evidence(promise_id);
CREATE INDEX IF NOT EXISTS idx_expenses_company ON public.expense_records(company_id);
CREATE INDEX IF NOT EXISTS idx_actions_company ON public.employee_actions(company_id);
CREATE INDEX IF NOT EXISTS idx_actions_employee ON public.employee_actions(employee_id);
CREATE INDEX IF NOT EXISTS idx_listings_status ON public.loopshare_listings(status);
CREATE INDEX IF NOT EXISTS idx_listings_category ON public.loopshare_listings(category);
CREATE INDEX IF NOT EXISTS idx_tx_buyer ON public.loopshare_transactions(buyer_company_id);
CREATE INDEX IF NOT EXISTS idx_tx_seller ON public.loopshare_transactions(seller_company_id);
