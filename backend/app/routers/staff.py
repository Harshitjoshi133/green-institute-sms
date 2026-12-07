from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status

from app.auth import hash_password, require_admin
from app.schemas import StaffUserCreate, StaffUserOut, StaffUserUpdate
from app.supabase_rest import SupabaseRestClient, get_sb

router = APIRouter(prefix="/api/staff", tags=["staff"])


@router.get("", response_model=list[StaffUserOut])
def list_staff(
    sb: SupabaseRestClient = Depends(get_sb),
    _: dict[str, Any] = Depends(require_admin),
):
    return sb.select("staff_users", order="role.asc,id.asc")


@router.post("", response_model=StaffUserOut, status_code=status.HTTP_201_CREATED)
def create_staff(
    payload: StaffUserCreate,
    sb: SupabaseRestClient = Depends(get_sb),
    _: dict[str, Any] = Depends(require_admin),
):
    normalized_email = payload.email.strip().lower()
    existing = sb.select_one("staff_users", select="id", params={"email": f"eq.{normalized_email}"})
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A staff account with this email already exists",
        )
    return sb.insert_one(
        "staff_users",
        {
            "email": normalized_email,
            "full_name": payload.full_name.strip(),
            "hashed_password": hash_password(payload.password),
            "role": payload.role,
            "is_active": payload.is_active,
        },
    )


@router.patch("/{staff_id}", response_model=StaffUserOut)
def update_staff(
    staff_id: int,
    payload: StaffUserUpdate,
    sb: SupabaseRestClient = Depends(get_sb),
    current_admin: dict[str, Any] = Depends(require_admin),
):
    user = sb.get_by_id("staff_users", staff_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Staff account not found")

    if user["id"] == current_admin["id"]:
        if payload.is_active is False:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="You cannot deactivate your own account",
            )
        if payload.role is not None and payload.role != "admin":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="You cannot remove your own admin role",
            )

    if user["role"] == "admin" and ((payload.role is not None and payload.role != "admin") or payload.is_active is False):
        active_admins = sb.count(
            "staff_users", params={"role": "eq.admin", "is_active": "eq.true"}
        )
        if active_admins <= 1:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="At least one active admin account is required",
            )

    updates: dict[str, Any] = {}
    if payload.full_name is not None:
        updates["full_name"] = payload.full_name.strip()
    if payload.role is not None:
        updates["role"] = payload.role
    if payload.is_active is not None:
        updates["is_active"] = payload.is_active
    if payload.password:
        updates["hashed_password"] = hash_password(payload.password)

    if not updates:
        return user
    return sb.update_by_id("staff_users", staff_id, updates)


@router.delete("/{staff_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_staff(
    staff_id: int,
    sb: SupabaseRestClient = Depends(get_sb),
    current_admin: dict[str, Any] = Depends(require_admin),
):
    user = sb.get_by_id("staff_users", staff_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Staff account not found")
    if user["id"] == current_admin["id"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You cannot delete your own account",
        )
    if user["role"] == "admin" and user.get("is_active", True):
        active_admins = sb.count(
            "staff_users", params={"role": "eq.admin", "is_active": "eq.true"}
        )
        if active_admins <= 1:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="At least one active admin account is required",
            )
    sb.delete_by_id("staff_users", staff_id)
