from app.core.database import SessionLocal
from app.models.user import User
from app.services.document_service import get_document_for_analysis

db = SessionLocal()

try:
    user = db.query(User).filter(
        User.id == 2
    ).first()

    document = get_document_for_analysis(
        db=db,
        document_id=2,
        current_user=user,
    )

    if document:
        print("Document:", document.filename)
        print("Status:", document.processing_status)
        print("Text length:", len(document.extracted_text or ""))
    else:
        print("Document not found")

finally:
    db.close()