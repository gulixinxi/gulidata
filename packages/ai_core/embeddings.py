"""
Text embedding service for vector search.
Uses sentence-transformers for local embeddings (no API key needed).
"""
import logging
import os
from typing import List, Optional

logger = logging.getLogger(__name__)

_MODEL = None
_MODEL_LOAD_FAILED = False


def _hash_embedding(text: str) -> List[float]:
    import hashlib
    vec = [float(c) / 255.0 for c in hashlib.md5(text.encode()).digest()[:128]]
    while len(vec) < 128:
        vec.append(0.0)
    return vec[:128]


def _load_model():
    global _MODEL, _MODEL_LOAD_FAILED
    if _MODEL is not None:
        return _MODEL
    if _MODEL_LOAD_FAILED:
        return None

    try:
        from sentence_transformers import SentenceTransformer
        _MODEL = SentenceTransformer("all-MiniLM-L6-v2", local_files_only=True)
        return _MODEL
    except Exception as exc:
        _MODEL_LOAD_FAILED = True
        logger.warning("sentence-transformers model unavailable, using hash embeddings: %s", exc)
        return None


if os.getenv("GULIDATA_ENABLE_SENTENCE_TRANSFORMERS") != "1":
    logger.info("sentence-transformers disabled by default, using hash embeddings")

    def get_embedding(text: str) -> List[float]:
        return _hash_embedding(text)

    def get_embeddings(texts: List[str]) -> List[List[float]]:
        return [get_embedding(t) for t in texts]

else:
    try:
        import sentence_transformers  # noqa: F401

        def get_embedding(text: str) -> List[float]:
            model = _load_model()
            if model is None:
                return _hash_embedding(text)
            embedding = model.encode(text, normalize_embeddings=True)
            return embedding.tolist()

        def get_embeddings(texts: List[str]) -> List[List[float]]:
            model = _load_model()
            if model is None:
                return [_hash_embedding(t) for t in texts]
            embeddings = model.encode(texts, normalize_embeddings=True)
            return embeddings.tolist()

    except ImportError:
        logger.warning("sentence-transformers not installed, using dummy embeddings")

        def get_embedding(text: str) -> List[float]:
            return _hash_embedding(text)

        def get_embeddings(texts: List[str]) -> List[List[float]]:
            return [get_embedding(t) for t in texts]


class EmbeddingService:
    """Service for generating text embeddings."""

    def __init__(self, model_name: str = "all-MiniLM-L6-v2"):
        self.model_name = model_name
        self._model = None

    def embed(self, text: str) -> List[float]:
        return get_embedding(text)

    def embed_batch(self, texts: List[str]) -> List[List[float]]:
        return get_embeddings(texts)
