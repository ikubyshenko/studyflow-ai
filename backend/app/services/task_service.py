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

    try:
        task_values = task_data.model_dump(exclude={"subtasks"})
        task = Task(project_id=project.id, **task_values)
        db.add(task)
        db.flush()

        for position, subtask_data in enumerate(task_data.subtasks):
            db.add(Task(
                project_id=project.id,
                parent_task_id=task.id,
                title=subtask_data.title,
                priority="medium",
                status="todo",
                position=position,
                deadline=subtask_data.deadline,
            ))

        db.commit()
        db.refresh(task)
        return task
    except Exception:
        db.rollback()
        raise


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
    subtasks_payload = update_data.pop("subtasks", None)

    existing_subtasks = []
    if subtasks_payload is not None:
        existing_subtasks = db.query(Task).filter(
            Task.parent_task_id == task.id,
            Task.project_id == project_id,
        ).all()
        existing_by_id = {subtask.id: subtask for subtask in existing_subtasks}
        incoming_ids = [item["id"] for item in subtasks_payload if item.get("id") is not None]
        if len(incoming_ids) != len(set(incoming_ids)):
            raise ValueError("A subtask can only appear once")
        if any(subtask_id not in existing_by_id for subtask_id in incoming_ids):
            raise ValueError("Subtask does not belong to this task")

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

    if subtasks_payload is not None:
        kept_ids = {item["id"] for item in subtasks_payload if item.get("id") is not None}
        for existing_subtask in existing_subtasks:
            if existing_subtask.id not in kept_ids:
                db.delete(existing_subtask)

        for position, item in enumerate(subtasks_payload):
            if item.get("id") is None:
                db.add(Task(
                    project_id=project_id,
                    parent_task_id=task.id,
                    title=item["title"],
                    priority="medium",
                    status="todo",
                    deadline=item.get("deadline"),
                    position=position,
                ))
            else:
                subtask = existing_by_id[item["id"]]
                subtask.title = item["title"]
                subtask.deadline = item.get("deadline")
                subtask.position = position

        db.flush()
        remaining_subtasks = db.query(Task).filter(Task.parent_task_id == task.id).all()
        if remaining_subtasks and all(
            subtask.status.lower() in {"done", "completed", "complete"}
            for subtask in remaining_subtasks
        ):
            task.status = "done"
        elif remaining_subtasks and task.status.lower() in {"done", "completed", "complete"}:
            task.status = "todo"

    if task.parent_task_id is not None and "status" in update_data:
        parent_task = db.query(Task).filter(
            Task.id == task.parent_task_id,
            Task.project_id == project_id,
        ).first()
        if parent_task:
            subtasks = db.query(Task).filter(Task.parent_task_id == parent_task.id).all()
            all_finished = bool(subtasks) and all(
                subtask.status.lower() in {"done", "completed", "complete"}
                for subtask in subtasks
            )
            if all_finished:
                parent_task.status = "done"
            elif parent_task.status.lower() in {"done", "completed", "complete"}:
                parent_task.status = "todo"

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
