from datetime import date
from typing import Literal
from pydantic import BaseModel, Field, field_validator
from app.schemas.task import TaskResponse

class ExtractedSubtask(BaseModel):
    title: str = Field(
        min_length=1,
        max_length=255,
    )
    deadline: date | None = None


class ExtractedTask(BaseModel):
    title: str = Field(
        min_length=1,
        max_length=255,
    )

    description: str | None = None

    deadline: date | None = None

    priority: Literal["low", "medium", "high"] = "medium"
    phase: Literal["preparation", "literature", "practice", "publication", "report"] | None = None

    subtasks: list[ExtractedSubtask] = Field(
        default_factory=list
    )

    @field_validator("priority", mode="before")
    @classmethod
    def normalize_priority(cls, value: object) -> str:
        return normalize_priority(value)


def normalize_priority(value: object) -> str:
    """Map AI or client labels to the three supported task priorities."""
    label = str(value or "").strip().casefold().replace("ё", "е")
    if label in {"low", "низкий", "низкая", "низкое", "низкого", "1", "p3"} or "низк" in label or "low" in label:
        return "low"
    if label in {"high", "высокий", "высокая", "высокое", "высокого", "urgent", "critical", "срочный", "критический", "3", "p1"} or any(word in label for word in ("высок", "срочн", "критич", "high", "urgent", "critical")):
        return "high"
    if label in {"medium", "normal", "средний", "средняя", "среднее", "обычный", "обычная", "умеренный", "2", "p2"} or any(word in label for word in ("средн", "обычн", "умерен", "medium", "normal")):
        return "medium"
    return "medium"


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
