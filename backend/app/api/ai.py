from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user

from app.models.user import User
from app.models.task import Task

from app.schemas.ai import (
    ConfirmAnalysisRequest,
    DocumentAnalysisResponse,
    DocumentResultsResponse,
)

from app.schemas.task import TaskResponse

from app.services.document_service import get_document_for_analysis
from app.services.document_analyzer import analyze_document_text
from app.services.analysis_service import create_tasks_from_analysis

router = APIRouter(
    prefix="/documents",
    tags=["AI Analysis"],
)


@router.post(
    "/{document_id}/analyze",
    response_model=DocumentAnalysisResponse,
)
def analyze_document(
    document_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    document = get_document_for_analysis(
        db=db,
        document_id=document_id,
        current_user=current_user,
    )

    if not document:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found",
        )

    if document.processing_status != "completed":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Document is not ready for analysis",
        )

    try:
        result = analyze_document_text(
            document_id=document.id,
            text=document.extracted_text or "",
        )

        return result

    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error),
        )

    except RuntimeError:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="AI analysis service is temporarily unavailable",
        )

@router.post(
    "/{document_id}/confirm",
    response_model=list[TaskResponse],
    status_code=status.HTTP_201_CREATED,
)

def confirm_document_analysis(
    document_id: int,
    request: ConfirmAnalysisRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    document = get_document_for_analysis(
        db,
        document_id,
        current_user,
    )

    if not document:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found",
        )

    if document.processing_status != "completed":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Document is not ready",
        )

    if document.analysis_status == "confirmed":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Document analysis has already been confirmed",
        )

    try:
        tasks = create_tasks_from_analysis(
            db=db,
            document=document,
            tasks_data=request.tasks,
        )

    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error),
        )

    return tasks

@router.get(
    "/{document_id}/results",
    response_model=DocumentResultsResponse,
)
def get_document_results(
    document_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    document = get_document_for_analysis(
        db,
        document_id,
        current_user,
    )

    if not document:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found",
        )

    tasks = (
        db.query(Task)
        .filter(
            Task.source_document_id == document.id,
            Task.parent_task_id.is_(None),
        )
        .order_by(Task.position)
        .all()
    )

    return DocumentResultsResponse(
        document_id=document.id,
        filename=document.filename,
        processing_status=document.processing_status,
        analysis_status=document.analysis_status,
        tasks=tasks,
    )
