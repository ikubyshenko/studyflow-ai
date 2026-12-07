from sqlalchemy.orm import Session

from app.models.project import Project
from app.models.task import Task
from app.models.user import User
from app.schemas.task import TaskCreate, TaskUpdate


def create_task(
    db: Session,
    project_id: int,
    task_data: TaskCreate,
    current_user: User,
) -> Task | None:

    project = db.query(Project).filter(
        Project.id == project_id,
        Project.user_id == current_user.id,
    ).first()

    if not project:
        return None

    if task_data.parent_task_id is not None:
        parent_task = db.query(Task).filter(
            Task.id == task_data.parent_task_id,
            Task.project_id == project_id,
        ).first()

        if not parent_task:
            raise ValueError("Parent task not found in this project")

    task = Task(
        project_id=project.id,
        **task_data.model_dump(),
    )

    db.add(task)
    db.commit()
    db.refresh(task)

    return task


def get_project_tasks(
    db: Session,
    project_id: int,
    current_user: User,
) -> list[Task] | None:

    project = db.query(Project).filter(
        Project.id == project_id,
        Project.user_id == current_user.id,
    ).first()

    if not project:
        return None

    return db.query(Task).filter(
        Task.project_id == project_id,
        Task.parent_task_id.is_(None),
    ).order_by(Task.position).all()

def update_task(
    db: Session,
    project_id: int,
    task_id: int,
    task_data: TaskUpdate,
    current_user: User,
) -> Task | None:

    project = db.query(Project).filter(
        Project.id == project_id,
        Project.user_id == current_user.id,
    ).first()

    if not project:
        return None

    task = db.query(Task).filter(
        Task.id == task_id,
        Task.project_id == project_id,
    ).first()

    if not task:
        return None

    update_data = task_data.model_dump(exclude_unset=True)

    if "parent_task_id" in update_data:
        new_parent_id = update_data["parent_task_id"]

        if new_parent_id is not None:
            if new_parent_id == task.id:
                raise ValueError("A task cannot be its own parent")

            new_parent = db.query(Task).filter(
                Task.id == new_parent_id,
                Task.project_id == project_id,
            ).first()

            if not new_parent:
                raise ValueError("Parent task not found in this project")

            current_parent = new_parent

            while current_parent is not None:
                if current_parent.id == task.id:
                    raise ValueError("Circular task relationship detected")

                current_parent = current_parent.parent_task

    for field, value in update_data.items():
        setattr(task, field, value)

    db.commit()
    db.refresh(task)

    return task

def delete_task(
    db: Session,
    project_id: int,
    task_id: int,
    current_user: User,
) -> bool:

    project = db.query(Project).filter(
        Project.id == project_id,
        Project.user_id == current_user.id,
    ).first()

    if not project:
        return False

    task = db.query(Task).filter(
        Task.id == task_id,
        Task.project_id == project_id,
    ).first()

    if not task:
        return False

    db.delete(task)
    db.commit()

    return True