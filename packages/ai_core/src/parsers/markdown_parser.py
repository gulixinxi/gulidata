"""
Markdown 解析器 (V1-KNOWLEDGE-001)

解析 Markdown 文件，提取文本内容。
"""

from pathlib import Path
from .base import BaseParser, ParseResult


class MarkdownParser(BaseParser):
    """Markdown 解析器"""

    def can_parse(self, file_path: str) -> bool:
        suffix = Path(file_path).suffix.lower()
        return suffix in ['.md', '.markdown']

    def parse(self, file_path: str) -> ParseResult:
        """
        解析 Markdown 文件
        """
        try:
            with open(file_path, 'r', encoding='utf-8') as f:
                content = f.read()

            # 提取标题（第一个 # 开头的行）
            title = None
            for line in content.split('\n')[:10]:
                if line.startswith('# '):
                    title = line[2:].strip()
                    break

            if not title:
                title = Path(file_path).stem

            # 移除 Markdown 语法（简单处理）
            plain_text = self._strip_markdown(content)

            return ParseResult(
                content=plain_text,
                title=title,
                word_count=len(plain_text),
                language=self._detect_language(plain_text)
            )

        except Exception as e:
            return ParseResult(
                content=f"[Error parsing Markdown: {str(e)}]",
                title=Path(file_path).stem,
                word_count=0
            )

    def _strip_markdown(self, text: str) -> str:
        """简单移除 Markdown 语法"""
        import re

        # 移除代码块
        text = re.sub(r'```[\s\S]*?```', '', text)
        # 移除行内代码
        text = re.sub(r'`[^`]+`', '', text)
        # 移除图片
        text = re.sub(r'!\[.*?\]\(.*?\)', '', text)
        # 移除链接，保留文本
        text = re.sub(r'\[([^\]]+)\]\([^\)]+\)', r'\1', text)
        # 移除标题标记
        text = re.sub(r'^#+\s+', '', text, flags=re.MULTILINE)
        # 移除加粗和斜体
        text = re.sub(r'\*\*([^\*]+)\*\*', r'\1', text)
        text = re.sub(r'\*([^\*]+)\*', r'\1', text)
        # 移除多余空行
        text = re.sub(r'\n{3,}', '\n\n', text)

        return text.strip()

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