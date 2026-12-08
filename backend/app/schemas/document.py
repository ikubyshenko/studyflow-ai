from datetime import datetime

from pydantic import BaseModel, ConfigDict


class DocumentResponse(BaseModel):
    id: int
    project_id: int
    filename: str
    file_type: str
    file_size: int
    processing_status: str
    analysis_status: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
