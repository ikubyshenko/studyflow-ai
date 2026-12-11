from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class TaskSubtaskCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    deadline: datetime | None = None


class TaskCreate(BaseModel):
    title: str = Field(min_length=2, max_length=200)
    description: str | None = None
    priority: str = "medium"
    research_phase: str | None = None
    deadline: datetime | None = None
    parent_task_id: int | None = None
    subtasks: list[TaskSubtaskCreate] = Field(default_factory=list)


class TaskSubtaskUpdate(BaseModel):
    id: int | None = None
    title: str = Field(min_length=1, max_length=200)
    deadline: datetime | None = None


class TaskUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=200)
    description: str | None = None
    status: str | None = None
    priority: str | None = None
    research_phase: str | None = None
    deadline: datetime | None = None
    position: int | None = None
    parent_task_id: int | None = None
    subtasks: list[TaskSubtaskUpdate] | None = None

class TaskSubtaskResponse(BaseModel):
    id: int
    title: str
    description: str | None
    status: str
    priority: str
    research_phase: str | None = None
    deadline: datetime | None
    position: int
    created_at: datetime
    parent_task_id: int

    model_config = ConfigDict(from_attributes=True)

class TaskResponse(BaseModel):
    id: int
    project_id: int
    title: str
    description: str | None
    status: str
    priority: str
    research_phase: str | None = None
    deadline: datetime | None
    position: int
    created_at: datetime
    parent_task_id: int | None
    subtasks: list[TaskSubtaskResponse] = Field(default_factory=list)

    model_config = ConfigDict(from_attributes=True)
