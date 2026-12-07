"""Dataset upload, ownership enforcement, querying, preview, download, and deletion services."""

from datetime import datetime, time, timezone
import math
from pathlib import Path
import re
from typing import Optional
import uuid

from fastapi import HTTPException, UploadFile, status
from sqlalchemy import asc, desc
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.dataset import Dataset
from app.models.user import User
from app.schemas.dataset import (
    DatasetDetailResponse,
    DatasetListResponse,
    DatasetPreviewResponse,
    DatasetSummaryItem,
)
from app.services.activity_service import log_activity
from app.services.csv_inspector import CSVValidationError, inspect_csv_file, read_csv_preview

UPLOAD_CHUNK_SIZE = 1024 * 1024  # 1 MB streaming chunks


def _sanitize_original_filename(filename: Optional[str]) -> str:
    """Strip directory components and unsafe characters from user-supplied filenames."""
    if not filename:
        return ""
    base_name = Path(filename).name.strip()
    # Keep safe characters for display and Content-Disposition download header
    sanitized = re.sub(r"[^a-zA-Z0-9._\- ()]", "_", base_name)
    return sanitized[:255]


def _resolve_safe_dataset_path(stored_relative_path: str) -> Path:
    """Resolve a dataset path and strictly verify it stays within UPLOAD_DIR."""
    settings = get_settings()
    upload_root = settings.resolved_upload_dir.resolve()
    target_path = (upload_root / stored_relative_path).resolve()
    if not target_path.is_relative_to(upload_root):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access to requested file path is forbidden.",
        )
    return target_path


def to_dataset_summary(dataset: Dataset) -> DatasetSummaryItem:
    total_missing = sum((dataset.missing_values or {}).values())
    return DatasetSummaryItem(
        id=dataset.id,
        user_id=dataset.user_id,
        original_filename=dataset.original_filename,
        file_size=dataset.file_size,
        total_records=dataset.total_records,
        total_columns=dataset.total_columns,
        duplicate_count=dataset.duplicate_count,
        total_missing_values=total_missing,
        validation_status=dataset.validation_status,
        validation_message=dataset.validation_message,
        created_at=dataset.created_at,
        updated_at=dataset.updated_at,
    )


def to_dataset_detail(dataset: Dataset) -> DatasetDetailResponse:
    total_missing = sum((dataset.missing_values or {}).values())
    return DatasetDetailResponse(
        id=dataset.id,
        user_id=dataset.user_id,
        original_filename=dataset.original_filename,
        file_size=dataset.file_size,
        total_records=dataset.total_records,
        total_columns=dataset.total_columns,
        duplicate_count=dataset.duplicate_count,
        total_missing_values=total_missing,
        validation_status=dataset.validation_status,
        validation_message=dataset.validation_message,
        created_at=dataset.created_at,
        updated_at=dataset.updated_at,
        column_names=dataset.column_names or [],
        missing_values=dataset.missing_values or {},
        column_types=dataset.column_types or {},
        numeric_stats=dataset.numeric_stats or {},
        label_candidates=dataset.label_candidates or [],
    )


async def upload_and_inspect_dataset(
    db: Session,
    current_user: User,
    upload_file: UploadFile,
) -> DatasetDetailResponse:
    """Validate, securely store, and perform preliminary CSV inspection on an uploaded file."""
    settings = get_settings()
    original_filename = _sanitize_original_filename(upload_file.filename)

    if not original_filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A valid CSV filename is required.",
        )

    if Path(original_filename).suffix.lower() != ".csv":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only CSV (.csv) files are supported in this phase.",
        )

    stored_filename = f"{uuid.uuid4().hex}.csv"
    relative_path = f"user_{current_user.id}/{stored_filename}"
    dest_path = _resolve_safe_dataset_path(relative_path)
    dest_path.parent.mkdir(parents=True, exist_ok=True)

    max_bytes = settings.max_upload_size_bytes
    total_written = 0

    try:
        with open(dest_path, "wb") as out_file:
            while True:
                chunk = await upload_file.read(UPLOAD_CHUNK_SIZE)
                if not chunk:
                    break
                total_written += len(chunk)
                if total_written > max_bytes:
                    raise HTTPException(
                        status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                        detail=f"File exceeds the maximum allowed size of {settings.MAX_UPLOAD_SIZE_MB} MB.",
                    )
                out_file.write(chunk)

        if total_written == 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Uploaded CSV file is empty (0 bytes).",
            )

        inspection = inspect_csv_file(dest_path)

    except HTTPException:
        if dest_path.exists():
            dest_path.unlink(missing_ok=True)
        raise
    except CSVValidationError as exc:
        if dest_path.exists():
            dest_path.unlink(missing_ok=True)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc
    except Exception as exc:
        if dest_path.exists():
            dest_path.unlink(missing_ok=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to process uploaded CSV file.",
        ) from exc
    finally:
        await upload_file.close()

    dataset = Dataset(
        user_id=current_user.id,
        original_filename=original_filename,
        stored_filename=stored_filename,
        file_path=relative_path,
        file_size=total_written,
        total_records=inspection["total_records"],
        total_columns=inspection["total_columns"],
        column_names=inspection["column_names"],
        missing_values=inspection["missing_values"],
        duplicate_count=inspection["duplicate_count"],
        validation_status=inspection["validation_status"],
        validation_message=inspection["validation_message"],
        column_types=inspection["column_types"],
        numeric_stats=inspection["numeric_stats"],
        label_candidates=inspection["label_candidates"],
    )
    db.add(dataset)
    db.flush()

    log_activity(
        db=db,
        user_id=current_user.id,
        action="DATASET_UPLOADED",
        description=(
            f"Uploaded dataset '{original_filename}' "
            f"({inspection['total_records']} records, {inspection['total_columns']} columns, status: {inspection['validation_status']})."
        ),
    )
    db.commit()
    db.refresh(dataset)
    return to_dataset_detail(dataset)


def get_owned_dataset(db: Session, dataset_id: int, user_id: int) -> Dataset:
    """Fetch a dataset by ID and strictly enforce ownership."""
    dataset = db.query(Dataset).filter(Dataset.id == dataset_id).first()
    if not dataset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dataset not found.",
        )
    if dataset.user_id != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to access this dataset.",
        )
    return dataset


def list_user_datasets(
    db: Session,
    user_id: int,
    search: Optional[str] = None,
    validation_status: Optional[str] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    page: int = 1,
    page_size: int = 10,
    sort_by: str = "created_at",
    sort_order: str = "desc",
) -> DatasetListResponse:
    """Return a filtered, sorted, paginated list of datasets owned by the user."""
    query = db.query(Dataset).filter(Dataset.user_id == user_id)

    if search and search.strip():
        query = query.filter(Dataset.original_filename.ilike(f"%{search.strip()}%"))

    if validation_status and validation_status.strip().lower() != "all":
        query = query.filter(Dataset.validation_status == validation_status.strip().lower())

    if date_from:
        try:
            start_dt = datetime.combine(
                datetime.strptime(date_from, "%Y-%m-%d").date(),
                time.min,
                tzinfo=timezone.utc,
            )
            query = query.filter(Dataset.created_at >= start_dt)
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid date_from format. Expected YYYY-MM-DD.",
            ) from exc

    if date_to:
        try:
            end_dt = datetime.combine(
                datetime.strptime(date_to, "%Y-%m-%d").date(),
                time.max,
                tzinfo=timezone.utc,
            )
            query = query.filter(Dataset.created_at <= end_dt)
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid date_to format. Expected YYYY-MM-DD.",
            ) from exc

    sort_column_map = {
        "created_at": Dataset.created_at,
        "original_filename": Dataset.original_filename,
        "file_size": Dataset.file_size,
        "total_records": Dataset.total_records,
        "total_columns": Dataset.total_columns,
        "validation_status": Dataset.validation_status,
    }
    sort_column = sort_column_map.get(sort_by, Dataset.created_at)
    order_fn = asc if sort_order.lower() == "asc" else desc

    total = query.count()
    total_pages = max(1, math.ceil(total / page_size)) if total > 0 else 1
    offset = (page - 1) * page_size

    datasets = query.order_by(order_fn(sort_column), desc(Dataset.id)).offset(offset).limit(page_size).all()

    return DatasetListResponse(
        items=[to_dataset_summary(d) for d in datasets],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


def get_dataset_preview(
    db: Session,
    dataset_id: int,
    user_id: int,
    page: int = 1,
    page_size: int = 20,
) -> DatasetPreviewResponse:
    """Return a paginated slice of rows from an owned CSV dataset."""
    dataset = get_owned_dataset(db, dataset_id, user_id)
    file_path = _resolve_safe_dataset_path(dataset.file_path)

    if not file_path.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Stored dataset file could not be located on the server.",
        )

    columns, rows = read_csv_preview(
        file_path=file_path,
        column_names=dataset.column_names or [],
        page=page,
        page_size=page_size,
    )
    total_pages = max(1, math.ceil(dataset.total_records / page_size)) if dataset.total_records > 0 else 1
    missing_summary = dataset.missing_values or {}

    return DatasetPreviewResponse(
        dataset_id=dataset.id,
        original_filename=dataset.original_filename,
        columns=columns,
        rows=rows,
        page=page,
        page_size=page_size,
        total_records=dataset.total_records,
        total_columns=dataset.total_columns,
        total_pages=total_pages,
        missing_values_summary=missing_summary,
        total_missing_values=sum(missing_summary.values()),
    )


def prepare_dataset_download(db: Session, dataset_id: int, user_id: int) -> tuple[Path, str]:
    """Verify ownership and file existence, log download activity, and return (path, filename)."""
    dataset = get_owned_dataset(db, dataset_id, user_id)
    file_path = _resolve_safe_dataset_path(dataset.file_path)

    if not file_path.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Stored dataset file could not be located on the server.",
        )

    log_activity(
        db=db,
        user_id=user_id,
        action="DATASET_DOWNLOADED",
        description=f"Downloaded dataset '{dataset.original_filename}'.",
    )
    db.commit()
    return file_path, dataset.original_filename


def delete_owned_dataset(db: Session, dataset_id: int, user_id: int) -> str:
    """Delete an owned dataset's physical file and database metadata."""
    dataset = get_owned_dataset(db, dataset_id, user_id)
    filename = dataset.original_filename
    file_path = _resolve_safe_dataset_path(dataset.file_path)

    if file_path.exists():
        file_path.unlink(missing_ok=True)

    db.delete(dataset)
    log_activity(
        db=db,
        user_id=user_id,
        action="DATASET_DELETED",
        description=f"Deleted dataset '{filename}'.",
    )
    db.commit()
    return filename
