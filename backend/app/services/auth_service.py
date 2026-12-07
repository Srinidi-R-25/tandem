"""Authentication and user account service operations."""

from datetime import datetime, timezone
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.core.security import hash_password, verify_password
from app.models.revoked_token import RevokedToken
from app.models.user import User
from app.schemas.auth import LoginRequest, RegisterRequest
from app.services.activity_service import log_activity


def register_user(db: Session, payload: RegisterRequest) -> User:
    """Register a new user after enforcing unique email and username checks."""
    existing_email = (
        db.query(User)
        .filter(func.lower(User.email) == payload.email.lower())
        .first()
    )
    if existing_email:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email address already exists.",
        )

    existing_username = (
        db.query(User)
        .filter(func.lower(User.username) == payload.username.lower())
        .first()
    )
    if existing_username:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This username is already taken.",
        )

    user = User(
        full_name=payload.full_name,
        username=payload.username,
        email=payload.email.lower(),
        password_hash=hash_password(payload.password),
        is_active=True,
    )
    db.add(user)
    db.flush()

    log_activity(
        db=db,
        user_id=user.id,
        action="USER_REGISTERED",
        description=f"Account created for username '{user.username}'.",
    )
    db.commit()
    db.refresh(user)
    return user


def authenticate_user(db: Session, payload: LoginRequest) -> User:
    """Validate credentials against email or username and ensure account is active."""
    normalized_identifier = payload.identifier.strip().lower()
    user: Optional[User] = (
        db.query(User)
        .filter(
            or_(
                func.lower(User.email) == normalized_identifier,
                func.lower(User.username) == normalized_identifier,
            )
        )
        .first()
    )

    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email/username or password.",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This user account is inactive or disabled.",
        )

    log_activity(
        db=db,
        user_id=user.id,
        action="USER_LOGIN",
        description="Authenticated successfully into TANDEM.",
    )
    db.commit()
    db.refresh(user)
    return user


def revoke_token(db: Session, jti: str, user_id: int, expires_at: datetime) -> None:
    """Persist a revoked JWT identifier so logout invalidates active tokens."""
    existing = db.query(RevokedToken).filter(RevokedToken.jti == jti).first()
    if existing:
        return

    # Opportunistically clean up already-expired revocation rows
    now = datetime.now(timezone.utc)
    db.query(RevokedToken).filter(RevokedToken.expires_at < now).delete(synchronize_session=False)

    revoked = RevokedToken(
        jti=jti,
        user_id=user_id,
        expires_at=expires_at,
    )
    db.add(revoked)
    log_activity(
        db=db,
        user_id=user_id,
        action="USER_LOGOUT",
        description="Signed out and invalidated active session.",
    )
    db.commit()


def is_token_revoked(db: Session, jti: str) -> bool:
    """Return True if a token's jti has been revoked."""
    return db.query(RevokedToken.id).filter(RevokedToken.jti == jti).first() is not None
