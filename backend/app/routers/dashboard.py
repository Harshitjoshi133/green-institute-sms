from datetime import date
from typing import Any

from fastapi import APIRouter, Depends

from app.auth import get_current_staff
from app.schemas import DashboardStatsOut
from app.supabase_rest import SupabaseRestClient, get_sb

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


@router.get("/stats", response_model=DashboardStatsOut)
def stats(
    sb: SupabaseRestClient = Depends(get_sb),
    current_user: dict[str, Any] = Depends(get_current_staff),
):
    total_leads = sb.count("leads")
    new_leads = sb.count("leads", params={"status": "eq.New"})
    converted = sb.count("leads", params={"status": "eq.Converted"})
    total_students = sb.count("students")
    placed = sb.count("students", params={"placement_status": "eq.Selected"})
    docs = sb.count("students", params={"all_documents_submitted": "eq.true"})

    followups = sb.select(
        "leads",
        params=[
            ("next_followup_date", "not.is.null"),
            ("status", "in.(New,Contacted,Follow-up)"),
        ],
        order="next_followup_date.asc",
        limit=8,
    )

    is_admin = current_user.get("role") == "admin"
    if not is_admin:
        return DashboardStatsOut(
            total_leads=total_leads,
            new_leads=new_leads,
            converted_leads=converted,
            conversion_rate=round(converted / total_leads * 100, 1) if total_leads else 0.0,
            total_students=total_students,
            placed_students=placed,
            docs_complete_students=docs,
            upcoming_followups=followups,
            recent_transactions=[],
        )

    fees = sb.select("fee_structures", select="total_fees,total_paid,balance,status")
    billed = sum(float(f["total_fees"]) for f in fees)
    collected = sum(float(f["total_paid"]) for f in fees)
    pending = sum(float(f["balance"]) for f in fees)
    pending_students = sum(1 for f in fees if f["status"] == "Pending")

    recent = sb.select("fee_transactions", order="id.desc", limit=8)
    for t in recent:
        if not t.get("verification_status"):
            t["verification_status"] = "Pending"

    all_txns = sb.select("fee_transactions", select="verification_status")
    pending_verification_count = sum(
        1 for t in all_txns if (t.get("verification_status") or "Pending") != "Admin Verified"
    )

    current_month = date.today().strftime("%Y-%m")
    try:
        month_expenses = sb.select(
            "monthly_expenditures",
            select="amount",
            params={"month": f"eq.{current_month}"},
        )
        monthly_expenditure = round(sum(float(e["amount"]) for e in month_expenses), 2)
    except Exception:
        monthly_expenditure = 0.0

    return DashboardStatsOut(
        total_leads=total_leads,
        new_leads=new_leads,
        converted_leads=converted,
        conversion_rate=round(converted / total_leads * 100, 1) if total_leads else 0.0,
        total_students=total_students,
        placed_students=placed,
        docs_complete_students=docs,
        total_fees_billed=float(billed),
        total_fees_collected=float(collected),
        total_fees_pending=float(pending),
        pending_fee_students=pending_students,
        pending_verification_count=pending_verification_count,
        monthly_expenditure=monthly_expenditure,
        upcoming_followups=followups,
        recent_transactions=recent,
    )
