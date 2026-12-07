from app.schemas.ai import DocumentAnalysisResponse
from app.services.gemini_service import analyze_with_gemini


def analyze_document_text(
    document_id: int,
    text: str,
) -> DocumentAnalysisResponse:

    if not text or not text.strip():
        raise ValueError("Document contains no text")

    return analyze_with_gemini(
        document_id=document_id,
        document_text=text,
    )