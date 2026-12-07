
from datetime import datetime, time, timezone

from sqlalchemy.orm import Session

from app.models.task import Task
from app.models.document import Document
from app.schemas.ai import ExtractedTask


def create_tasks_from_analysis(
    db: Session,
    document: Document,
    tasks_data: list[ExtractedTask],
) -> list[Task]:

    created_tasks = []

    try:
        if document.analysis_status == "confirmed":
            raise ValueError("Document analysis has already been confirmed")

        project_id = document.project_id

        for position, task_data in enumerate(tasks_data):

            if task_data.priority not in {"low", "medium", "high"}:
                raise ValueError("Invalid task priority")

            deadline = None

            if task_data.deadline:
                deadline = datetime.combine(
                    task_data.deadline,
                    time.min,
                    tzinfo=timezone.utc,
                )

            parent_task = Task(
                project_id=project_id,
                source_document_id=document.id,
                title=task_data.title,
                description=task_data.description,
                priority=task_data.priority,
                deadline=deadline,
                position=position,
                status="todo",
            )

            db.add(parent_task)
            db.flush()

            for subtask_position, subtask_data in enumerate(
                task_data.subtasks
            ):
                subtask = Task(
                    project_id=project_id,
                    source_document_id=document.id,
                    parent_task_id=parent_task.id,
                    title=subtask_data.title,
                    priority="medium",
                    status="todo",
                    position=subtask_position,
                )

                db.add(subtask)

            created_tasks.append(parent_task)

        document.analysis_status = "confirmed"

        db.commit()

        for task in created_tasks:
            db.refresh(task)

        return created_tasks

    except Exception:
        db.rollback()
        raise
