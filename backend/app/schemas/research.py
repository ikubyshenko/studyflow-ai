from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field


class ResearchProjectCreate(BaseModel):
    title: str = Field(min_length=2, max_length=200)
    description: str | None = None
    university: str | None = Field(default=None, max_length=200)
    education_level: str = Field(default="bachelor", max_length=30)
    education_program: str | None = Field(default=None, max_length=200)
    topic: str | None = Field(default=None, max_length=500)
    final_deadline: datetime


class ResearchProjectUpdate(BaseModel):
    university: str | None = Field(default=None, max_length=200)
    education_level: str | None = Field(default=None, max_length=30)
    education_program: str | None = Field(default=None, max_length=200)
    topic: str | None = Field(default=None, max_length=500)
    final_deadline: datetime | None = None


class ResearchProjectResponse(BaseModel):
    id: int
    project_id: int
    title: str
    description: str | None
    university: str | None
    education_level: str
    education_program: str | None
    topic: str | None
    final_deadline: datetime
    created_at: datetime


class ResearchSourceCreate(BaseModel):
    title: str = Field(min_length=1, max_length=500)
    authors: str | None = Field(default=None, max_length=500)
    publication_year: int | None = Field(default=None, ge=1000, le=2200)
    source_type: str = Field(default="article", max_length=40)
    url: str | None = Field(default=None, max_length=2000)
    citation: str | None = None
    notes: str | None = None
    document_id: int | None = None


class ResearchSourcePatch(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=500)
    authors: str | None = Field(default=None, max_length=500)
    publication_year: int | None = Field(default=None, ge=1000, le=2200)
    source_type: str | None = Field(default=None, max_length=40)
    url: str | None = Field(default=None, max_length=2000)
    citation: str | None = None
    notes: str | None = None
    document_id: int | None = None


class ResearchSourceResponse(BaseModel):
    id: int
    research_project_id: int
    document_id: int | None
    title: str
    authors: str | None
    publication_year: int | None
    source_type: str
    url: str | None
    citation: str | None
    notes: str | None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ResearchJournalCreate(BaseModel):
    entry_date: date
    title: str = Field(min_length=1, max_length=200)
    completed_work: str | None = None
    results: str | None = None
    issues: str | None = None
    next_steps: str | None = None


class ResearchJournalResponse(ResearchJournalCreate):
    id: int
    research_project_id: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
