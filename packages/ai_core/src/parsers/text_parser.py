"""
纯文本解析器 (V1-KNOWLEDGE-001)
"""

from pathlib import Path
from .base import BaseParser, ParseResult


class TextParser(BaseParser):
    """纯文本解析器"""

    SUPPORTED_EXTENSIONS = {'.txt', '.log', '.csv', '.json', '.xml', '.yaml', '.yml'}

    def can_parse(self, file_path: str) -> bool:
        return Path(file_path).suffix.lower() in self.SUPPORTED_EXTENSIONS

    def parse(self, file_path: str) -> ParseResult:
        """
        解析纯文本文件
        """
        try:
            # 尝试多种编码
            content = None
            for encoding in ['utf-8', 'gbk', 'gb2312', 'latin-1']:
                try:
                    with open(file_path, 'r', encoding=encoding) as f:
                        content = f.read()
                    break
                except UnicodeDecodeError:
                    continue

            if content is None:
                content = "[Unable to decode text file]"

            return ParseResult(
                content=content,
                title=Path(file_path).stem,
                word_count=len(content),
                language=self._detect_language(content)
            )

        except Exception as e:
            return ParseResult(
                content=f"[Error reading text file: {str(e)}]",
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