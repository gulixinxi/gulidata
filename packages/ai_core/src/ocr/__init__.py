"""
OCR 处理服务 (V1-KNOWLEDGE-002)

支持 PaddleOCR 文字识别。
"""

from .ocr_service import OCRService, OCRResult, get_ocr_service

__all__ = ['OCRService', 'OCRResult', 'get_ocr_service']