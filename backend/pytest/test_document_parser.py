from app.services.document_parser import extract_text

file_path = "../app/uploads/04e0cdda592342c588b8490ccfc61261.docx"

text = extract_text(file_path)

print("Extracted text:")
print(text[:2000])

print("\nTotal characters:", len(text))