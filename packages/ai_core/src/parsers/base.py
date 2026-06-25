"""
文件解析器基类 (V1-KNOWLEDGE-001)
"""

from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Optional


@dataclass
class ParseResult:
    """解析结果"""
    content: str           # 提取的文本内容
    title: Optional[str] = None   # 标题
    author: Optional[str] = None   # 作者
    created_date: Optional[str] = None  # 创建日期
    word_count: int = 0      # 字数
    language: str = "unknown"  # 语言


class BaseParser(ABC):
    """解析器基类"""

    @abstractmethod
    def parse(self, file_path: str) -> ParseResult:
        """
        解析文件

        Args:
            file_path: 文件路径

        Returns:
            ParseResult 对象
        """
        pass

    @abstractmethod
    def can_parse(self, file_path: str) -> bool:
        """
        检查是否能够解析此文件

        Args:
            file_path: 文件路径

        Returns:
            是否可以解析
        """
        pass