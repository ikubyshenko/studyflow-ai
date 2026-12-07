#Моя гордость. Парсер. Аахахахах
#На самом деле думал как оптимизировать иишку
#Хотел сделать RAG analyzer, но это долго, в будущем прикручу.
#А так для оптимизации токенов это имба
from pathlib import Path

import pymupdf
from docx import Document as DocxDocument


def extract_text_from_pdf(file_path: str) -> str:
    text_parts = []

    with pymupdf.open(file_path) as pdf:
        for page in pdf:
            page_text = page.get_text()
            text_parts.append(page_text)

    return "\n".join(text_parts).strip()


def extract_text_from_docx(file_path: str) -> str:
    document = DocxDocument(file_path)

    text_parts = []

    for paragraph in document.paragraphs:
        if paragraph.text.strip():
            text_parts.append(paragraph.text)

    return "\n".join(text_parts).strip()


def extract_text(file_path: str) -> str:
    extension = Path(file_path).suffix.lower()

    if extension == ".pdf":
        return extract_text_from_pdf(file_path)

    if extension == ".docx":
        return extract_text_from_docx(file_path)

    raise ValueError("Unsupported document format")