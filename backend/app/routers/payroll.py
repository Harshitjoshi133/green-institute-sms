from datetime import date
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.auth import require_admin
from app.schemas import (
    ExpenditureCreate,
    ExpenditureOut,
    ExpenditureUpdate,
    MonthlyFinanceSummaryOut,
    PayrollGenerateRequest,
    PayrollUpdateRequest,
    StaffMemberCreate,
    StaffMemberOut,
    StaffMemberUpdate,
    StaffPayrollOut,
)
from app.supabase_rest import SupabaseRestClient, get_sb, utcnow_iso

router = APIRouter(tags=["staff-payroll"])


def _current_month() -> str:
    return date.today().strftime("%Y-%m")


def _enrich_payroll_rows(
    sb: SupabaseRestClient, rows: list[dict[str, Any]]
) -> list[dict[str, Any]]:
    if not rows:
        return []
    members = sb.select("staff_members")
    member_map = {m["id"]: m for m in members}
    for row in rows:
        m = member_map.get(row["staff_member_id"], {})
        row["staff_name"] = m.get("full_name", "Unknown Staff")
        row["designation"] = m.get("designation", "")
    return rows


# ---------------------------------------------------------------------------
# Staff Directory (HR / Payroll) — Admin Only
# ---------------------------------------------------------------------------


@router.get("/api/staff-members", response_model=list[StaffMemberOut])
def list_staff_members(
    sb: SupabaseRestClient = Depends(get_sb),
    _: dict[str, Any] = Depends(require_admin),
):
    return sb.select("staff_members", order="is_active.desc,id.asc")


@router.post(
    "/api/staff-members",
    response_model=StaffMemberOut,
    status_code=status.HTTP_201_CREATED,
)
def create_staff_member(
    payload: StaffMemberCreate,
    sb: SupabaseRestClient = Depends(get_sb),
    _: dict[str, Any] = Depends(require_admin),
):
    if payload.staff_user_id is not None:
        linked = sb.get_by_id("staff_users", payload.staff_user_id)
        if linked is None:
            raise HTTPException(status_code=404, detail="Linked login account not found")
    return sb.insert_one(
        "staff_members",
        {
            "staff_user_id": payload.staff_user_id,
            "full_name": payload.full_name.strip(),
            "designation": payload.designation.strip(),
            "phone": payload.phone.strip(),
            "email": payload.email.strip().lower() if payload.email else None,
            "monthly_salary": payload.monthly_salary,
            "join_date": payload.join_date or date.today(),
            "is_active": payload.is_active,
        },
    )


@router.patch("/api/staff-members/{member_id}", response_model=StaffMemberOut)
def update_staff_member(
    member_id: int,
    payload: StaffMemberUpdate,
    sb: SupabaseRestClient = Depends(get_sb),
    _: dict[str, Any] = Depends(require_admin),
):
    existing = sb.get_by_id("staff_members", member_id)
    if existing is None:
        raise HTTPException(status_code=404, detail="Staff member not found")
    updates = payload.model_dump(exclude_unset=True)
    if "full_name" in updates and updates["full_name"] is not None:
        updates["full_name"] = updates["full_name"].strip()
    if "designation" in updates and updates["designation"] is not None:
        updates["designation"] = updates["designation"].strip()
    if "email" in updates and updates["email"] is not None:
        updates["email"] = updates["email"].strip().lower() or None
    if not updates:
        return existing
    updates["updated_at"] = utcnow_iso()
    return sb.update_by_id("staff_members", member_id, updates) or existing


@router.delete("/api/staff-members/{member_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_staff_member(
    member_id: int,
    sb: SupabaseRestClient = Depends(get_sb),
    _: dict[str, Any] = Depends(require_admin),
):
    existing = sb.get_by_id("staff_members", member_id)
    if existing is None:
        raise HTTPException(status_code=404, detail="Staff member not found")
    sb.delete_by_id("staff_members", member_id)
    return None


# ---------------------------------------------------------------------------
# Monthly Staff Payroll — Admin Only
# ---------------------------------------------------------------------------


@router.get("/api/payroll", response_model=list[StaffPayrollOut])
def list_payroll(
    month: str = Query(default_factory=_current_month, pattern=r"^\d{4}-\d{2}$"),
    sb: SupabaseRestClient = Depends(get_sb),
    _: dict[str, Any] = Depends(require_admin),
):
    rows = sb.select("staff_payroll", params={"month": f"eq.{month}"}, order="id.asc")
    return _enrich_payroll_rows(sb, rows)


@router.post("/api/payroll/generate", response_model=list[StaffPayrollOut])
def generate_monthly_payroll(
    payload: PayrollGenerateRequest,
    sb: SupabaseRestClient = Depends(get_sb),
    _: dict[str, Any] = Depends(require_admin),
):
    active_members = sb.select("staff_members", params={"is_active": "eq.true"}, order="id.asc")
    existing_rows = sb.select("staff_payroll", params={"month": f"eq.{payload.month}"})
    existing_member_ids = {r["staff_member_id"] for r in existing_rows}

    for member in active_members:
        if member["id"] in existing_member_ids:
            continue
        salary = float(member.get("monthly_salary") or 0.0)
        sb.insert_one(
            "staff_payroll",
            {
                "staff_member_id": member["id"],
                "month": payload.month,
                "base_salary": salary,
                "bonus": 0.0,
                "deductions": 0.0,
                "net_payable": salary,
                "paid_amount": 0.0,
                "payment_status": "Unpaid",
                "payment_mode": "Bank Transfer",
            },
        )
    rows = sb.select("staff_payroll", params={"month": f"eq.{payload.month}"}, order="id.asc")
    return _enrich_payroll_rows(sb, rows)


@router.patch("/api/payroll/{payroll_id}", response_model=StaffPayrollOut)
def update_payroll(
    payroll_id: int,
    payload: PayrollUpdateRequest,
    sb: SupabaseRestClient = Depends(get_sb),
    current_admin: dict[str, Any] = Depends(require_admin),
):
    row = sb.get_by_id("staff_payroll", payroll_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Payroll entry not found")

    base = float(row["base_salary"])
    bonus = float(payload.bonus if payload.bonus is not None else row["bonus"])
    deductions = float(payload.deductions if payload.deductions is not None else row["deductions"])
    net_payable = round(max(0.0, base + bonus - deductions), 2)

    paid_amount = float(payload.paid_amount if payload.paid_amount is not None else row["paid_amount"])
    if payload.payment_status is not None:
        status_val = payload.payment_status
        if status_val == "Paid" and payload.paid_amount is None and paid_amount == 0.0:
            paid_amount = net_payable
        elif status_val == "Unpaid" and payload.paid_amount is None:
            paid_amount = 0.0
    else:
        if paid_amount <= 0:
            status_val = "Unpaid"
        elif paid_amount >= net_payable:
            status_val = "Paid"
        else:
            status_val = "Partial"

    paid_date = payload.paid_date
    if paid_date is None and status_val in ("Paid", "Partial"):
        paid_date = row.get("paid_date") or date.today()
    elif status_val == "Unpaid":
        paid_date = None

    updates = {
        "bonus": bonus,
        "deductions": deductions,
        "net_payable": net_payable,
        "paid_amount": round(paid_amount, 2),
        "payment_status": status_val,
        "paid_date": paid_date,
        "payment_mode": payload.payment_mode or row.get("payment_mode") or "Bank Transfer",
        "remarks": payload.remarks if payload.remarks is not None else row.get("remarks"),
        "updated_at": utcnow_iso(),
    }
    updated = sb.update_by_id("staff_payroll", payroll_id, updates) or {**row, **updates}

    if payload.sync_to_expenditure:
        linked_exp = sb.select_one(
            "monthly_expenditures", params={"staff_payroll_id": f"eq.{payroll_id}"}
        )
        member = sb.get_by_id("staff_members", row["staff_member_id"]) or {}
        exp_title = f"Salary - {member.get('full_name', 'Staff')} ({row['month']})"
        if paid_amount > 0 and status_val in ("Paid", "Partial"):
            if linked_exp:
                sb.update_by_id(
                    "monthly_expenditures",
                    linked_exp["id"],
                    {
                        "title": exp_title,
                        "amount": round(paid_amount, 2),
                        "expense_date": paid_date or date.today(),
                        "payment_mode": updates["payment_mode"],
                        "remarks": updates["remarks"],
                    },
                )
            else:
                sb.insert_one(
                    "monthly_expenditures",
                    {
                        "month": row["month"],
                        "category": "Salary",
                        "title": exp_title,
                        "amount": round(paid_amount, 2),
                        "expense_date": paid_date or date.today(),
                        "payment_mode": updates["payment_mode"],
                        "remarks": updates["remarks"],
                        "staff_payroll_id": payroll_id,
                        "created_by": current_admin["id"],
                    },
                )
        elif linked_exp and paid_amount <= 0:
            sb.delete_by_id("monthly_expenditures", linked_exp["id"])

    return _enrich_payroll_rows(sb, [updated])[0]


# ---------------------------------------------------------------------------
# Monthly Expenditures & Finance Summary — Admin Only
# ---------------------------------------------------------------------------


@router.get("/api/expenditures", response_model=MonthlyFinanceSummaryOut)
def get_monthly_expenditures(
    month: str = Query(default_factory=_current_month, pattern=r"^\d{4}-\d{2}$"),
    sb: SupabaseRestClient = Depends(get_sb),
    _: dict[str, Any] = Depends(require_admin),
):
    expenditures = sb.select(
        "monthly_expenditures",
        params={"month": f"eq.{month}"},
        order="expense_date.desc,id.desc",
    )
    total_salary = round(
        sum(float(e["amount"]) for e in expenditures if e.get("category") == "Salary"), 2
    )
    total_other = round(
        sum(float(e["amount"]) for e in expenditures if e.get("category") != "Salary"), 2
    )
    total_expenditure = round(total_salary + total_other, 2)

    all_txns = sb.select("fee_transactions", select="amount_paid,payment_date")
    total_fees_collected = round(
        sum(
            float(t["amount_paid"])
            for t in all_txns
            if str(t.get("payment_date", "")).startswith(month)
        ),
        2,
    )

    return MonthlyFinanceSummaryOut(
        month=month,
        total_fees_collected=total_fees_collected,
        total_salary_paid=total_salary,
        total_other_expenses=total_other,
        total_expenditure=total_expenditure,
        net_balance=round(total_fees_collected - total_expenditure, 2),
        expenditures=expenditures,
    )


@router.post(
    "/api/expenditures",
    response_model=ExpenditureOut,
    status_code=status.HTTP_201_CREATED,
)
def create_expenditure(
    payload: ExpenditureCreate,
    sb: SupabaseRestClient = Depends(get_sb),
    current_admin: dict[str, Any] = Depends(require_admin),
):
    return sb.insert_one(
        "monthly_expenditures",
        {
            "month": payload.month,
            "category": payload.category,
            "title": payload.title.strip(),
            "amount": payload.amount,
            "expense_date": payload.expense_date or date.today(),
            "payment_mode": payload.payment_mode,
            "remarks": payload.remarks,
            "created_by": current_admin["id"],
        },
    )


@router.patch("/api/expenditures/{expense_id}", response_model=ExpenditureOut)
def update_expenditure(
    expense_id: int,
    payload: ExpenditureUpdate,
    sb: SupabaseRestClient = Depends(get_sb),
    _: dict[str, Any] = Depends(require_admin),
):
    existing = sb.get_by_id("monthly_expenditures", expense_id)
    if existing is None:
        raise HTTPException(status_code=404, detail="Expenditure not found")
    updates = payload.model_dump(exclude_unset=True)
    if "title" in updates and updates["title"] is not None:
        updates["title"] = updates["title"].strip()
    if not updates:
        return existing
    return sb.update_by_id("monthly_expenditures", expense_id, updates) or existing


@router.delete("/api/expenditures/{expense_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_expenditure(
    expense_id: int,
    sb: SupabaseRestClient = Depends(get_sb),
    _: dict[str, Any] = Depends(require_admin),
):
    existing = sb.get_by_id("monthly_expenditures", expense_id)
    if existing is None:
        raise HTTPException(status_code=404, detail="Expenditure not found")
    sb.delete_by_id("monthly_expenditures", expense_id)
    return None
