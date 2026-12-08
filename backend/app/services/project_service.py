from pathlib import Path

from sqlalchemy.orm import Session

from app.models.document import Document
from app.models.project import Project
from app.models.user import User
from app.schemas.project import ProjectCreate
from app.schemas.project import ProjectCreate, ProjectUpdate

def create_project(
    db: Session,
    project_data: ProjectCreate,
    current_user: User,
) -> Project:

    project = Project(
        title=project_data.title,
        description=project_data.description,
        user_id=current_user.id,
    )

    db.add(project)
    db.commit()
    db.refresh(project)

    return project


def get_user_projects(
    db: Session,
    current_user: User,
) -> list[Project]:

    return db.query(Project).filter(
        Project.user_id == current_user.id
    ).all()

def update_project(
    db: Session,
    project_id: int,
    project_data: ProjectUpdate,
    current_user: User,
) -> Project | None:

    project = db.query(Project).filter(
        Project.id == project_id,
        Project.user_id == current_user.id,
    ).first()

    if not project:
        return None

    update_data = project_data.model_dump(exclude_unset=True)

    for field, value in update_data.items():
        setattr(project, field, value)

    db.commit()
    db.refresh(project)

    return project


def delete_project(
    db: Session,
    project_id: int,
    current_user: User,
) -> bool:

    project = db.query(Project).filter(
        Project.id == project_id,
        Project.user_id == current_user.id,
    ).first()

    if not project:
        return False

    document_paths = [
        Path(document.file_path)
        for document in db.query(Document).filter(Document.project_id == project.id).all()
    ]
    db.delete(project)
    db.commit()

    for file_path in document_paths:
        try:
            file_path.unlink(missing_ok=True)
        except OSError:
            pass

    return True
