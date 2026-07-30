/*
# EcoLedger — Seed Data

Populates emissions_factors with starter EPA/DEFRA-style category factors.
Company-specific data (companies, promises, expenses, actions, listings) is seeded
dynamically on signup via the frontend, since it requires auth.users references.
This migration only seeds the public reference table that all companies share.
*/

INSERT INTO public.emissions_factors (category, kg_co2_per_unit, unit, source) VALUES
  ('Office Supplies', 0.35, 'USD', 'EPA'),
  ('IT & Electronics', 0.52, 'USD', 'EPA'),
  ('Business Travel - Air', 0.18, 'USD', 'EPA'),
  ('Business Travel - Ground', 0.09, 'USD', 'EPA'),
  ('Utilities - Electricity', 0.42, 'USD', 'EPA'),
  ('Utilities - Gas', 0.53, 'USD', 'EPA'),
  ('Logistics & Shipping', 0.61, 'USD', 'EPA'),
  ('Manufacturing Materials', 0.78, 'USD', 'EPA'),
  ('Food & Beverage', 0.31, 'USD', 'EPA'),
  ('Professional Services', 0.12, 'USD', 'EPA'),
  ('Construction Materials', 0.85, 'USD', 'DEFRA'),
  ('Textiles & Fabric', 0.67, 'USD', 'DEFRA'),
  ('Packaging', 0.44, 'USD', 'EPA'),
  ('Waste Management', 0.22, 'USD', 'EPA'),
  ('Marketing & Advertising', 0.15, 'USD', 'EPA')
ON CONFLICT DO NOTHING;
