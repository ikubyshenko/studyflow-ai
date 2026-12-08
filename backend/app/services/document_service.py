from pathlib import Path
from uuid import uuid4

from fastapi import UploadFile
from sqlalchemy.orm import Session

from app.models.document import Document
from app.models.project import Project
from app.models.user import User
from app.services.document_parser import extract_text

UPLOAD_DIR = Path(__file__).resolve().parents[1] / "uploads"

MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB

ALLOWED_EXTENSIONS = {
    ".pdf": "application/pdf",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}


async def upload_document(
    db: Session,
    project_id: int,
    file: UploadFile,
    current_user: User,
) -> Document | None:

    project = db.query(Project).filter(
        Project.id == project_id,
        Project.user_id == current_user.id,
    ).first()

    if not project:
        return None

    extension = Path(file.filename or "").suffix.lower()

    if extension not in ALLOWED_EXTENSIONS:
        raise ValueError("Only PDF and DOCX files are allowed")

    content_type = ALLOWED_EXTENSIONS[extension]

    file_id = uuid4().hex
    stored_filename = f"{file_id}{extension}"

    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

    file_path = UPLOAD_DIR / stored_filename
    file_size = 0
    first_chunk = b""

    try:
        with file_path.open("wb") as buffer:
            while chunk := await file.read(1024 * 1024):
                if not first_chunk:
                    first_chunk = chunk[:8]

                file_size += len(chunk)

                if file_size > MAX_FILE_SIZE:
                    raise ValueError("File size exceeds 10 MB")

                buffer.write(chunk)

        if extension == ".pdf" and not first_chunk.startswith(b"%PDF-"):
            raise ValueError("Invalid PDF file")

        if extension == ".docx" and not first_chunk.startswith(b"PK"):
            raise ValueError("Invalid DOCX file")

        extracted_text = extract_text(str(file_path))
        document = Document(
            project_id=project.id,
            filename=file.filename,
            file_path=str(file_path),
            file_type=content_type,
            file_size=file_size,
            extracted_text=extracted_text,
            processing_status="completed",
        )

        db.add(document)
        db.commit()
        db.refresh(document)

        return document

    except Exception:
        db.rollback()

        if file_path.exists():
            file_path.unlink()

        raise

    finally:
        await file.close()

def get_project_documents(
    db: Session,
    project_id: int,
    current_user: User,
) -> list[Document] | None:

    project = db.query(Project).filter(
        Project.id == project_id,
        Project.user_id == current_user.id,
    ).first()

    if not project:
        return None

    return db.query(Document).filter(
        Document.project_id == project_id
    ).order_by(Document.created_at.desc()).all()

def get_document_for_analysis(
    db: Session,
    document_id: int,
    current_user: User,
) -> Document | None:

    document = db.query(Document).join(
        Project,
        Document.project_id == Project.id,
    ).filter(
        Document.id == document_id,
        Project.user_id == current_user.id,
    ).first()

    return document


def get_document_for_user(
    db: Session,
    project_id: int,
    document_id: int,
    current_user: User,
) -> Document | None:
    return db.query(Document).join(
        Project,
        Document.project_id == Project.id,
    ).filter(
        Document.id == document_id,
        Document.project_id == project_id,
        Project.user_id == current_user.id,
    ).first()


def delete_document(
    db: Session,
    project_id: int,
    document_id: int,
    current_user: User,
) -> bool:
    document = get_document_for_user(db, project_id, document_id, current_user)
    if not document:
        return False

    file_path = Path(document.file_path)
    db.delete(document)
    db.commit()

    try:
        file_path.unlink(missing_ok=True)
    except OSError:
        # The database record is already removed; a stale upload can be cleaned up later.
        pass

    return True
