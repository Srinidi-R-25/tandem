"""Pydantic schemas for dashboard summary and activity logs."""

from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, ConfigDict

from app.schemas.dataset import DatasetSummaryItem


class DashboardSummaryResponse(BaseModel):
    """Real database-backed summary for the authenticated user's dashboard."""

    total_datasets: int
    total_records: int
    total_storage_bytes: int
    valid_datasets_count: int
    warning_datasets_count: int
    latest_dataset: Optional[DatasetSummaryItem] = None


class ActivityLogItem(BaseModel):
    """Single activity log entry."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    action: str
    description: str
    created_at: datetime


class RecentActivityResponse(BaseModel):
    """Paginated list of recent user activities."""

    items: List[ActivityLogItem]
    total: int
    limit: int
    offset: int
