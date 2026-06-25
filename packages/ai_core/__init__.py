"""
GuliData AI Core - lazy exports to avoid importing heavy optional dependencies
at module import time.
"""

__all__ = ["EmbeddingService", "VectorStore"]


def __getattr__(name: str):
    if name == "EmbeddingService":
        from .embeddings import EmbeddingService

        return EmbeddingService
    if name == "VectorStore":
        from .vector_store import VectorStore

        return VectorStore
    raise AttributeError(name)
