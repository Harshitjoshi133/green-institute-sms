from datetime import date
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status

from app.auth import get_current_staff, require_admin, require_editor_or_admin
from app.schemas import (
    FeeOverviewOut,
    FeeStructureOut,
    FeeStructureUpsert,
    FeeTransactionCreate,
    FeeTransactionVerifyRequest,
    FeeVerificationQueueItem,
)
from app.services import enrich_fee_structure, ensure_student_fee_structure
from app.supabase_rest import SupabaseRestClient, get_sb, utcnow_iso

router = APIRouter(prefix="/api/students/{student_id}/fees", tags=["fees"])
overview_router = APIRouter(prefix="/api/fees", tags=["fees"])


def _require_student(sb: SupabaseRestClient, student_id: int) -> dict[str, Any]:
    student = sb.get_by_id("students", student_id)
    if student is None:
        raise HTTPException(status_code=404, detail="Student not found")
    return student


@router.get("", response_model=FeeStructureOut)
def get_fees(
    student_id: int,
    sb: SupabaseRestClient = Depends(get_sb),
    _: dict[str, Any] = Depends(get_current_staff),
):
    _require_student(sb, student_id)
    return ensure_student_fee_structure(sb, student_id)


@router.put("", response_model=FeeStructureOut)
def set_fee_structure(
    student_id: int,
    payload: FeeStructureUpsert,
    sb: SupabaseRestClient = Depends(get_sb),
    _: dict[str, Any] = Depends(require_editor_or_admin),
):
    _require_student(sb, student_id)
    fee = ensure_student_fee_structure(sb, student_id)
    updated = sb.update_by_id(
        "fee_structures",
        fee["id"],
        {
            "tuition_fee": payload.tuition_fee,
            "uniform_fee": payload.uniform_fee,
            "payment_plan": payload.payment_plan,
            "updated_at": utcnow_iso(),
        },
    )
    return enrich_fee_structure(sb, updated or fee)


@router.post("/transactions", response_model=FeeStructureOut, status_code=status.HTTP_201_CREATED)
def add_transaction(
    student_id: int,
    payload: FeeTransactionCreate,
    sb: SupabaseRestClient = Depends(get_sb),
    _: dict[str, Any] = Depends(require_editor_or_admin),
):
    _require_student(sb, student_id)
    fee = ensure_student_fee_structure(sb, student_id)
    sb.insert_one(
        "fee_transactions",
        {
            "fee_structure_id": fee["id"],
            "student_id": student_id,
            "payment_date": payload.payment_date or date.today(),
            "amount_paid": payload.amount_paid,
            "payment_mode": payload.payment_mode,
            "remarks": payload.remarks,
            "verification_status": "Pending",
        },
    )
    return enrich_fee_structure(sb, fee)


@router.patch("/transactions/{txn_id}/verify", response_model=FeeStructureOut)
def verify_transaction(
    student_id: int,
    txn_id: int,
    payload: FeeTransactionVerifyRequest,
    sb: SupabaseRestClient = Depends(get_sb),
    current_user: dict[str, Any] = Depends(require_editor_or_admin),
):
    _require_student(sb, student_id)
    fee = ensure_student_fee_structure(sb, student_id)
    txn = sb.get_by_id("fee_transactions", txn_id)
    if txn is None or txn["fee_structure_id"] != fee["id"]:
        raise HTTPException(status_code=404, detail="Transaction not found")

    role = current_user.get("role")
    now = utcnow_iso()

    if payload.action == "editor_check":
        if txn.get("verification_status") == "Admin Verified" and role != "admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only admins can modify an already Admin Verified payment",
            )
        updates = {
            "verification_status": "Editor Checked",
            "editor_verified_by": current_user["id"],
            "editor_verified_at": now,
        }
    elif payload.action == "admin_verify":
        if role != "admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only admins can perform final Admin Verification",
            )
        updates = {
            "verification_status": "Admin Verified",
            "admin_verified_by": current_user["id"],
            "admin_verified_at": now,
        }
    else:  # reset_pending
        if role != "admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only admins can reset payment verification status",
            )
        updates = {
            "verification_status": "Pending",
            "editor_verified_by": None,
            "editor_verified_at": None,
            "admin_verified_by": None,
            "admin_verified_at": None,
        }

    sb.update_by_id("fee_transactions", txn_id, updates)
    return enrich_fee_structure(sb, fee)


@router.delete("/transactions/{txn_id}", response_model=FeeStructureOut)
def delete_transaction(
    student_id: int,
    txn_id: int,
    sb: SupabaseRestClient = Depends(get_sb),
    _: dict[str, Any] = Depends(require_admin),
):
    _require_student(sb, student_id)
    fee = ensure_student_fee_structure(sb, student_id)
    txn = sb.get_by_id("fee_transactions", txn_id)
    if txn is None or txn["fee_structure_id"] != fee["id"]:
        raise HTTPException(status_code=404, detail="Transaction not found")
    sb.delete_by_id("fee_transactions", txn_id)
    return enrich_fee_structure(sb, fee)


@overview_router.get("/overview", response_model=FeeOverviewOut)
def get_fee_overview(
    sb: SupabaseRestClient = Depends(get_sb),
    _: dict[str, Any] = Depends(require_admin),
):
    fees = sb.select("fee_structures", select="id,student_id,total_fees,total_paid,balance,status")
    txns = sb.select("fee_transactions", order="payment_date.desc,id.desc")
    students = sb.select("students", select="id,student_code,full_name,course_name")
    student_map = {s["id"]: s for s in students}

    total_billed = round(sum(float(f["total_fees"]) for f in fees), 2)
    total_collected = round(sum(float(f["total_paid"]) for f in fees), 2)
    total_pending = round(sum(float(f["balance"]) for f in fees), 2)
    pending_students_count = sum(1 for f in fees if f["status"] == "Pending")

    total_verified = 0.0
    queue: list[FeeVerificationQueueItem] = []
    for t in txns:
        v_status = t.get("verification_status") or "Pending"
        t["verification_status"] = v_status
        if v_status == "Admin Verified":
            total_verified += float(t["amount_paid"])
        else:
            st = student_map.get(t["student_id"], {})
            queue.append(
                FeeVerificationQueueItem(
                    transaction=t,
                    student_id=t["student_id"],
                    student_code=st.get("student_code", f"#{t['student_id']}"),
                    student_name=st.get("full_name", "Unknown Student"),
                    course_name=st.get("course_name", ""),
                )
            )

    return FeeOverviewOut(
        total_billed=total_billed,
        total_collected=total_collected,
        total_verified=round(total_verified, 2),
        total_pending=total_pending,
        pending_students_count=pending_students_count,
        pending_verification_count=len(queue),
        verification_queue=queue,
    )
