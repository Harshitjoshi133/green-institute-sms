from datetime import date, timedelta

from app.auth import hash_password
from app.config import get_settings
from app.services import compute_document_completion, compute_fee_totals
from app.supabase_rest import SupabaseRestClient


def seed_initial_data(sb: SupabaseRestClient) -> None:
    if not sb.tables_ready():
        print(
            "[Green-SMS] Supabase tables not found yet. "
            "Run backend/supabase_schema.sql in Supabase SQL Editor, then restart."
        )
        return

    settings = get_settings()

    # 1. Seed default admin & staff users if no staff users exist
    if sb.count("staff_users") == 0:
        sb.insert(
            "staff_users",
            [
                {
                    "email": settings.seed_admin_email.strip().lower(),
                    "full_name": settings.seed_admin_name,
                    "hashed_password": hash_password(settings.seed_admin_password),
                    "role": "admin",
                    "is_active": True,
                },
                {
                    "email": settings.seed_staff_email.strip().lower(),
                    "full_name": settings.seed_staff_name,
                    "hashed_password": hash_password(settings.seed_staff_password),
                    "role": "editor",
                    "is_active": True,
                },
            ],
        )

    # 2. Seed courses if empty
    if sb.count("courses") == 0:
        sb.insert(
            "courses",
            [
                {
                    "name": "Hospitality & Hotel Management",
                    "slug": "hospitality-hotel-management",
                    "duration": "12 Months",
                    "tuition_fee": 45000.0,
                    "uniform_fee": 3500.0,
                    "description": "Comprehensive training in front office, food & beverage service, housekeeping, and global hospitality standards with 100% placement assistance.",
                    "highlights": "Practical Lab Training|International Grooming|Guaranteed Interviews",
                    "is_active": True,
                },
                {
                    "name": "Aviation & Cabin Crew Operations",
                    "slug": "aviation-cabin-crew",
                    "duration": "9 Months",
                    "tuition_fee": 60000.0,
                    "uniform_fee": 4500.0,
                    "description": "Prepare for domestic and international airlines with safety drills, in-flight service simulation, communication mastery, and mock interviews.",
                    "highlights": "Mock Cabin Drills|Airline Interview Prep|Personality Development",
                    "is_active": True,
                },
                {
                    "name": "Culinary Arts & Bakery",
                    "slug": "culinary-arts-bakery",
                    "duration": "6 Months",
                    "tuition_fee": 38000.0,
                    "uniform_fee": 3000.0,
                    "description": "Hands-on commercial kitchen mastery covering continental, Indian, pastry, and food safety certifications.",
                    "highlights": "Commercial Kitchens|Chef Mentorship|Hotel Internships",
                    "is_active": True,
                },
                {
                    "name": "Travel & Tourism Management",
                    "slug": "travel-tourism-management",
                    "duration": "6 Months",
                    "tuition_fee": 32000.0,
                    "uniform_fee": 2500.0,
                    "description": "Master GDS ticketing, itinerary planning, visa documentation, and corporate travel operations.",
                    "highlights": "GDS Certification|Tour Operations|Agency Placements",
                    "is_active": True,
                },
            ],
        )

    # 3. Seed sample students & fees if students table is empty
    today = date.today()
    if sb.count("students") == 0:
        s1_data = {
            "student_code": "TGI-2026-001",
            "full_name": "Aarav Sharma",
            "phone": "+91 98765 43210",
            "email": "aarav.sharma@example.com",
            "parent_name": "Rajesh Sharma",
            "parent_phone": "+91 98765 43211",
            "address": "Sector 14, Gurugram",
            "course_name": "Hospitality & Hotel Management",
            "batch_name": "Batch A - Morning",
            "admission_date": (today - timedelta(days=45)).isoformat(),
            "uniform_issued": True,
            "uniform_size": "L",
            "id_card_issued": True,
            "doc_cv": True,
            "doc_passport": True,
            "doc_id_proof": True,
            "doc_photo": True,
            "course_progress": "Completed",
            "placement_status": "Selected",
            "company_name": "Taj Hotels",
            "job_location": "New Delhi",
            "salary_offer": "₹3.6 LPA",
            "post_placement_working": True,
        }
        s1_data["all_documents_submitted"] = compute_document_completion(s1_data)

        s2_data = {
            "student_code": "TGI-2026-002",
            "full_name": "Priya Nair",
            "phone": "+91 98111 22334",
            "email": "priya.nair@example.com",
            "parent_name": "Suresh Nair",
            "parent_phone": "+91 98111 22335",
            "address": "Indiranagar, Bengaluru",
            "course_name": "Aviation & Cabin Crew Operations",
            "batch_name": "Batch B - Afternoon",
            "admission_date": (today - timedelta(days=20)).isoformat(),
            "uniform_issued": True,
            "uniform_size": "M",
            "id_card_issued": False,
            "doc_cv": True,
            "doc_passport": False,
            "doc_id_proof": True,
            "doc_photo": True,
            "course_progress": "Ongoing",
            "placement_status": "In Process",
        }
        s2_data["all_documents_submitted"] = compute_document_completion(s2_data)

        s1 = sb.insert_one("students", s1_data)
        s2 = sb.insert_one("students", s2_data)

        t1_payload = {
            "payment_date": (today - timedelta(days=45)).isoformat(),
            "amount_paid": 48500.0,
            "payment_mode": "Online",
            "remarks": "Full payment via UPI",
        }
        f1 = sb.insert_one(
            "fee_structures",
            {
                "student_id": s1["id"],
                "tuition_fee": 45000.0,
                "uniform_fee": 3500.0,
                "payment_plan": "Full Payment",
                **compute_fee_totals(45000.0, 3500.0, [t1_payload]),
            },
        )
        sb.insert_one(
            "fee_transactions",
            {"fee_structure_id": f1["id"], "student_id": s1["id"], **t1_payload},
        )

        t2_payload = {
            "payment_date": (today - timedelta(days=20)).isoformat(),
            "amount_paid": 25000.0,
            "payment_mode": "Cash",
            "remarks": "1st EMI installment",
        }
        f2 = sb.insert_one(
            "fee_structures",
            {
                "student_id": s2["id"],
                "tuition_fee": 60000.0,
                "uniform_fee": 4500.0,
                "payment_plan": "EMI",
                **compute_fee_totals(60000.0, 4500.0, [t2_payload]),
            },
        )
        sb.insert_one(
            "fee_transactions",
            {"fee_structure_id": f2["id"], "student_id": s2["id"], **t2_payload},
        )
