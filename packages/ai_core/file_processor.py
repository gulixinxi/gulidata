"""
Extract text content from files for embedding.
"""
import logging
from pathlib import Path
from typing import Optional

logger = logging.getLogger(__name__)

def extract_text(file_path: str) -> str:
    """Extract text from a file based on extension."""
    path = Path(file_path)
    ext = path.suffix.lower()

    text = ""
    try:
        if ext == ".txt":
            with open(path, "r", encoding="utf-8", errors="ignore") as f:
                text = f.read()
        elif ext == ".pdf":
            try:
                import fitz  # PyMuPDF
                doc = fitz.open(path)
                text = "\n".join([page.get_text() for page in doc])
            except ImportError:
                logger.warning(f"PyMuPDF not installed for {file_path}")
        elif ext in [".docx", ".doc"]:
            try:
                from docx import Document
                doc = Document(path)
                text = "\n".join([p.text for p in doc.paragraphs])
            except ImportError:
                logger.warning(f"python-docx not installed for {file_path}")
        elif ext in [".md"]:
            with open(path, "r", encoding="utf-8", errors="ignore") as f:
                text = f.read()
    except Exception as e:
        logger.error(f"Failed to extract text from {file_path}: {e}")

    return text[:10000]  # Limit to 10k chars