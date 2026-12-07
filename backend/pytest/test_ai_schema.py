from app.schemas.ai import (
    DocumentAnalysisResponse,
    ExtractedTask,
    ExtractedSubtask,
)

result = DocumentAnalysisResponse(
    document_id=2,
    summary="Complete an academic writing assignment.",
    tasks=[
        ExtractedTask(
            title="Complete research paper",
            description="Prepare the academic paper.",
            deadline="2026-12-20",
            priority="high",
            subtasks=[
                ExtractedSubtask(
                    title="Write introduction"
                ),
                ExtractedSubtask(
                    title="Write conclusion"
                ),
            ],
        )
    ],
)

print(result.model_dump_json(indent=2))