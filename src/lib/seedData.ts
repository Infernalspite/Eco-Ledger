import { supabase } from '@/lib/supabase';

/**
 * Seeds demo data for a newly created company: sample promises, expenses,
 * employee actions, and LoopShare listings. Called after signup.
 */
export async function seedDemoData(companyId: string, userId: string) {
  // Promises
  const { data: promises } = await supabase.from('promises').insert([
    {
      company_id: companyId,
      description: 'Achieve net-zero Scope 1 and 2 emissions by 2030',
      target_metric: '0 tCO2e Scope 1+2',
      target_date: '2030-12-31',
      source_type: 'report',
      source_url: 'https://example.com/sustainability-report-2024',
      status: 'active',
      base_debt: 850,
      debt_score: 850,
    },
    {
      company_id: companyId,
      description: 'Divert 90% of operational waste from landfill by 2026',
      target_metric: '90% waste diversion rate',
      target_date: '2026-12-31',
      source_type: 'contract',
      status: 'on_track',
      base_debt: 420,
      debt_score: 310,
    },
    {
      company_id: companyId,
      description: 'Source 50% renewable electricity across all facilities by 2025',
      target_metric: '50% renewable electricity',
      target_date: '2025-12-31',
      source_type: 'report',
      status: 'active',
      base_debt: 380,
      debt_score: 380,
    },
    {
      company_id: companyId,
      description: 'Reduce business travel emissions 30% below 2019 baseline',
      target_metric: '30% reduction vs 2019',
      target_date: '2025-06-30',
      source_type: 'manual',
      status: 'overdue',
      base_debt: 290,
      debt_score: 340,
    },
  ]).select('id, description');

  // Evidence for the waste diversion promise (on_track)
  const wastePromise = promises?.find((p) => p.description.includes('waste'));
  if (wastePromise) {
    await supabase.from('promise_evidence').insert([
      {
        promise_id: wastePromise.id,
        evidence_type: 'material_reuse',
        description: 'Reused 12 tonnes of packaging materials through LoopShare trades',
        debt_reduction_amount: 110,
      },
    ]);
  }

  // Expense records
  await supabase.from('expense_records').insert([
    { company_id: companyId, uploaded_by: userId, vendor: 'OfficeMax', category: 'Office Supplies', amount: 4200, date: '2025-01-15', estimated_emissions_kg: 1470, is_estimated: false, source: 'manual_entry' },
    { company_id: companyId, uploaded_by: userId, vendor: 'Dell Technologies', category: 'IT & Electronics', amount: 18500, date: '2025-01-22', estimated_emissions_kg: 9620, is_estimated: false, source: 'manual_entry' },
    { company_id: companyId, uploaded_by: userId, vendor: 'Delta Airlines', category: 'Business Travel - Air', amount: 9800, date: '2025-02-03', estimated_emissions_kg: 1764, is_estimated: false, source: 'manual_entry' },
    { company_id: companyId, uploaded_by: userId, vendor: 'Pacific Power', category: 'Utilities - Electricity', amount: 14200, date: '2025-02-01', estimated_emissions_kg: 5964, is_estimated: false, source: 'manual_entry' },
    { company_id: companyId, uploaded_by: userId, vendor: 'FedEx Freight', category: 'Logistics & Shipping', amount: 7300, date: '2025-02-10', estimated_emissions_kg: 4453, is_estimated: false, source: 'manual_entry' },
    { company_id: companyId, uploaded_by: userId, vendor: 'Catering Co', category: 'Food & Beverage', amount: 2600, date: '2025-02-14', estimated_emissions_kg: 806, is_estimated: false, source: 'manual_entry' },
    { company_id: companyId, uploaded_by: userId, vendor: 'Acme Steel', category: 'Manufacturing Materials', amount: 32000, date: '2025-02-20', estimated_emissions_kg: 24960, is_estimated: false, source: 'manual_entry' },
  ]);

  // Employee actions
  await supabase.from('employee_actions').insert([
    { employee_id: userId, company_id: companyId, action_type: 'commute', description: 'Biked to work 3 days this week', evidence_url: 'https://example.com/commute-log', points_awarded: 30, verified: true },
    { employee_id: userId, company_id: companyId, action_type: 'energy', description: 'Switched desk lamp to LED and enabled power management', evidence_url: 'https://example.com/energy-photo', points_awarded: 15, verified: true },
    { employee_id: userId, company_id: companyId, action_type: 'waste', description: 'Set up composting bin for office kitchen', evidence_url: 'https://example.com/compost-bin', points_awarded: 25, verified: false },
    { employee_id: userId, company_id: companyId, action_type: 'commute', description: 'Carpooled with two colleagues to offsite meeting', evidence_url: 'https://example.com/carpool', points_awarded: 10, verified: true },
    { employee_id: userId, company_id: companyId, action_type: 'procurement', description: 'Chose FSC-certified paper supplier for print jobs', evidence_url: 'https://example.com/fsc-receipt', points_awarded: 20, verified: true },
  ]);

  // LoopShare listings
  await supabase.from('loopshare_listings').insert([
    {
      company_id: companyId, title: 'Surplus corrugated cardboard sheets', description: 'Approximately 500 sheets of double-wall corrugated cardboard from over-order. Clean, dry, suitable for packaging or crafts.', category: 'Packaging', quantity: 500, unit: 'sheets', condition: 'new', location_lat: 40.7128, location_lng: -74.006, location_label: 'New York, NY', price: 250, status: 'available',
    },
    {
      company_id: companyId, title: 'Excess office furniture — 12 chairs', description: 'Ergonomic task chairs in good condition. Replaced during renovation. Pick up or local delivery.', category: 'Furniture', quantity: 12, unit: 'chairs', condition: 'good', location_lat: 34.0522, location_lng: -118.2437, location_label: 'Los Angeles, CA', price: 600, status: 'available',
    },
    {
      company_id: companyId, title: 'Fabric scraps — cotton and polyester', description: 'Off-cuts from textile production. Mix of cotton and polyester. ~80kg total. Ideal for insulation stuffing or rag production.', category: 'Textiles & Fabric', quantity: 80, unit: 'kg', condition: 'new', location_lat: 42.3601, location_lng: -71.0589, location_label: 'Boston, MA', price: 120, status: 'available',
    },
    {
      company_id: companyId, title: 'Wooden pallets — 40 units', description: 'Standard 48x40 wooden pallets, used but structurally sound. Good for shipping or DIY furniture projects.', category: 'Construction Materials', quantity: 40, unit: 'pallets', condition: 'fair', location_lat: 41.8781, location_lng: -87.6298, location_label: 'Chicago, IL', price: 200, status: 'available',
    },
    {
      company_id: companyId, title: 'Refurbished laptops — 8 units', description: 'Decommissioned ThinkPads, wiped and tested. i7, 16GB RAM, 512GB SSD. Sold as-is for reuse.', category: 'IT & Electronics', quantity: 8, unit: 'units', condition: 'good', location_lat: 47.6062, location_lng: -122.3321, location_label: 'Seattle, WA', price: 2400, status: 'available',
    },
  ]);
}
