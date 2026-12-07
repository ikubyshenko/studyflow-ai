from app.core.database import SessionLocal
from app.models.document import Document

db = SessionLocal()

try:
    document = db.query(Document).filter(
        Document.id == 2
    ).first()

    if document:
        print("Filename:", document.filename)
        print("Status:", document.processing_status)
        print("Extracted text:")
        print(document.extracted_text[:2000])
        print("\nTotal characters:", len(document.extracted_text))
    else:
        print("Document not found")

finally:
    db.close()