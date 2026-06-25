"""
ChromaDB vector store for similarity search.
"""
import logging
import os
from typing import List, Optional, Dict, Any
from pathlib import Path

logger = logging.getLogger(__name__)

try:
    import chromadb
    from chromadb.config import Settings
    _CHROMA_AVAILABLE = True
except Exception as exc:
    _CHROMA_AVAILABLE = False
    chromadb = None
    Settings = None
    logger.warning("chromadb unavailable, vector search will be disabled: %s", exc)


class VectorStore:
    def __init__(self, persist_dir: str = "./data/chroma"):
        self.persist_dir = persist_dir
        self._client = None
        self._collection = None
        if _CHROMA_AVAILABLE:
            os.makedirs(persist_dir, exist_ok=True)
            self._client = chromadb.Client(Settings(
                persist_directory=persist_dir,
                anonymized_telemetry=False
            ))
            self._collection = self._client.get_or_create_collection("gulidata_files")

    def upsert(self, file_id: str, text: str, embedding: List[float], metadata: Dict[str, Any]):
        if not _CHROMA_AVAILABLE or self._collection is None:
            return
        self._collection.upsert(
            ids=[file_id],
            embeddings=[embedding],
            documents=[text],
            metadatas=[metadata]
        )

    def query(self, query_embedding: List[float], top_k: int = 10, filter_metadata: Optional[Dict] = None) -> List[Dict]:
        if not _CHROMA_AVAILABLE or self._collection is None:
            return []
        results = self._collection.query(
            query_embeddings=[query_embedding],
            n_results=top_k,
            where=filter_metadata
        )
        return results

    def delete(self, file_id: str):
        if not _CHROMA_AVAILABLE or self._collection is None:
            return
        self._collection.delete(ids=[file_id])
