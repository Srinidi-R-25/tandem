"""FastAPI dependency injection helpers for database sessions and authentication."""

from typing import Optional, Tuple

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import InvalidTokenError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import decode_access_token
from app.models.user import User
from app.services.auth_service import is_token_revoked

bearer_scheme = HTTPBearer(auto_error=False)


def extract_raw_token(
    request: Request,
    bearer_creds: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
) -> Optional[str]:
    """Extract JWT token from HttpOnly cookie first, or Bearer header fallback."""
    settings = get_settings()
    cookie_token = request.cookies.get(settings.AUTH_COOKIE_NAME)
    if cookie_token:
        return cookie_token
    if bearer_creds and bearer_creds.scheme.lower() == "bearer":
        return bearer_creds.credentials
    return None


def get_current_user_with_token(
    raw_token: Optional[str] = Depends(extract_raw_token),
    db: Session = Depends(get_db),
) -> Tuple[User, dict]:
    """Authenticate the current user from JWT and verify token is not revoked."""
    if not raw_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
        )

    try:
        payload = decode_access_token(raw_token)
        user_id = int(payload["sub"])
        jti = str(payload["jti"])
    except (InvalidTokenError, KeyError, ValueError, TypeError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token.",
        ) from exc

    if is_token_revoked(db, jti):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session has been logged out or revoked.",
        )

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authenticated user no longer exists.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is inactive.",
        )

    return user, payload


def get_current_user(
    user_and_payload: Tuple[User, dict] = Depends(get_current_user_with_token),
) -> User:
    """Return only the authenticated active User model."""
    return user_and_payload[0]
