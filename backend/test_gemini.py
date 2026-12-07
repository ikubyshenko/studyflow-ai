from app.services.gemini_service import analyze_with_gemini


sample_text = """
Assignment: Complete a research paper.

Deadline: December 20, 2026.

Requirements:
1. Write an introduction.
2. Prepare the methodology section.
3. Write the conclusion.
"""


result = analyze_with_gemini(
    document_id=999,
    document_text=sample_text,
)

print(result.model_dump_json(indent=2))