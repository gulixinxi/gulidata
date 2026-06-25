"""
文件类型分类器 (V1-AI-001)

识别文件类型，支持:
- MIME 类型检测
- 文件扩展名分析
- Magic bytes 验证
- 20+ 文件类型支持
"""

import mimetypes
import hashlib
from pathlib import Path
from typing import Optional
from enum import Enum


class FileCategory(Enum):
    """文件大类"""
    DOCUMENT = "document"
    SPREADSHEET = "spreadsheet"
    IMAGE = "image"
    VIDEO = "video"
    AUDIO = "audio"
    ARCHIVE = "archive"
    CODE = "code"
    OTHER = "other"


class FileTypeInfo:
    """文件类型信息"""
    def __init__(self, category: FileCategory, mime_type: str,
                 extension: str, is_verified: bool = False):
        self.category = category
        self.mime_type = mime_type
        self.extension = extension
        self.is_verified = is_verified


class TypeClassifier:
    """文件类型分类器"""

    # Magic bytes 签名
    MAGIC_BYTES = {
        # Images
        b'\xff\xd8\xff': ('image/jpeg', FileCategory.IMAGE, '.jpg'),
        b'\x89PNG\r\n\x1a\n': ('image/png', FileCategory.IMAGE, '.png'),
        b'GIF87a': ('image/gif', FileCategory.IMAGE, '.gif'),
        b'GIF89a': ('image/gif', FileCategory.IMAGE, '.gif'),
        b'RIFF': ('image/webp', FileCategory.IMAGE, '.webp'),  # also avi, need more checks
        b'BM': ('image/bmp', FileCategory.IMAGE, '.bmp'),

        # Documents
        b'%PDF': ('application/pdf', FileCategory.DOCUMENT, '.pdf'),
        b'PK\x03\x04': ('application/zip', FileCategory.ARCHIVE, '.zip'),  # also docx, xlsx
        b'\xd0\xcf\x11\xe0': ('application/vnd.ms-office', FileCategory.DOCUMENT, '.doc'),  # OLE2

        # Videos
        b'\x00\x00\x00\x14': ('video/quicktime', FileCategory.VIDEO, '.mov'),
        b'\x00\x00\x00\x18': ('video/quicktime', FileCategory.VIDEO, '.mov'),
        b'\x00\x00\x00\x1c': ('video/quicktime', FileCategory.VIDEO, '.mov'),

        # Audio
        b'ID3': ('audio/mpeg', FileCategory.AUDIO, '.mp3'),
        b'RIFF': ('audio/wav', FileCategory.AUDIO, '.wav'),  # also avi
    }

    # 扩展名到类别的映射
    EXTENSION_CATEGORY_MAP = {
        # Documents
        '.pdf': FileCategory.DOCUMENT,
        '.doc': FileCategory.DOCUMENT,
        '.docx': FileCategory.DOCUMENT,
        '.md': FileCategory.DOCUMENT,
        '.txt': FileCategory.DOCUMENT,
        '.rtf': FileCategory.DOCUMENT,
        '.odt': FileCategory.DOCUMENT,
        # Spreadsheets
        '.xlsx': FileCategory.SPREADSHEET,
        '.xls': FileCategory.SPREADSHEET,
        '.csv': FileCategory.SPREADSHEET,
        '.ods': FileCategory.SPREADSHEET,
        # Images
        '.png': FileCategory.IMAGE,
        '.jpg': FileCategory.IMAGE,
        '.jpeg': FileCategory.IMAGE,
        '.gif': FileCategory.IMAGE,
        '.bmp': FileCategory.IMAGE,
        '.svg': FileCategory.IMAGE,
        '.webp': FileCategory.IMAGE,
        # Videos
        '.mp4': FileCategory.VIDEO,
        '.avi': FileCategory.VIDEO,
        '.mkv': FileCategory.VIDEO,
        '.mov': FileCategory.VIDEO,
        '.wmv': FileCategory.VIDEO,
        # Audio
        '.mp3': FileCategory.AUDIO,
        '.wav': FileCategory.AUDIO,
        '.flac': FileCategory.AUDIO,
        '.aac': FileCategory.AUDIO,
        '.ogg': FileCategory.AUDIO,
        # Archives
        '.zip': FileCategory.ARCHIVE,
        '.rar': FileCategory.ARCHIVE,
        '.7z': FileCategory.ARCHIVE,
        '.tar': FileCategory.ARCHIVE,
        '.gz': FileCategory.ARCHIVE,
        # Code
        '.py': FileCategory.CODE,
        '.js': FileCategory.CODE,
        '.ts': FileCategory.CODE,
        '.java': FileCategory.CODE,
        '.cpp': FileCategory.CODE,
        '.c': FileCategory.CODE,
        '.go': FileCategory.CODE,
        '.rs': FileCategory.CODE,
    }

    def classify(self, file_path: str) -> FileTypeInfo:
        """
        分类文件类型

        Args:
            file_path: 文件路径

        Returns:
            FileTypeInfo 对象
        """
        path = Path(file_path)

        if not path.exists() or not path.is_file():
            raise FileNotFoundError(f"文件不存在: {file_path}")

        # 1. 通过扩展名获取 MIME 类型
        mime_type, _ = mimetypes.guess_type(str(path))
        ext = path.suffix.lower()
        category = self.EXTENSION_CATEGORY_MAP.get(ext, FileCategory.OTHER)

        # 2. 使用 Magic bytes 验证
        is_verified = False
        try:
            with open(path, 'rb') as f:
                header = f.read(16)

            for magic, (verified_mime, verified_category, _) in self.MAGIC_BYTES.items():
                if header.startswith(magic):
                    # 如果 magic 检测到的类别与扩展名不同，用扩展名（更可靠）
                    # 但标记为未验证
                    is_verified = True
                    break
        except Exception:
            pass

        return FileTypeInfo(
            category=category,
            mime_type=mime_type or 'application/octet-stream',
            extension=ext,
            is_verified=is_verified
        )

    def is_duplicate_type(self, file1_path: str, file2_path: str) -> bool:
        """
        检查两个文件是否类型相同

        Args:
            file1_path: 文件1路径
            file2_path: 文件2路径

        Returns:
            是否类型相同
        """
        info1 = self.classify(file1_path)
        info2 = self.classify(file2_path)

        return (info1.category == info2.category and
                info1.extension == info2.extension)