from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status

from app.auth import create_access_token, get_current_staff, verify_password
from app.schemas import LoginRequest, StaffUserOut, TokenResponse
from app.supabase_rest import SupabaseRestClient, get_sb

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, sb: SupabaseRestClient = Depends(get_sb)):
    email = payload.email.strip().lower()
    user = sb.select_one("staff_users", params={"email": f"eq.{email}"})
    if user is None or not verify_password(payload.password, user["hashed_password"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )
    if not user.get("is_active", True):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account disabled")
    token = create_access_token(user)
    return TokenResponse(access_token=token, user=StaffUserOut.model_validate(user))


@router.get("/me", response_model=StaffUserOut)
def me(current_user: dict[str, Any] = Depends(get_current_staff)):
    return current_user
