from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.auth import get_current_staff, require_admin
from app.schemas import LeadConvertResponse, LeadCreate, LeadOut, LeadUpdate, StudentOut
from app.services import convert_lead_to_student
from app.supabase_rest import SupabaseRestClient, get_sb, utcnow_iso

router = APIRouter(prefix="/api/leads", tags=["leads"])


@router.get("", response_model=list[LeadOut])
def list_leads(
    status_filter: str | None = Query(default=None, alias="status"),
    source: str | None = Query(default=None),
    q: str | None = Query(default=None),
    sb: SupabaseRestClient = Depends(get_sb),
    _: dict[str, Any] = Depends(get_current_staff),
):
    params: list[tuple[str, str]] = []
    if status_filter and status_filter != "All":
        params.append(("status", f"eq.{status_filter}"))
    if source and source != "All":
        params.append(("source", f"eq.{source}"))
    if q and q.strip():
        pattern = f"*{q.strip()}*"
        params.append(
            ("or", f"(name.ilike.{pattern},phone.ilike.{pattern},course_of_interest.ilike.{pattern})")
        )
    return sb.select("leads", params=params, order="created_at.desc,id.desc")


@router.post("", response_model=LeadOut, status_code=status.HTTP_201_CREATED)
def create_lead(
    payload: LeadCreate,
    sb: SupabaseRestClient = Depends(get_sb),
    _: dict[str, Any] = Depends(get_current_staff),
):
    lead = sb.insert_one(
        "leads",
        {
            "name": payload.name.strip(),
            "phone": payload.phone.strip(),
            "email": payload.email.strip() if payload.email else None,
            "course_of_interest": payload.course_of_interest.strip(),
            "source": payload.source,
            "status": payload.status,
            "next_followup_date": payload.next_followup_date,
            "notes": payload.notes,
        },
    )
    if payload.status == "Converted":
        convert_lead_to_student(sb, lead)
        lead = sb.get_by_id("leads", lead["id"]) or lead
    return lead


@router.patch("/{lead_id}", response_model=LeadOut)
def update_lead(
    lead_id: int,
    payload: LeadUpdate,
    sb: SupabaseRestClient = Depends(get_sb),
    _: dict[str, Any] = Depends(get_current_staff),
):
    lead = sb.get_by_id("leads", lead_id)
    if lead is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lead not found")

    data = payload.model_dump(exclude_unset=True)
    new_status = data.pop("status", None)
    updates: dict[str, Any] = {
        field: value.strip() if isinstance(value, str) else value
        for field, value in data.items()
    }
    if new_status is not None and new_status != "Converted":
        updates["status"] = new_status
    if updates:
        updates["updated_at"] = utcnow_iso()
        lead = sb.update_by_id("leads", lead_id, updates) or lead

    if new_status == "Converted":
        convert_lead_to_student(sb, lead)
        lead = sb.get_by_id("leads", lead_id) or lead

    return lead


@router.post("/{lead_id}/convert", response_model=LeadConvertResponse)
def convert_lead(
    lead_id: int,
    sb: SupabaseRestClient = Depends(get_sb),
    _: dict[str, Any] = Depends(get_current_staff),
):
    lead = sb.get_by_id("leads", lead_id)
    if lead is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lead not found")
    student, created_new = convert_lead_to_student(sb, lead)
    updated_lead = sb.get_by_id("leads", lead_id) or lead
    return LeadConvertResponse(
        lead=LeadOut.model_validate(updated_lead),
        student=StudentOut.model_validate(student),
        created_new=created_new,
    )


@router.delete("/{lead_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_lead(
    lead_id: int,
    sb: SupabaseRestClient = Depends(get_sb),
    _: dict[str, Any] = Depends(require_admin),
):
    lead = sb.get_by_id("leads", lead_id)
    if lead is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lead not found")
    sb.delete_by_id("leads", lead_id)
