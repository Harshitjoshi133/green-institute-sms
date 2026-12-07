from datetime import date
from typing import Any

from app.supabase_rest import SupabaseRestClient, utcnow_iso


def generate_student_code(sb: SupabaseRestClient) -> str:
    """Generate a unique human-readable student code like TGI-2026-001."""
    year = date.today().year
    prefix = f"TGI-{year}-"
    seq = sb.count("students") + 1
    while True:
        candidate = f"{prefix}{seq:03d}"
        exists = sb.select_one("students", select="id", params={"student_code": f"eq.{candidate}"})
        if not exists:
            return candidate
        seq += 1


def compute_document_completion(data: dict[str, Any]) -> bool:
    """Automated rule: flag all_documents_submitted only when all 4 items are checked."""
    return bool(
        data.get("doc_cv")
        and data.get("doc_passport")
        and data.get("doc_id_proof")
        and data.get("doc_photo")
    )


def compute_fee_totals(
    tuition_fee: float,
    uniform_fee: float,
    transactions: list[dict[str, Any]],
) -> dict[str, Any]:
    total_fees = round(float(tuition_fee) + float(uniform_fee), 2)
    paid = round(sum(float(t["amount_paid"]) for t in transactions), 2)
    balance = round(max(0.0, total_fees - paid), 2)
    status = (
        "Completed"
        if (balance <= 0.0 and total_fees > 0) or (total_fees == 0 and paid == 0)
        else "Pending"
    )
    return {
        "total_fees": total_fees,
        "total_paid": paid,
        "balance": balance,
        "status": status,
    }


def _normalize_txn(txn: dict[str, Any]) -> dict[str, Any]:
    if not txn.get("verification_status"):
        txn["verification_status"] = "Pending"
    return txn


def enrich_fee_structure(sb: SupabaseRestClient, fee: dict[str, Any]) -> dict[str, Any]:
    """Attach sorted transactions and ensure fee totals are up to date."""
    txns = [
        _normalize_txn(t)
        for t in sb.select(
            "fee_transactions",
            params={"fee_structure_id": f"eq.{fee['id']}"},
            order="payment_date.desc,id.desc",
        )
    ]
    totals = compute_fee_totals(fee["tuition_fee"], fee["uniform_fee"], txns)
    if (
        float(fee["total_fees"]) != totals["total_fees"]
        or float(fee["total_paid"]) != totals["total_paid"]
        or float(fee["balance"]) != totals["balance"]
        or fee["status"] != totals["status"]
    ):
        updated = sb.update_by_id(
            "fee_structures",
            fee["id"],
            {**totals, "updated_at": utcnow_iso()},
        )
        if updated:
            fee = updated
    fee["verified_paid"] = round(
        sum(float(t["amount_paid"]) for t in txns if t.get("verification_status") == "Admin Verified"),
        2,
    )
    fee["transactions"] = txns
    return fee


def ensure_student_fee_structure(sb: SupabaseRestClient, student_id: int) -> dict[str, Any]:
    fee = sb.select_one("fee_structures", params={"student_id": f"eq.{student_id}"})
    if fee is None:
        totals = compute_fee_totals(0.0, 0.0, [])
        fee = sb.insert_one(
            "fee_structures",
            {
                "student_id": student_id,
                "tuition_fee": 0.0,
                "uniform_fee": 0.0,
                "payment_plan": "Full Payment",
                **totals,
            },
        )
    return enrich_fee_structure(sb, fee)


def enrich_student(sb: SupabaseRestClient, student: dict[str, Any]) -> dict[str, Any]:
    fee = sb.select_one("fee_structures", params={"student_id": f"eq.{student['id']}"})
    student["fee_structure"] = enrich_fee_structure(sb, fee) if fee else None
    return student


def enrich_students(sb: SupabaseRestClient, students: list[dict[str, Any]]) -> list[dict[str, Any]]:
    if not students:
        return []
    fees = sb.select("fee_structures")
    txns = sb.select("fee_transactions", order="payment_date.desc,id.desc")
    txns_by_fee: dict[int, list[dict[str, Any]]] = {}
    for t in txns:
        _normalize_txn(t)
        txns_by_fee.setdefault(t["fee_structure_id"], []).append(t)
    fee_by_student: dict[int, dict[str, Any]] = {}
    for f in fees:
        f_txns = txns_by_fee.get(f["id"], [])
        f["transactions"] = f_txns
        f["verified_paid"] = round(
            sum(float(t["amount_paid"]) for t in f_txns if t.get("verification_status") == "Admin Verified"),
            2,
        )
        fee_by_student[f["student_id"]] = f
    for s in students:
        s["fee_structure"] = fee_by_student.get(s["id"])
    return students


def convert_lead_to_student(
    sb: SupabaseRestClient, lead: dict[str, Any]
) -> tuple[dict[str, Any], bool]:
    """
    Smart Conversion:
    When a lead is converted, automatically create a new Student profile (if not already converted)
    and initialize their FeeStructure from the matching Course catalog if available.
    Returns (student, created_new).
    """
    if lead.get("converted_student_id") is not None:
        existing = sb.get_by_id("students", lead["converted_student_id"])
        if existing is not None:
            sb.update_by_id(
                "leads",
                lead["id"],
                {"status": "Converted", "updated_at": utcnow_iso()},
            )
            return enrich_student(sb, existing), False

    student_payload = {
        "student_code": generate_student_code(sb),
        "full_name": lead["name"],
        "phone": lead["phone"],
        "email": lead.get("email"),
        "course_name": lead["course_of_interest"],
        "admission_date": date.today().isoformat(),
        "all_documents_submitted": False,
    }
    student = sb.insert_one("students", student_payload)

    course = sb.select_one(
        "courses",
        params={"name": f"ilike.{lead['course_of_interest'].strip()}"},
    )
    tuition = float(course["tuition_fee"]) if course else 0.0
    uniform = float(course["uniform_fee"]) if course else 0.0
    totals = compute_fee_totals(tuition, uniform, [])
    fee = sb.insert_one(
        "fee_structures",
        {
            "student_id": student["id"],
            "tuition_fee": tuition,
            "uniform_fee": uniform,
            "payment_plan": "Full Payment",
            **totals,
        },
    )
    fee["transactions"] = []
    student["fee_structure"] = fee

    sb.update_by_id(
        "leads",
        lead["id"],
        {
            "status": "Converted",
            "converted_student_id": student["id"],
            "updated_at": utcnow_iso(),
        },
    )
    return student, True
