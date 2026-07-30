export type Role = 'admin' | 'finance' | 'employee' | 'hr' | 'external_buyer';

export type PromiseStatus = 'active' | 'on_track' | 'overdue' | 'fulfilled' | 'retired';
export type SourceType = 'report' | 'contract' | 'manual';
export type EvidenceType = 'material_reuse' | 'employee_action' | 'purchase_swap';
export type ExpenseSource = 'csv_upload' | 'manual_entry' | 'api';
export type ListingStatus = 'available' | 'pending' | 'sold';
export type TxStatus = 'pending' | 'completed' | 'cancelled';

export interface Company {
  id: string;
  name: string;
  industry: string;
  created_at: string;
}

export interface Profile {
  id: string;
  company_id: string;
  role: Role;
  full_name: string;
  email: string;
}

export interface Promise {
  id: string;
  company_id: string;
  description: string;
  target_metric: string;
  target_date: string;
  source_type: SourceType;
  source_url: string | null;
  status: PromiseStatus;
  debt_score: number;
  base_debt: number;
  created_at: string;
  updated_at: string;
}

export interface PromiseEvidence {
  id: string;
  promise_id: string;
  evidence_type: EvidenceType;
  linked_record_id: string | null;
  description: string;
  debt_reduction_amount: number;
  created_at: string;
}

export interface ExpenseRecord {
  id: string;
  company_id: string;
  uploaded_by: string | null;
  vendor: string;
  category: string;
  amount: number;
  currency: string;
  date: string;
  estimated_emissions_kg: number | null;
  is_estimated: boolean;
  source: ExpenseSource;
  created_at: string;
}

export interface EmployeeAction {
  id: string;
  employee_id: string;
  company_id: string;
  action_type: string;
  description: string;
  evidence_url: string | null;
  points_awarded: number;
  verified: boolean;
  created_at: string;
}

export interface LoopshareListing {
  id: string;
  company_id: string;
  title: string;
  description: string;
  category: string;
  quantity: number;
  unit: string;
  condition: string;
  location_lat: number | null;
  location_lng: number | null;
  location_label: string;
  price: number;
  status: ListingStatus;
  created_at: string;
}

export interface LoopshareTransaction {
  id: string;
  listing_id: string;
  buyer_company_id: string;
  seller_company_id: string;
  price: number;
  estimated_shipping_emissions_kg: number;
  distance_km: number;
  status: TxStatus;
  created_at: string;
}

export interface EmissionsFactor {
  id: string;
  category: string;
  kg_co2_per_unit: number;
  unit: string;
  source: 'EPA' | 'DEFRA';
  updated_at: string;
}

export interface TeamActionSummary {
  company_id: string;
  action_type: string;
  total_points: number;
  action_count: number;
  verified_count: number;
}

export interface CompanySettings {
  company_id: string;
  ai_categorization_consent: boolean;
  retain_csv_copies: boolean;
  data_retention_days: number;
}
