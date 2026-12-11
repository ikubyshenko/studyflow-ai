from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.document import Document
from app.models.project import Project
from app.models.research_project import ResearchProject
from app.models.research_source import ResearchSource
from app.models.research_journal import ResearchJournalEntry
from app.models.user import User
from app.schemas.ai import ConfirmAnalysisRequest, DocumentAnalysisResponse
from app.schemas.task import TaskResponse
from app.schemas.research import (
    ResearchProjectCreate,
    ResearchProjectResponse,
    ResearchProjectUpdate,
    ResearchJournalCreate,
    ResearchJournalResponse,
    ResearchSourceCreate,
    ResearchSourcePatch,
    ResearchSourceResponse,
)
from app.services.gemini_service import analyze_research_plan_with_gemini
from app.services.analysis_service import create_tasks_from_analysis
from app.services.project_service import delete_project

router = APIRouter(prefix="/research", tags=["Research"])


def owned_research_project(db: Session, research_id: int, user: User) -> ResearchProject | None:
    return (
        db.query(ResearchProject)
        .join(Project, Project.id == ResearchProject.project_id)
        .filter(ResearchProject.id == research_id, Project.user_id == user.id)
        .first()
    )


def project_response(research: ResearchProject) -> ResearchProjectResponse:
    return ResearchProjectResponse(
        id=research.id,
        project_id=research.project_id,
        title=research.project.title,
        description=research.project.description,
        university=research.university,
        education_level=research.education_level,
        education_program=research.education_program,
        topic=research.topic,
        final_deadline=research.final_deadline,
        created_at=research.created_at,
    )


@router.get("/projects", response_model=list[ResearchProjectResponse])
def list_research_projects(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    records = (
        db.query(ResearchProject)
        .join(Project, Project.id == ResearchProject.project_id)
        .filter(Project.user_id == user.id)
        .order_by(ResearchProject.created_at.desc())
        .all()
    )
    return [project_response(item) for item in records]


@router.post("/projects", response_model=ResearchProjectResponse, status_code=status.HTTP_201_CREATED)
def create_research_project(request: ResearchProjectCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if request.final_deadline.date() <= date.today():
        raise HTTPException(status_code=422, detail="Final deadline must be in the future")
    project = Project(user_id=user.id, title=request.title, description=request.description, status="active")
    db.add(project)
    db.flush()
    research = ResearchProject(
        project_id=project.id,
        university=request.university,
        education_level=request.education_level,
        education_program=request.education_program,
        topic=request.topic,
        final_deadline=request.final_deadline,
    )
    db.add(research)
    db.commit()
    db.refresh(research)
    return project_response(research)


@router.delete("/projects/{research_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_research_project(research_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    research = owned_research_project(db, research_id, user)
    if not research:
        raise HTTPException(status_code=404, detail="Research project not found")
    project_id = research.project_id
    db.query(ResearchJournalEntry).filter(ResearchJournalEntry.research_project_id == research.id).delete(synchronize_session=False)
    db.delete(research)
    db.flush()
    if not delete_project(db, project_id, user):
        raise HTTPException(status_code=404, detail="Research project not found")


@router.patch("/projects/{research_id}", response_model=ResearchProjectResponse)
def update_research_project(research_id: int, request: ResearchProjectUpdate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    research = owned_research_project(db, research_id, user)
    if not research:
        raise HTTPException(status_code=404, detail="Research project not found")
    for key, value in request.model_dump(exclude_unset=True).items():
        setattr(research, key, value)
    db.commit()
    db.refresh(research)
    return project_response(research)


@router.get("/projects/{research_id}/sources", response_model=list[ResearchSourceResponse])
def list_sources(research_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if not owned_research_project(db, research_id, user):
        raise HTTPException(status_code=404, detail="Research project not found")
    return db.query(ResearchSource).filter(ResearchSource.research_project_id == research_id).order_by(ResearchSource.created_at.desc()).all()


@router.post("/projects/{research_id}/sources", response_model=ResearchSourceResponse, status_code=status.HTTP_201_CREATED)
def create_source(research_id: int, request: ResearchSourceCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    research = owned_research_project(db, research_id, user)
    if not research:
        raise HTTPException(status_code=404, detail="Research project not found")
    if request.document_id is not None and not db.query(Document).filter(Document.id == request.document_id, Document.project_id == research.project_id).first():
        raise HTTPException(status_code=404, detail="Document not found in this research project")
    source = ResearchSource(research_project_id=research.id, **request.model_dump())
    db.add(source)
    db.commit()
    db.refresh(source)
    return source


@router.patch("/projects/{research_id}/sources/{source_id}", response_model=ResearchSourceResponse)
def update_source(research_id: int, source_id: int, request: ResearchSourcePatch, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    research = owned_research_project(db, research_id, user)
    source = db.query(ResearchSource).filter(ResearchSource.id == source_id, ResearchSource.research_project_id == research_id).first() if research else None
    if not source:
        raise HTTPException(status_code=404, detail="Research source not found")
    if request.document_id is not None and not db.query(Document).filter(Document.id == request.document_id, Document.project_id == research.project_id).first():
        raise HTTPException(status_code=404, detail="Document not found in this research project")
    for key, value in request.model_dump(exclude_unset=True).items():
        setattr(source, key, value)
    db.commit()
    db.refresh(source)
    return source


@router.delete("/projects/{research_id}/sources/{source_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_source(research_id: int, source_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    research = owned_research_project(db, research_id, user)
    source = db.query(ResearchSource).filter(ResearchSource.id == source_id, ResearchSource.research_project_id == research_id).first() if research else None
    if not source:
        raise HTTPException(status_code=404, detail="Research source not found")
    db.delete(source)
    db.commit()


@router.get("/projects/{research_id}/journal", response_model=list[ResearchJournalResponse])
def list_journal(research_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if not owned_research_project(db, research_id, user):
        raise HTTPException(status_code=404, detail="Research project not found")
    return db.query(ResearchJournalEntry).filter(ResearchJournalEntry.research_project_id == research_id).order_by(ResearchJournalEntry.entry_date.desc(), ResearchJournalEntry.id.desc()).all()


@router.post("/projects/{research_id}/journal", response_model=ResearchJournalResponse, status_code=status.HTTP_201_CREATED)
def create_journal_entry(research_id: int, request: ResearchJournalCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if not owned_research_project(db, research_id, user):
        raise HTTPException(status_code=404, detail="Research project not found")
    entry = ResearchJournalEntry(research_project_id=research_id, **request.model_dump())
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


@router.delete("/projects/{research_id}/journal/{entry_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_journal_entry(research_id: int, entry_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if not owned_research_project(db, research_id, user):
        raise HTTPException(status_code=404, detail="Research project not found")
    entry = db.query(ResearchJournalEntry).filter(ResearchJournalEntry.id == entry_id, ResearchJournalEntry.research_project_id == research_id).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Journal entry not found")
    db.delete(entry)
    db.commit()


@router.post("/projects/{research_id}/documents/{document_id}/analyze", response_model=DocumentAnalysisResponse)
def analyze_research_document(research_id: int, document_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    research = owned_research_project(db, research_id, user)
    document = db.query(Document).filter(Document.id == document_id, Document.project_id == research.project_id).first() if research else None
    if not document:
        raise HTTPException(status_code=404, detail="Research document not found")
    if document.processing_status != "completed":
        raise HTTPException(status_code=400, detail="Document is not ready for analysis")
    try:
        return analyze_research_plan_with_gemini(
            document.id,
            document.extracted_text or "",
            research.final_deadline.date(),
            university=research.university,
            education_level=research.education_level,
            education_program=research.education_program,
            topic=research.topic,
        )
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
    except RuntimeError:
        raise HTTPException(status_code=502, detail="AI analysis service is temporarily unavailable")


@router.post("/projects/{research_id}/documents/{document_id}/confirm", response_model=list[TaskResponse], status_code=status.HTTP_201_CREATED)
def confirm_research_analysis(research_id: int, document_id: int, request: ConfirmAnalysisRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    research = owned_research_project(db, research_id, user)
    document = db.query(Document).filter(Document.id == document_id, Document.project_id == research.project_id).first() if research else None
    if not document:
        raise HTTPException(status_code=404, detail="Research document not found")
    if document.processing_status != "completed":
        raise HTTPException(status_code=400, detail="Document is not ready for analysis")
    try:
        return create_tasks_from_analysis(db, document, request.tasks)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
