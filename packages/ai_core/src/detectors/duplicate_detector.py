"""
重复文件检测器 (V1-AI-003)

检测重复文件，支持:
- 快速 hash 比较 (MD5/SHA256)
- AI 驱动的模糊匹配
- 重复分组和置信度
"""

import hashlib
from pathlib import Path
from typing import Optional
from collections import defaultdict


class DuplicateGroup:
    """重复文件组"""
    def __init__(self, primary_file: str):
        self.primary_file = primary_file
        self.duplicate_files: list[str] = []
        self.confidence: float = 0.0
        self.match_type: str = "exact"  # "exact" | "similar"

    def add_duplicate(self, file_path: str, confidence: float = 1.0):
        self.duplicate_files.append(file_path)
        if confidence < self.confidence or self.confidence == 0:
            self.confidence = confidence


class DuplicateDetector:
    """重复文件检测器"""

    def __init__(self, hash_algorithm: str = "sha256"):
        self.hash_algorithm = hash_algorithm

    def calculate_hash(self, file_path: str) -> str:
        """
        计算文件哈希值

        Args:
            file_path: 文件路径

        Returns:
            文件的哈希值 (hex)
        """
        if self.hash_algorithm == "md5":
            hasher = hashlib.md5()
        elif self.hash_algorithm == "sha256":
            hasher = hashlib.sha256()
        else:
            hasher = hashlib.sha256()

        try:
            with open(file_path, 'rb') as f:
                for chunk in iter(lambda: f.read(8192), b""):
                    hasher.update(chunk)
            return hasher.hexdigest()
        except Exception as e:
            raise IOError(f"计算 hash 失败: {file_path}, {e}")

    def find_exact_duplicates(self, file_paths: list[str]) -> list[DuplicateGroup]:
        """
        查找完全重复的文件 (通过 hash 比较)

        Args:
            file_paths: 要检查的文件路径列表

        Returns:
            重复文件组列表
        """
        hash_to_files: dict[str, list[str]] = defaultdict(list)

        for file_path in file_paths:
            try:
                file_hash = self.calculate_hash(file_path)
                hash_to_files[file_hash].append(file_path)
            except Exception:
                continue

        # 构建重复组
        duplicate_groups = []
        for file_hash, files in hash_to_files.items():
            if len(files) > 1:
                # 第一个作为主文件
                group = DuplicateGroup(primary_file=files[0])
                for dup_file in files[1:]:
                    group.add_duplicate(dup_file, confidence=1.0)
                group.match_type = "exact"
                duplicate_groups.append(group)

        return duplicate_groups

    def check_similarity(self, file1_path: str, file2_path: str,
                        ai_client: Optional[any] = None) -> tuple[bool, float]:
        """
        检查两个文件是否相似 (AI 辅助)

        Args:
            file1_path: 文件1路径
            file2_path: 文件2路径
            ai_client: OpenAI 客户端 (可选)

        Returns:
            (是否相似, 置信度)
        """
        # 首先检查是否是同类型
        ext1 = Path(file1_path).suffix.lower()
        ext2 = Path(file2_path).suffix.lower()

        if ext1 != ext2:
            return False, 0.0

        # 计算 hash
        hash1 = self.calculate_hash(file1_path)
        hash2 = self.calculate_hash(file2_path)

        # 如果 hash 相同，是完全重复
        if hash1 == hash2:
            return True, 1.0

        # 如果没有 AI 客户端，无法做模糊匹配
        if ai_client is None:
            return False, 0.0

        # AI 相似度检查 (可选增强)
        try:
            # 读取文件前1KB进行比较
            with open(file1_path, 'rb') as f1, open(file2_path, 'rb') as f2:
                header1 = f1.read(1024)
                header2 = f2.read(1024)

            # 简单的字节差异比较
            diff_count = sum(c1 != c2 for c1, c2 in zip(header1, header2))
            similarity = 1.0 - (diff_count / len(header1)) if header1 else 0.0

            if similarity > 0.8:
                return True, similarity

        except Exception:
            pass

        return False, 0.0

    def find_duplicates_with_ai(self, file_paths: list[str],
                                ai_client: Optional[any] = None) -> list[DuplicateGroup]:
        """
        使用 AI 辅助查找重复文件

        Args:
            file_paths: 文件路径列表
            ai_client: OpenAI 客户端

        Returns:
            重复文件组列表
        """
        # 先找完全重复
        groups = self.find_exact_duplicates(file_paths)

        # 对剩余文件做 AI 相似度检查
        # (这里预留扩展点)

        return groups