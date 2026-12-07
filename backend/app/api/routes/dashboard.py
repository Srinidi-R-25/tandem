"""Dashboard summary and activity log endpoints."""

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import desc, func
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.activity_log import ActivityLog
from app.models.dataset import Dataset
from app.models.user import User
from app.schemas.dashboard import (
    ActivityLogItem,
    DashboardSummaryResponse,
    RecentActivityResponse,
)
from app.services.dataset_service import to_dataset_summary

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get(
    "/summary",
    response_model=DashboardSummaryResponse,
    status_code=status.HTTP_200_OK,
    summary="Get real database-backed dataset summary metrics for the user dashboard",
)
def get_dashboard_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DashboardSummaryResponse:
    aggregates = (
        db.query(
            func.count(Dataset.id),
            func.coalesce(func.sum(Dataset.total_records), 0),
            func.coalesce(func.sum(Dataset.file_size), 0),
        )
        .filter(Dataset.user_id == current_user.id)
        .one()
    )

    valid_count = (
        db.query(func.count(Dataset.id))
        .filter(Dataset.user_id == current_user.id, Dataset.validation_status == "valid")
        .scalar()
        or 0
    )
    warning_count = (
        db.query(func.count(Dataset.id))
        .filter(Dataset.user_id == current_user.id, Dataset.validation_status == "warning")
        .scalar()
        or 0
    )

    latest_dataset = (
        db.query(Dataset)
        .filter(Dataset.user_id == current_user.id)
        .order_by(desc(Dataset.created_at), desc(Dataset.id))
        .first()
    )

    return DashboardSummaryResponse(
        total_datasets=int(aggregates[0] or 0),
        total_records=int(aggregates[1] or 0),
        total_storage_bytes=int(aggregates[2] or 0),
        valid_datasets_count=int(valid_count),
        warning_datasets_count=int(warning_count),
        latest_dataset=to_dataset_summary(latest_dataset) if latest_dataset else None,
    )


@router.get(
    "/recent-activity",
    response_model=RecentActivityResponse,
    status_code=status.HTTP_200_OK,
    summary="Get paginated recent authentication and dataset activity logs",
)
def get_recent_activity(
    limit: int = Query(default=10, ge=1, le=50),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RecentActivityResponse:
    base_query = db.query(ActivityLog).filter(ActivityLog.user_id == current_user.id)
    total = base_query.count()
    logs = (
        base_query.order_by(desc(ActivityLog.created_at), desc(ActivityLog.id))
        .offset(offset)
        .limit(limit)
        .all()
    )
    return RecentActivityResponse(
        items=[ActivityLogItem.model_validate(item) for item in logs],
        total=total,
        limit=limit,
        offset=offset,
    )
