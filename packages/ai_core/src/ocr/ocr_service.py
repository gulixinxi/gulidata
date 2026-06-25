"""
OCR 处理服务 (V1-KNOWLEDGE-002)

使用 PaddleOCR 对图片和扫描 PDF 进行文本识别。
"""

import logging
from pathlib import Path
from dataclasses import dataclass
from typing import Optional, List


logger = logging.getLogger(__name__)


@dataclass
class OCRResult:
    """OCR 识别结果"""
    text: str                    # 识别的文本
    confidence: float            # 置信度 (0-1)
    language: str               # 检测到的语言
    bounding_boxes: List[dict]  # 文本框位置信息


class OCRService:
    """OCR 服务"""

    def __init__(self, use_gpu: bool = False, language: str = "ch"):
        """
        初始化 OCR 服务

        Args:
            use_gpu: 是否使用 GPU
            language: 识别语言，"ch"=中文，"en"=英文，"ch+en"=中英混合
        """
        self.use_gpu = use_gpu
        self.language = language
        self._engine = None

    def _get_engine(self):
        """获取/初始化 OCR 引擎"""
        if self._engine is None:
            try:
                from paddleocr import PaddleOCR

                self._engine = PaddleOCR(
                    use_angle_cls=True,
                    lang=self.language,
                    use_gpu=self.use_gpu,
                    show_log=False
                )
                logger.info(f"OCR 引擎初始化成功，语言: {self.language}")
            except ImportError:
                logger.warning("PaddleOCR 未安装，OCR 功能不可用")
                return None

        return self._engine

    def recognize_image(self, image_path: str) -> OCRResult:
        """
        识别图片中的文字

        Args:
            image_path: 图片路径

        Returns:
            OCRResult 对象
        """
        engine = self._get_engine()

        if engine is None:
            return OCRResult(
                text="[OCR not available - PaddleOCR not installed]",
                confidence=0.0,
                language="unknown",
                bounding_boxes=[]
            )

        try:
            result = engine.ocr(image_path, cls=True)

            # 解析结果
            text_parts = []
            boxes = []
            total_confidence = 0.0
            count = 0

            if result and result[0]:
                for line in result[0]:
                    if line:
                        text = line[1][0]
                        confidence = line[1][1]
                        position = line[0]

                        text_parts.append(text)
                        total_confidence += confidence
                        count += 1

                        boxes.append({
                            "text": text,
                            "confidence": confidence,
                            "position": position
                        })

            full_text = "\n".join(text_parts)
            avg_confidence = total_confidence / count if count > 0 else 0.0

            return OCRResult(
                text=full_text,
                confidence=avg_confidence,
                language=self._detect_text_language(full_text),
                bounding_boxes=boxes
            )

        except Exception as e:
            logger.error(f"OCR 识别失败: {image_path}, {e}")
            return OCRResult(
                text=f"[OCR error: {str(e)}]",
                confidence=0.0,
                language="unknown",
                bounding_boxes=[]
            )

    def recognize_pdf(self, pdf_path: str, start_page: int = 0,
                      end_page: Optional[int] = None) -> List[OCRResult]:
        """
        识别扫描 PDF 的文字

        Args:
            pdf_path: PDF 路径
            start_page: 起始页 (0-indexed)
            end_page: 结束页 (None = 全部)

        Returns:
            每页的 OCRResult 列表
        """
        results = []

        try:
            import fitz  # PyMuPDF

            doc = fitz.open(pdf_path)
            total_pages = len(doc)

            end_page = end_page or total_pages

            for page_num in range(start_page, min(end_page, total_pages)):
                page = doc[page_num]

                # 将页面渲染为图片
                mat = fitz.Matrix(2, 2)  # 2x 放大，提高 OCR 准确率
                pix = page.get_pixmap(matrix=mat)

                # 保存为临时图片
                import tempfile
                import os

                with tempfile.NamedTemporaryFile(suffix='.png', delete=False) as tmp:
                    tmp_path = tmp.name
                    pix.save(tmp_path)

                try:
                    # OCR 识别
                    ocr_result = self.recognize_image(tmp_path)
                    ocr_result.page = page_num + 1  # 1-indexed
                    results.append(ocr_result)
                finally:
                    # 清理临时文件
                    try:
                        os.unlink(tmp_path)
                    except:
                        pass

            doc.close()

        except ImportError:
            logger.error("PyMuPDF 未安装，无法处理 PDF")
        except Exception as e:
            logger.error(f"PDF OCR 处理失败: {pdf_path}, {e}")

        return results

    def _detect_text_language(self, text: str) -> str:
        """
        检测文本语言

        Returns:
            "chinese", "english", "mixed"
        """
        if not text:
            return "unknown"

        chinese_chars = sum(1 for c in text if '一' <= c <= '鿿')
        total_chars = len(text.replace("\n", "").replace(" ", ""))

        if total_chars == 0:
            return "unknown"

        chinese_ratio = chinese_chars / total_chars

        if chinese_ratio > 0.5:
            return "chinese"
        elif chinese_ratio > 0.1:
            return "mixed"
        else:
            return "english"


# 全局单例
_ocr_service: Optional[OCRService] = None


def get_ocr_service(use_gpu: bool = False, language: str = "ch") -> OCRService:
    """获取 OCR 服务单例"""
    global _ocr_service
    if _ocr_service is None:
        _ocr_service = OCRService(use_gpu=use_gpu, language=language)
    return _ocr_service