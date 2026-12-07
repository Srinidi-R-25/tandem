"""Pydantic schemas for network dataset management endpoints."""

from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, ConfigDict


class LabelCandidate(BaseModel):
    """Detected candidate target/label column metadata."""

    column_name: str
    reason: str
    sample_values: List[str]
    distinct_sample_count: int
    note: str = "Preliminary detection only; user confirmation required in future modules."


class NumericColumnStats(BaseModel):
    """Summary statistics computed during preliminary CSV inspection."""

    count: int
    missing_count: int
    non_finite_count: int = 0
    min: Optional[float] = None
    max: Optional[float] = None
    mean: Optional[float] = None
    std: Optional[float] = None


class DatasetSummaryItem(BaseModel):
    """Dataset item returned in list/library views (never exposes server file paths)."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    original_filename: str
    file_size: int
    total_records: int
    total_columns: int
    duplicate_count: int
    total_missing_values: int = 0
    validation_status: str
    validation_message: str
    created_at: datetime
    updated_at: datetime


class DatasetDetailResponse(DatasetSummaryItem):
    """Full preliminary inspection metadata for a single dataset."""

    column_names: List[str]
    missing_values: Dict[str, int]
    column_types: Dict[str, str]
    numeric_stats: Dict[str, NumericColumnStats]
    label_candidates: List[LabelCandidate]
    inspection_notice: str = (
        "Preliminary dataset inspection only. Original file is preserved unmodified; "
        "data preprocessing, feature extraction, and ML attack analysis belong to future TANDEM modules."
    )


class DatasetListResponse(BaseModel):
    """Paginated dataset library response."""

    items: List[DatasetSummaryItem]
    total: int
    page: int
    page_size: int
    total_pages: int


class DatasetPreviewResponse(BaseModel):
    """Paginated row preview response for wide/large CSV datasets."""

    dataset_id: int
    original_filename: str
    columns: List[str]
    rows: List[Dict[str, str]]
    page: int
    page_size: int
    total_records: int
    total_columns: int
    total_pages: int
    missing_values_summary: Dict[str, int]
    total_missing_values: int


class DatasetUploadResponse(BaseModel):
    """Response returned upon successful CSV upload and preliminary validation."""

    message: str
    dataset: DatasetDetailResponse
