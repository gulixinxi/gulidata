"""
File embedding pipeline: extract text → generate embedding → upsert to vector store.
"""
import logging
import os
import sys
import importlib
from pathlib import Path
from typing import Dict, Any, Optional

# Add backend to path so we can import models
backend_path = Path(__file__).resolve().parents[2] / "backend"
sys.path.insert(0, str(backend_path))

from packages.ai_core.file_processor import extract_text
from packages.ai_core.embeddings import get_embedding

logger = logging.getLogger(__name__)

_vector_store = None


def _load_vector_store_class():
    vector_store_module = importlib.import_module("packages.ai_core.vector_store")
    return vector_store_module.VectorStore


def get_store():
    if os.getenv("GULIDATA_DISABLE_VECTOR_SEARCH") == "1":
        raise RuntimeError("Vector search disabled")
    global _vector_store
    if _vector_store is None:
        vector_store_class = _load_vector_store_class()
        _vector_store = vector_store_class(persist_dir="./data/chroma")
    return _vector_store

def embed_file(file_id: str, file_path: str, metadata: Dict[str, Any]) -> bool:
    """
    Extract text from file, generate embedding, upsert to vector store.

    Args:
        file_id: Unique identifier for the file
        file_path: Path to the file on disk
        metadata: Dict with file_name, file_type, project_id, client_id, etc.

    Returns:
        True if successful, False otherwise
    """
    try:
        # Extract text content
        text = extract_text(file_path)
        if not text or len(text.strip()) < 10:
            logger.info(f"Skipping embedding for {file_id}: insufficient text content")
            return False

        # Generate embedding
        embedding = get_embedding(text)

        # Upsert to vector store
        store = get_store()
        store.upsert(
            file_id=file_id,
            text=text,
            embedding=embedding,
            metadata=metadata
        )

        logger.info(f"Embedded file {file_id}: {len(text)} chars, embedding dim={len(embedding)}")
        return True

    except Exception as e:
        logger.error(f"Failed to embed file {file_id}: {e}")
        return False

def search_similar(file_id: str, query: str, top_k: int = 5):
    """Search for similar files using vector similarity."""
    try:
        embedding = get_embedding(query)
        store = get_store()
        results = store.query(embedding, top_k=top_k)
        return results
    except Exception as e:
        logger.error(f"Vector search failed: {e}")
        return []
