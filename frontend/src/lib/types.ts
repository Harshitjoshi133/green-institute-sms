export type LeadSource = "Instagram" | "Walk-in" | "Referral" | "Ads" | "Website";
export type LeadStatus = "New" | "Contacted" | "Follow-up" | "Converted" | "Not Interested";
export type UniformSize = "S" | "M" | "L" | "XL";
export type CourseProgress = "Ongoing" | "Completed";
export type PlacementStatus =
  | "Not Started"
  | "In Process"
  | "Interview Scheduled"
  | "Selected"
  | "Rejected";
export type PaymentPlan = "Full Payment" | "EMI";
export type PaymentMode = "Cash" | "Online";

export type StaffRole = "admin" | "editor";
export type VerificationStatus = "Pending" | "Editor Checked" | "Admin Verified";
export type VerificationAction = "editor_check" | "admin_verify" | "reset_pending";
export type PayrollStatus = "Unpaid" | "Partial" | "Paid";
export type ExpenditureCategory =
  | "Salary"
  | "Rent"
  | "Utilities"
  | "Marketing"
  | "Supplies"
  | "Maintenance"
  | "Other";

export interface StaffUser {
  id: number;
  email: string;
  full_name: string;
  role: StaffRole;
  is_active?: boolean;
  created_at?: string | null;
}

export interface Course {
  id: number;
  name: string;
  slug: string;
  duration: string;
  tuition_fee: number;
  uniform_fee: number;
  description: string;
  highlights: string;
  is_active: boolean;
}

export interface Lead {
  id: number;
  name: string;
  phone: string;
  email: string | null;
  course_of_interest: string;
  source: LeadSource;
  status: LeadStatus;
  next_followup_date: string | null;
  notes: string | null;
  converted_student_id: number | null;
  created_at: string;
  updated_at: string;
}

export interface FeeTransaction {
  id: number;
  fee_structure_id: number;
  student_id: number;
  payment_date: string;
  amount_paid: number;
  payment_mode: PaymentMode;
  remarks: string | null;
  verification_status: VerificationStatus | string;
  editor_verified_by?: number | null;
  editor_verified_at?: string | null;
  admin_verified_by?: number | null;
  admin_verified_at?: string | null;
  created_at: string;
}

export interface FeeStructure {
  id: number;
  student_id: number;
  tuition_fee: number;
  uniform_fee: number;
  total_fees: number;
  payment_plan: PaymentPlan;
  total_paid: number;
  verified_paid?: number;
  balance: number;
  status: "Pending" | "Completed";
  created_at: string;
  updated_at: string;
  transactions: FeeTransaction[];
}

export interface Student {
  id: number;
  student_code: string;
  full_name: string;
  phone: string;
  email: string | null;
  parent_name: string | null;
  parent_phone: string | null;
  address: string | null;
  course_name: string;
  batch_name: string | null;
  admission_date: string;
  uniform_issued: boolean;
  uniform_size: UniformSize | null;
  id_card_issued: boolean;
  doc_cv: boolean;
  doc_passport: boolean;
  doc_id_proof: boolean;
  doc_photo: boolean;
  all_documents_submitted: boolean;
  course_progress: CourseProgress;
  placement_status: PlacementStatus;
  company_name: string | null;
  job_location: string | null;
  salary_offer: string | null;
  post_placement_working: boolean;
  created_at: string;
  updated_at: string;
  fee_structure: FeeStructure | null;
}

export interface DashboardStats {
  total_leads: number;
  new_leads: number;
  converted_leads: number;
  conversion_rate: number;
  total_students: number;
  placed_students: number;
  docs_complete_students: number;
  total_fees_billed: number | null;
  total_fees_collected: number | null;
  total_fees_pending: number | null;
  pending_fee_students: number | null;
  pending_verification_count?: number | null;
  monthly_expenditure?: number | null;
  upcoming_followups: Lead[];
  recent_transactions: FeeTransaction[];
}

export interface FeeVerificationQueueItem {
  transaction: FeeTransaction;
  student_id: number;
  student_code: string;
  student_name: string;
  course_name: string;
}

export interface FeeOverview {
  total_billed: number;
  total_collected: number;
  total_verified: number;
  total_pending: number;
  pending_students_count: number;
  pending_verification_count: number;
  verification_queue: FeeVerificationQueueItem[];
}

export interface StaffMember {
  id: number;
  staff_user_id: number | null;
  full_name: string;
  designation: string;
  phone: string;
  email: string | null;
  monthly_salary: number;
  join_date: string;
  is_active: boolean;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface StaffPayroll {
  id: number;
  staff_member_id: number;
  staff_name: string;
  designation: string;
  month: string;
  base_salary: number;
  bonus: number;
  deductions: number;
  net_payable: number;
  paid_amount: number;
  payment_status: PayrollStatus;
  paid_date: string | null;
  payment_mode: string;
  remarks: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface Expenditure {
  id: number;
  month: string;
  category: ExpenditureCategory;
  title: string;
  amount: number;
  expense_date: string;
  payment_mode: string;
  remarks: string | null;
  staff_payroll_id: number | null;
  created_by: number | null;
  created_at?: string | null;
}

export interface MonthlyFinanceSummary {
  month: string;
  total_fees_collected: number;
  total_salary_paid: number;
  total_other_expenses: number;
  total_expenditure: number;
  net_balance: number;
  expenditures: Expenditure[];
}
