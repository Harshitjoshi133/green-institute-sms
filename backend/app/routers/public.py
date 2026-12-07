from fastapi import APIRouter, Depends, status

from app.schemas import CourseOut, LeadOut, PublicInquiryCreate
from app.supabase_rest import SupabaseRestClient, get_sb

router = APIRouter(prefix="/api/public", tags=["public"])


@router.get("/courses", response_model=list[CourseOut])
def list_public_courses(sb: SupabaseRestClient = Depends(get_sb)):
    return sb.select("courses", params={"is_active": "eq.true"}, order="id.asc")


@router.post("/inquiries", response_model=LeadOut, status_code=status.HTTP_201_CREATED)
def submit_public_inquiry(
    payload: PublicInquiryCreate,
    sb: SupabaseRestClient = Depends(get_sb),
):
    return sb.insert_one(
        "leads",
        {
            "name": payload.name.strip(),
            "phone": payload.phone.strip(),
            "email": payload.email.strip() if payload.email else None,
            "course_of_interest": payload.course_of_interest.strip(),
            "source": "Website",
            "status": "New",
            "notes": payload.notes.strip() if payload.notes else None,
        },
    )
