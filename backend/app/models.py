from datetime import date, datetime, timezone
from sqlalchemy import Boolean, Date, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class StaffUser(Base):
    __tablename__ = "staff_users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String(255), nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(50), default="admin", nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class Course(Base):
    __tablename__ = "courses"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(200), unique=True, nullable=False)
    slug: Mapped[str] = mapped_column(String(200), unique=True, nullable=False)
    duration: Mapped[str] = mapped_column(String(100), nullable=False)
    tuition_fee: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    uniform_fee: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    description: Mapped[str] = mapped_column(Text, default="", nullable=False)
    highlights: Mapped[str] = mapped_column(Text, default="", nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class Lead(Base):
    __tablename__ = "leads"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    phone: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    course_of_interest: Mapped[str] = mapped_column(String(200), nullable=False)
    source: Mapped[str] = mapped_column(String(50), default="Website", nullable=False)
    status: Mapped[str] = mapped_column(String(50), default="New", nullable=False, index=True)
    next_followup_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    converted_student_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("students.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class Student(Base):
    __tablename__ = "students"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    student_code: Mapped[str] = mapped_column(String(50), unique=True, index=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String(200), nullable=False)
    phone: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    parent_name: Mapped[str | None] = mapped_column(String(200), nullable=True)
    parent_phone: Mapped[str | None] = mapped_column(String(50), nullable=True)
    address: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Admission & Course
    course_name: Mapped[str] = mapped_column(String(200), nullable=False)
    batch_name: Mapped[str | None] = mapped_column(String(100), nullable=True)
    admission_date: Mapped[date] = mapped_column(Date, default=date.today, nullable=False)

    # Uniform & Logistics
    uniform_issued: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    uniform_size: Mapped[str | None] = mapped_column(String(10), nullable=True)  # S, M, L, XL
    id_card_issued: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    # Document Tracking (Phase 1 digital checklist)
    doc_cv: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    doc_passport: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    doc_id_proof: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    doc_photo: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    all_documents_submitted: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    # Training & Placements
    course_progress: Mapped[str] = mapped_column(String(50), default="Ongoing", nullable=False)
    placement_status: Mapped[str] = mapped_column(String(50), default="Not Started", nullable=False)
    company_name: Mapped[str | None] = mapped_column(String(200), nullable=True)
    job_location: Mapped[str | None] = mapped_column(String(200), nullable=True)
    salary_offer: Mapped[str | None] = mapped_column(String(100), nullable=True)
    post_placement_working: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    fee_structure: Mapped["FeeStructure | None"] = relationship(
        "FeeStructure", back_populates="student", uselist=False, cascade="all, delete-orphan"
    )


class FeeStructure(Base):
    __tablename__ = "fee_structures"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    student_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("students.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    tuition_fee: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    uniform_fee: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    total_fees: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    payment_plan: Mapped[str] = mapped_column(String(50), default="Full Payment", nullable=False)  # Full Payment / EMI
    total_paid: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    balance: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    status: Mapped[str] = mapped_column(String(50), default="Pending", nullable=False)  # Pending / Completed
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    student: Mapped["Student"] = relationship("Student", back_populates="fee_structure")
    transactions: Mapped[list["FeeTransaction"]] = relationship(
        "FeeTransaction",
        back_populates="fee_structure",
        cascade="all, delete-orphan",
        order_by="FeeTransaction.payment_date.desc(), FeeTransaction.id.desc()",
    )


class FeeTransaction(Base):
    __tablename__ = "fee_transactions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    fee_structure_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("fee_structures.id", ondelete="CASCADE"), nullable=False, index=True
    )
    student_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("students.id", ondelete="CASCADE"), nullable=False, index=True
    )
    payment_date: Mapped[date] = mapped_column(Date, default=date.today, nullable=False)
    amount_paid: Mapped[float] = mapped_column(Float, nullable=False)
    payment_mode: Mapped[str] = mapped_column(String(50), default="Cash", nullable=False)  # Cash / Online
    remarks: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    fee_structure: Mapped["FeeStructure"] = relationship("FeeStructure", back_populates="transactions")
