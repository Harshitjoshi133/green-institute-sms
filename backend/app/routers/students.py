from datetime import date
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.auth import get_current_staff, require_admin
from app.schemas import StudentCreate, StudentOut, StudentUpdate
from app.services import (
    compute_document_completion,
    compute_fee_totals,
    enrich_student,
    enrich_students,
    generate_student_code,
)
from app.supabase_rest import SupabaseRestClient, get_sb, utcnow_iso

router = APIRouter(prefix="/api/students", tags=["students"])


@router.get("", response_model=list[StudentOut])
def list_students(
    q: str | None = Query(default=None),
    course: str | None = None,
    placement_status: str | None = None,
    sb: SupabaseRestClient = Depends(get_sb),
    _: dict[str, Any] = Depends(get_current_staff),
):
    params: list[tuple[str, str]] = []
    if q and q.strip():
        p = f"*{q.strip()}*"
        params.append(
            ("or", f"(full_name.ilike.{p},student_code.ilike.{p},phone.ilike.{p})")
        )
    if course and course != "All":
        params.append(("course_name", f"eq.{course}"))
    if placement_status and placement_status != "All":
        params.append(("placement_status", f"eq.{placement_status}"))
    students = sb.select("students", params=params, order="id.desc")
    return enrich_students(sb, students)


@router.post("", response_model=StudentOut, status_code=status.HTTP_201_CREATED)
def create_student(
    payload: StudentCreate,
    sb: SupabaseRestClient = Depends(get_sb),
    _: dict[str, Any] = Depends(get_current_staff),
):
    data = payload.model_dump()
    data["admission_date"] = data.get("admission_date") or date.today()
    data["student_code"] = generate_student_code(sb)
    data["all_documents_submitted"] = compute_document_completion(data)
    student = sb.insert_one("students", data)

    totals = compute_fee_totals(0.0, 0.0, [])
    fee = sb.insert_one(
        "fee_structures",
        {
            "student_id": student["id"],
            "tuition_fee": 0.0,
            "uniform_fee": 0.0,
            "payment_plan": "Full Payment",
            **totals,
        },
    )
    fee["transactions"] = []
    student["fee_structure"] = fee
    return student


@router.get("/{student_id}", response_model=StudentOut)
def get_student(
    student_id: int,
    sb: SupabaseRestClient = Depends(get_sb),
    _: dict[str, Any] = Depends(get_current_staff),
):
    student = sb.get_by_id("students", student_id)
    if student is None:
        raise HTTPException(status_code=404, detail="Student not found")
    return enrich_student(sb, student)


@router.patch("/{student_id}", response_model=StudentOut)
def update_student(
    student_id: int,
    payload: StudentUpdate,
    sb: SupabaseRestClient = Depends(get_sb),
    _: dict[str, Any] = Depends(get_current_staff),
):
    student = sb.get_by_id("students", student_id)
    if student is None:
        raise HTTPException(status_code=404, detail="Student not found")
    updates = payload.model_dump(exclude_unset=True)
    merged = {**student, **updates}
    updates["all_documents_submitted"] = compute_document_completion(merged)
    updates["updated_at"] = utcnow_iso()
    updated = sb.update_by_id("students", student_id, updates) or student
    return enrich_student(sb, updated)


@router.delete("/{student_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_student(
    student_id: int,
    sb: SupabaseRestClient = Depends(get_sb),
    _: dict[str, Any] = Depends(require_admin),
):
    student = sb.get_by_id("students", student_id)
    if student is None:
        raise HTTPException(status_code=404, detail="Student not found")
    sb.delete_by_id("students", student_id)
