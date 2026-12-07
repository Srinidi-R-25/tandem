"""Module 01: Authentication & user session endpoints."""

from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, Depends, Response, status
from jwt import InvalidTokenError
from sqlalchemy.orm import Session

from app.api.deps import extract_raw_token, get_current_user
from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import create_access_token, decode_access_token
from app.models.user import User
from app.schemas.auth import (
    AuthResponse,
    LoginRequest,
    MessageResponse,
    RegisterRequest,
    UserResponse,
)
from app.services.auth_service import authenticate_user, register_user, revoke_token

router = APIRouter(prefix="/auth", tags=["Authentication (Module 01)"])


@router.post(
    "/register",
    response_model=AuthResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new TANDEM user account",
)
def register(payload: RegisterRequest, db: Session = Depends(get_db)) -> AuthResponse:
    user = register_user(db, payload)
    return AuthResponse(
        message="Account registered successfully. Please sign in to continue.",
        user=UserResponse.model_validate(user),
    )


@router.post(
    "/login",
    response_model=AuthResponse,
    status_code=status.HTTP_200_OK,
    summary="Authenticate user and issue HttpOnly JWT session cookie",
)
def login(
    payload: LoginRequest,
    response: Response,
    db: Session = Depends(get_db),
) -> AuthResponse:
    settings = get_settings()
    user = authenticate_user(db, payload)

    expire_minutes = (
        settings.REMEMBER_ME_EXPIRE_MINUTES
        if payload.remember_me
        else settings.ACCESS_TOKEN_EXPIRE_MINUTES
    )
    token, _jti, _expires_at = create_access_token(
        user_id=user.id,
        username=user.username,
        expires_delta=timedelta(minutes=expire_minutes),
    )

    cookie_kwargs = {
        "key": settings.AUTH_COOKIE_NAME,
        "value": token,
        "httponly": True,
        "secure": settings.COOKIE_SECURE,
        "samesite": settings.COOKIE_SAMESITE,
        "path": "/",
    }
    if payload.remember_me:
        cookie_kwargs["max_age"] = expire_minutes * 60

    response.set_cookie(**cookie_kwargs)

    return AuthResponse(
        message="Signed in successfully.",
        user=UserResponse.model_validate(user),
    )


@router.post(
    "/logout",
    response_model=MessageResponse,
    status_code=status.HTTP_200_OK,
    summary="Revoke active session token and clear authentication cookie",
)
def logout(
    response: Response,
    raw_token: Optional[str] = Depends(extract_raw_token),
    db: Session = Depends(get_db),
) -> MessageResponse:
    settings = get_settings()

    if raw_token:
        try:
            payload = decode_access_token(raw_token)
            user_id = int(payload["sub"])
            jti = str(payload["jti"])
            exp_ts = int(payload["exp"])
            expires_at = datetime.fromtimestamp(exp_ts, tz=timezone.utc)
            revoke_token(db, jti=jti, user_id=user_id, expires_at=expires_at)
        except (InvalidTokenError, KeyError, ValueError, TypeError):
            pass

    response.delete_cookie(
        key=settings.AUTH_COOKIE_NAME,
        path="/",
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
    )
    return MessageResponse(message="Logged out successfully.")


@router.get(
    "/me",
    response_model=UserResponse,
    status_code=status.HTTP_200_OK,
    summary="Get the authenticated user's profile",
)
def get_me(current_user: User = Depends(get_current_user)) -> UserResponse:
    return UserResponse.model_validate(current_user)
