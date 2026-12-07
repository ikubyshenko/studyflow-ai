from datetime import date
from pydantic import BaseModel, Field
from app.schemas.task import TaskResponse

class ExtractedSubtask(BaseModel):
    title: str = Field(
        min_length=1,
        max_length=255,
    )


class ExtractedTask(BaseModel):
    title: str = Field(
        min_length=1,
        max_length=255,
    )

    description: str | None = None

    deadline: date | None = None

    priority: str = "medium"

    subtasks: list[ExtractedSubtask] = Field(
        default_factory=list
    )


class DocumentAnalysisResponse(BaseModel):
    document_id: int

    summary: str

    tasks: list[ExtractedTask] = Field(
        default_factory=list
    )

class ConfirmAnalysisRequest(BaseModel):
    tasks: list[ExtractedTask] = Field(
        min_length=1,
    )

class DocumentResultsResponse(BaseModel):
    document_id: int
    filename: str
    processing_status: str
    analysis_status: str
    tasks: list[TaskResponse] = Field(default_factory=list)