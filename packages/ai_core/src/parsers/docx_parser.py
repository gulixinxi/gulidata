"""
Word (DOCX) 解析器 (V1-KNOWLEDGE-001)

使用 python-docx 提取 Word 文档内容。
"""

from pathlib import Path
from .base import BaseParser, ParseResult


class DOCXParser(BaseParser):
    """Word 文档解析器"""

    def can_parse(self, file_path: str) -> bool:
        suffix = Path(file_path).suffix.lower()
        return suffix in ['.docx', '.doc']

    def parse(self, file_path: str) -> ParseResult:
        """
        解析 Word 文档
        """
        try:
            from docx import Document

            doc = Document(file_path)

            # 提取所有段落
            content_parts = []
            for para in doc.paragraphs:
                if para.text.strip():
                    content_parts.append(para.text)

            content = "\n".join(content_parts)

            # 提取核心 properties
            core_props = doc.core_properties

            return ParseResult(
                content=content,
                title=core_props.title or Path(file_path).stem,
                author=core_props.author,
                created_date=str(core_props.created) if core_props.created else None,
                word_count=len(content),
                language=self._detect_language(content)
            )

        except ImportError:
            return ParseResult(
                content=f"[DOCX content - python-docx not installed]",
                title=Path(file_path).stem,
                word_count=0
            )
        except Exception as e:
            return ParseResult(
                content=f"[Error parsing DOCX: {str(e)}]",
                title=Path(file_path).stem,
                word_count=0
            )

    def _detect_language(self, text: str) -> str:
        """简单语言检测"""
        chinese_chars = sum(1 for c in text if '一' <= c <= '鿿')
        total_chars = len(text.replace("\n", "").replace(" ", ""))

        if total_chars == 0:
            return "unknown"

        chinese_ratio = chinese_chars / total_chars
        if chinese_ratio > 0.3:
            return "chinese"
        return "english"