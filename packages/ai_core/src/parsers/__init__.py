"""
文件解析器 (V1-KNOWLEDGE-001)

支持 PDF, DOCX, Markdown, 纯文本 等格式。
"""

from .base import BaseParser, ParseResult
from .pdf_parser import PDFParser
from .docx_parser import DOCXParser
from .markdown_parser import MarkdownParser
from .text_parser import TextParser


class UniversalParser:
    """通用解析器 - 自动选择合适的解析器"""

    def __init__(self):
        self.parsers = [
            PDFParser(),
            DOCXParser(),
            MarkdownParser(),
            TextParser(),
        ]

    def parse(self, file_path: str) -> ParseResult:
        """
        使用合适的解析器解析文件
        """
        for parser in self.parsers:
            if parser.can_parse(file_path):
                return parser.parse(file_path)

        # 无可用解析器
        return ParseResult(
            content="[Unsupported file type]",
            title=file_path.split('/')[-1].split('\\')[-1],
            word_count=0
        )

    def can_parse(self, file_path: str) -> bool:
        """检查是否有解析器支持此文件"""
        return any(p.can_parse(file_path) for p in self.parsers)


__all__ = [
    'BaseParser', 'ParseResult',
    'PDFParser', 'DOCXParser', 'MarkdownParser', 'TextParser',
    'UniversalParser'
]