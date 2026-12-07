"""Service functions for recording and querying user activity logs."""

from sqlalchemy.orm import Session

from app.models.activity_log import ActivityLog


def log_activity(db: Session, user_id: int, action: str, description: str) -> ActivityLog:
    """Create and flush an activity log entry for the given user."""
    entry = ActivityLog(
        user_id=user_id,
        action=action,
        description=description,
    )
    db.add(entry)
    db.flush()
    return entry
