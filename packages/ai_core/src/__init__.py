"""AI Core module - AI capabilities for file organization and knowledge management."""

from .analyzers import ContentAnalyzer, ContentAnalysisResult
from .classifiers import TypeClassifier, FileTypeInfo, FileCategory
from .detectors import DuplicateDetector, DuplicateGroup
from .embeddings import Embedder, VectorStore, get_embedder, get_vector_store
from .ocr import OCRService, OCRResult, get_ocr_service
from .parsers import (
    BaseParser,
    ParseResult,
    PDFParser,
    DOCXParser,
    MarkdownParser,
    TextParser,
    UniversalParser,
)

__all__ = [
    # Analyzers
    "ContentAnalyzer",
    "ContentAnalysisResult",
    # Classifiers
    "TypeClassifier",
    "FileTypeInfo",
    "FileCategory",
    # Detectors
    "DuplicateDetector",
    "DuplicateGroup",
    # Embeddings
    "Embedder",
    "get_embedder",
    "VectorStore",
    "get_vector_store",
    # OCR
    "OCRService",
    "OCRResult",
    "get_ocr_service",
    # Parsers
    "BaseParser",
    "ParseResult",
    "PDFParser",
    "DOCXParser",
    "MarkdownParser",
    "TextParser",
    "UniversalParser",
]