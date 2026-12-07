from datetime import date, datetime
from typing import Literal
from pydantic import BaseModel, Field

LeadSource = Literal["Instagram", "Walk-in", "Referral", "Ads", "Website"]
LeadStatus = Literal["New", "Contacted", "Follow-up", "Converted", "Not Interested"]
StaffRole = Literal["admin", "editor"]
VerificationStatus = Literal["Pending", "Editor Checked", "Admin Verified"]
VerificationAction = Literal["editor_check", "admin_verify", "reset_pending"]
PayrollStatus = Literal["Unpaid", "Partial", "Paid"]
ExpenditureCategory = Literal["Salary", "Rent", "Utilities", "Marketing", "Supplies", "Maintenance", "Other"]
UniformSize = Literal["S", "M", "L", "XL"]
CourseProgress = Literal["Ongoing", "Completed"]
PlacementStatus = Literal["Not Started", "In Process", "Interview Scheduled", "Selected", "Rejected"]
PaymentPlan = Literal["Full Payment", "EMI"]
PaymentMode = Literal["Cash", "Online"]


class LoginRequest(BaseModel):
    email: str
    password: str


class StaffUserOut(BaseModel):
    id: int
    email: str
    full_name: str
    role: str
    is_active: bool = True
    created_at: datetime | None = None

    model_config = {"from_attributes": True}


class StaffUserCreate(BaseModel):
    email: str = Field(..., min_length=3, max_length=255)
    full_name: str = Field(..., min_length=2, max_length=255)
    password: str = Field(..., min_length=6, max_length=128)
    role: StaffRole = "editor"
    is_active: bool = True


class StaffUserUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=255)
    role: StaffRole | None = None
    is_active: bool | None = None
    password: str | None = Field(default=None, min_length=6, max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: StaffUserOut


class CourseOut(BaseModel):
    id: int
    name: str
    slug: str
    duration: str
    tuition_fee: float
    uniform_fee: float
    description: str
    highlights: str
    is_active: bool

    model_config = {"from_attributes": True}


class PublicInquiryCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=200)
    phone: str = Field(..., min_length=6, max_length=50)
    email: str | None = None
    course_of_interest: str = Field(..., min_length=2, max_length=200)
    notes: str | None = None


class LeadCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=200)
    phone: str = Field(..., min_length=6, max_length=50)
    email: str | None = None
    course_of_interest: str = Field(..., min_length=2, max_length=200)
    source: LeadSource = "Website"
    status: LeadStatus = "New"
    next_followup_date: date | None = None
    notes: str | None = None


class LeadUpdate(BaseModel):
    name: str | None = None
    phone: str | None = None
    email: str | None = None
    course_of_interest: str | None = None
    source: LeadSource | None = None
    status: LeadStatus | None = None
    next_followup_date: date | None = None
    notes: str | None = None


class LeadOut(BaseModel):
    id: int
    name: str
    phone: str
    email: str | None
    course_of_interest: str
    source: str
    status: str
    next_followup_date: date | None
    notes: str | None
    converted_student_id: int | None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class StudentCreate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=200)
    phone: str = Field(..., min_length=6, max_length=50)
    email: str | None = None
    parent_name: str | None = None
    parent_phone: str | None = None
    address: str | None = None
    course_name: str = Field(..., min_length=2, max_length=200)
    batch_name: str | None = None
    admission_date: date | None = None
    uniform_issued: bool = False
    uniform_size: UniformSize | None = None
    id_card_issued: bool = False
    doc_cv: bool = False
    doc_passport: bool = False
    doc_id_proof: bool = False
    doc_photo: bool = False
    course_progress: CourseProgress = "Ongoing"
    placement_status: PlacementStatus = "Not Started"
    company_name: str | None = None
    job_location: str | None = None
    salary_offer: str | None = None
    post_placement_working: bool = False


class StudentUpdate(BaseModel):
    full_name: str | None = None
    phone: str | None = None
    email: str | None = None
    parent_name: str | None = None
    parent_phone: str | None = None
    address: str | None = None
    course_name: str | None = None
    batch_name: str | None = None
    admission_date: date | None = None
    uniform_issued: bool | None = None
    uniform_size: UniformSize | None = None
    id_card_issued: bool | None = None
    doc_cv: bool | None = None
    doc_passport: bool | None = None
    doc_id_proof: bool | None = None
    doc_photo: bool | None = None
    course_progress: CourseProgress | None = None
    placement_status: PlacementStatus | None = None
    company_name: str | None = None
    job_location: str | None = None
    salary_offer: str | None = None
    post_placement_working: bool | None = None


class FeeTransactionCreate(BaseModel):
    payment_date: date | None = None
    amount_paid: float = Field(..., gt=0)
    payment_mode: PaymentMode = "Cash"
    remarks: str | None = None


class FeeTransactionVerifyRequest(BaseModel):
    action: VerificationAction


class FeeTransactionOut(BaseModel):
    id: int
    fee_structure_id: int
    student_id: int
    payment_date: date
    amount_paid: float
    payment_mode: str
    remarks: str | None
    verification_status: str = "Pending"
    editor_verified_by: int | None = None
    editor_verified_at: datetime | None = None
    admin_verified_by: int | None = None
    admin_verified_at: datetime | None = None
    created_at: datetime

    model_config = {"from_attributes": True}


class FeeStructureUpsert(BaseModel):
    tuition_fee: float = Field(..., ge=0)
    uniform_fee: float = Field(0.0, ge=0)
    payment_plan: PaymentPlan = "Full Payment"


class FeeStructureOut(BaseModel):
    id: int
    student_id: int
    tuition_fee: float
    uniform_fee: float
    total_fees: float
    payment_plan: str
    total_paid: float
    verified_paid: float = 0.0
    balance: float
    status: str
    created_at: datetime
    updated_at: datetime
    transactions: list[FeeTransactionOut] = []

    model_config = {"from_attributes": True}


class StudentOut(BaseModel):
    id: int
    student_code: str
    full_name: str
    phone: str
    email: str | None
    parent_name: str | None
    parent_phone: str | None
    address: str | None
    course_name: str
    batch_name: str | None
    admission_date: date
    uniform_issued: bool
    uniform_size: str | None
    id_card_issued: bool
    doc_cv: bool
    doc_passport: bool
    doc_id_proof: bool
    doc_photo: bool
    all_documents_submitted: bool
    course_progress: str
    placement_status: str
    company_name: str | None
    job_location: str | None
    salary_offer: str | None
    post_placement_working: bool
    created_at: datetime
    updated_at: datetime
    fee_structure: FeeStructureOut | None = None

    model_config = {"from_attributes": True}


class LeadConvertResponse(BaseModel):
    lead: LeadOut
    student: StudentOut
    created_new: bool


class DashboardStatsOut(BaseModel):
    total_leads: int
    new_leads: int
    converted_leads: int
    conversion_rate: float
    total_students: int
    placed_students: int
    docs_complete_students: int
    total_fees_billed: float | None = None
    total_fees_collected: float | None = None
    total_fees_pending: float | None = None
    pending_fee_students: int | None = None
    pending_verification_count: int | None = None
    monthly_expenditure: float | None = None
    upcoming_followups: list[LeadOut]
    recent_transactions: list[FeeTransactionOut] = []


class FeeVerificationQueueItem(BaseModel):
    transaction: FeeTransactionOut
    student_id: int
    student_code: str
    student_name: str
    course_name: str


class FeeOverviewOut(BaseModel):
    total_billed: float
    total_collected: float
    total_verified: float
    total_pending: float
    pending_students_count: int
    pending_verification_count: int
    verification_queue: list[FeeVerificationQueueItem]


class StaffMemberCreate(BaseModel):
    staff_user_id: int | None = None
    full_name: str = Field(..., min_length=2, max_length=200)
    designation: str = Field(..., min_length=2, max_length=120)
    phone: str = ""
    email: str | None = None
    monthly_salary: float = Field(..., ge=0)
    join_date: date | None = None
    is_active: bool = True


class StaffMemberUpdate(BaseModel):
    staff_user_id: int | None = None
    full_name: str | None = Field(default=None, min_length=2, max_length=200)
    designation: str | None = Field(default=None, min_length=2, max_length=120)
    phone: str | None = None
    email: str | None = None
    monthly_salary: float | None = Field(default=None, ge=0)
    join_date: date | None = None
    is_active: bool | None = None


class StaffMemberOut(BaseModel):
    id: int
    staff_user_id: int | None = None
    full_name: str
    designation: str
    phone: str
    email: str | None = None
    monthly_salary: float
    join_date: date
    is_active: bool
    created_at: datetime | None = None
    updated_at: datetime | None = None


class PayrollGenerateRequest(BaseModel):
    month: str = Field(..., pattern=r"^\d{4}-\d{2}$")


class PayrollUpdateRequest(BaseModel):
    bonus: float | None = Field(default=None, ge=0)
    deductions: float | None = Field(default=None, ge=0)
    paid_amount: float | None = Field(default=None, ge=0)
    payment_status: PayrollStatus | None = None
    paid_date: date | None = None
    payment_mode: str | None = None
    remarks: str | None = None
    sync_to_expenditure: bool = True


class StaffPayrollOut(BaseModel):
    id: int
    staff_member_id: int
    staff_name: str = ""
    designation: str = ""
    month: str
    base_salary: float
    bonus: float
    deductions: float
    net_payable: float
    paid_amount: float
    payment_status: str
    paid_date: date | None = None
    payment_mode: str
    remarks: str | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None


class ExpenditureCreate(BaseModel):
    month: str = Field(..., pattern=r"^\d{4}-\d{2}$")
    category: ExpenditureCategory = "Other"
    title: str = Field(..., min_length=2, max_length=255)
    amount: float = Field(..., gt=0)
    expense_date: date | None = None
    payment_mode: str = "Bank Transfer"
    remarks: str | None = None


class ExpenditureUpdate(BaseModel):
    category: ExpenditureCategory | None = None
    title: str | None = Field(default=None, min_length=2, max_length=255)
    amount: float | None = Field(default=None, gt=0)
    expense_date: date | None = None
    payment_mode: str | None = None
    remarks: str | None = None


class ExpenditureOut(BaseModel):
    id: int
    month: str
    category: str
    title: str
    amount: float
    expense_date: date
    payment_mode: str
    remarks: str | None = None
    staff_payroll_id: int | None = None
    created_by: int | None = None
    created_at: datetime | None = None


class MonthlyFinanceSummaryOut(BaseModel):
    month: str
    total_fees_collected: float
    total_salary_paid: float
    total_other_expenses: float
    total_expenditure: float
    net_balance: float
    expenditures: list[ExpenditureOut]
