"""Module 02: Network Dataset Management endpoints."""

from typing import Optional

from fastapi import APIRouter, Depends, File, Query, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.auth import MessageResponse
from app.schemas.dataset import (
    DatasetDetailResponse,
    DatasetListResponse,
    DatasetPreviewResponse,
    DatasetUploadResponse,
)
from app.services.dataset_service import (
    delete_owned_dataset,
    get_dataset_preview,
    get_owned_dataset,
    list_user_datasets,
    prepare_dataset_download,
    to_dataset_detail,
    upload_and_inspect_dataset,
)

router = APIRouter(prefix="/datasets", tags=["Dataset Management (Module 02)"])


@router.post(
    "/upload",
    response_model=DatasetUploadResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Upload and preliminarily inspect a network traffic CSV dataset",
)
async def upload_dataset(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DatasetUploadResponse:
    detail = await upload_and_inspect_dataset(db=db, current_user=current_user, upload_file=file)
    return DatasetUploadResponse(
        message="Dataset uploaded and preliminary inspection completed.",
        dataset=detail,
    )


@router.get(
    "",
    response_model=DatasetListResponse,
    status_code=status.HTTP_200_OK,
    summary="List datasets owned by the authenticated user",
)
def list_datasets(
    search: Optional[str] = Query(default=None, max_length=255),
    validation_status: Optional[str] = Query(default=None, alias="status"),
    date_from: Optional[str] = Query(default=None, description="Filter start date (YYYY-MM-DD)"),
    date_to: Optional[str] = Query(default=None, description="Filter end date (YYYY-MM-DD)"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    sort_by: str = Query(default="created_at"),
    sort_order: str = Query(default="desc"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DatasetListResponse:
    return list_user_datasets(
        db=db,
        user_id=current_user.id,
        search=search,
        validation_status=validation_status,
        date_from=date_from,
        date_to=date_to,
        page=page,
        page_size=page_size,
        sort_by=sort_by,
        sort_order=sort_order,
    )


@router.get(
    "/{dataset_id}",
    response_model=DatasetDetailResponse,
    status_code=status.HTTP_200_OK,
    summary="Retrieve preliminary inspection metadata for an owned dataset",
)
def get_dataset_details(
    dataset_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DatasetDetailResponse:
    dataset = get_owned_dataset(db=db, dataset_id=dataset_id, user_id=current_user.id)
    return to_dataset_detail(dataset)


@router.get(
    "/{dataset_id}/preview",
    response_model=DatasetPreviewResponse,
    status_code=status.HTTP_200_OK,
    summary="Preview paginated rows of an owned CSV dataset",
)
def preview_dataset(
    dataset_id: int,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DatasetPreviewResponse:
    return get_dataset_preview(
        db=db,
        dataset_id=dataset_id,
        user_id=current_user.id,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/{dataset_id}/download",
    status_code=status.HTTP_200_OK,
    summary="Download the original unmodified CSV dataset",
)
def download_dataset(
    dataset_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FileResponse:
    file_path, original_filename = prepare_dataset_download(
        db=db,
        dataset_id=dataset_id,
        user_id=current_user.id,
    )
    return FileResponse(
        path=str(file_path),
        media_type="text/csv",
        filename=original_filename,
    )


@router.delete(
    "/{dataset_id}",
    response_model=MessageResponse,
    status_code=status.HTTP_200_OK,
    summary="Delete an owned dataset and its stored file",
)
def delete_dataset(
    dataset_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    filename = delete_owned_dataset(db=db, dataset_id=dataset_id, user_id=current_user.id)
    return MessageResponse(message=f"Dataset '{filename}' deleted successfully.")
