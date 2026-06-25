"""
PDF 解析器 (V1-KNOWLEDGE-001)

使用 PyMuPDF 提取 PDF 文本内容。
"""

from pathlib import Path
from .base import BaseParser, ParseResult


class PDFParser(BaseParser):
    """PDF 解析器"""

    def can_parse(self, file_path: str) -> bool:
        return Path(file_path).suffix.lower() == '.pdf'

    def parse(self, file_path: str) -> ParseResult:
        """
        解析 PDF 文件

        提取文本内容、标题、作者等信息。
        """
        try:
            import fitz  # PyMuPDF

            doc = fitz.open(file_path)

            # 提取所有文本
            content_parts = []
            for page in doc:
                text = page.get_text()
                if text.strip():
                    content_parts.append(text)

            content = "\n".join(content_parts)

            # 尝试提取元数据
            metadata = doc.metadata
            title = metadata.get("title", "")
            author = metadata.get("author", "")

            # 获取第一页的创建日期作为备选
            created_date = metadata.get("creationDate", "")

            doc.close()

            return ParseResult(
                content=content,
                title=title if title else Path(file_path).stem,
                author=author,
                created_date=created_date,
                word_count=len(content),
                language=self._detect_language(content)
            )

        except ImportError:
            # PyMuPDF 未安装，返回占位结果
            return ParseResult(
                content=f"[PDF content - PyMuPDF not installed]",
                title=Path(file_path).stem,
                word_count=0
            )
        except Exception as e:
            return ParseResult(
                content=f"[Error parsing PDF: {str(e)}]",
                title=Path(file_path).stem,
                word_count=0
            )

    def _detect_language(self, text: str) -> str:
        """简单语言检测"""
        # 统计中文字符比例
        chinese_chars = sum(1 for c in text if '一' <= c <= '鿿')
        total_chars = len(text.replace("\n", "").replace(" ", ""))

        if total_chars == 0:
            return "unknown"

        chinese_ratio = chinese_chars / total_chars
        if chinese_ratio > 0.3:
            return "chinese"
        return "english"