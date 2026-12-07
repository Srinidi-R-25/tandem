"""Dataset SQLAlchemy ORM model."""

from datetime import datetime, timezone
from typing import TYPE_CHECKING, Any, Dict, List

from sqlalchemy import BigInteger, DateTime, ForeignKey, Index, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base

if TYPE_CHECKING:
    from app.models.user import User


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Dataset(Base):
    """Uploaded network traffic CSV dataset metadata."""

    __tablename__ = "datasets"
    __table_args__ = (
        Index("ix_datasets_user_created", "user_id", "created_at"),
        Index("ix_datasets_user_status", "user_id", "validation_status"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    original_filename: Mapped[str] = mapped_column(String(255), index=True, nullable=False)
    stored_filename: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    file_path: Mapped[str] = mapped_column(String(500), nullable=False)
    file_size: Mapped[int] = mapped_column(BigInteger, nullable=False)
    total_records: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    total_columns: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    column_names: Mapped[List[str]] = mapped_column(JSON, nullable=False, default=list)
    missing_values: Mapped[Dict[str, int]] = mapped_column(JSON, nullable=False, default=dict)
    duplicate_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    validation_status: Mapped[str] = mapped_column(String(32), index=True, nullable=False)
    validation_message: Mapped[str] = mapped_column(Text, nullable=False)

    # Preliminary inspection metadata for Module 02 details and Module 03+ readiness
    column_types: Mapped[Dict[str, str]] = mapped_column(JSON, nullable=False, default=dict)
    numeric_stats: Mapped[Dict[str, Dict[str, Any]]] = mapped_column(JSON, nullable=False, default=dict)
    label_candidates: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, nullable=False, default=list)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, index=True, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
        onupdate=utc_now,
        nullable=False,
    )

    owner: Mapped["User"] = relationship("User", back_populates="datasets")
