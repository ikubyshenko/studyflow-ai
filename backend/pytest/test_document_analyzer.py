from app.services.document_analyzer import analyze_document_text

result = analyze_document_text(
    document_id=2,
    text="Complete research paper by December 20.",
)

print(result.model_dump_json(indent=2))