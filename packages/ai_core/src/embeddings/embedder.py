"""
文本 Embedding 生成器 (V1-KNOWLEDGE-003)

使用 OpenAI text-embedding-ada-002、DeepSeek 或 MiniMax 模型生成向量。
"""

import os
import logging
from typing import Optional, List


logger = logging.getLogger(__name__)


class Embedder:
    """文本 Embedding 生成器"""

    # 支持的 Embedding 模型及配置
    EMBEDDING_CONFIGS = {
        # OpenAI
        "text-embedding-ada-002": {"base_url": None, "dimension": 1536},
        "text-embedding-3-small": {"base_url": None, "dimension": 1536},
        "text-embedding-3-large": {"base_url": None, "dimension": 3072},
        # DeepSeek
        "text-embedding-3": {"base_url": "https://api.deepseek.com", "dimension": 1536},
        # MiniMax
        "embaas-base-embedding": {"base_url": "https://api.minimax.chat/v", "dimension": 1536},
    }

    def __init__(self, model: str = "text-embedding-ada-002",
                 api_key: Optional[str] = None):
        """
        初始化 Embedder

        Args:
            model: Embedding 模型名称
            api_key: API Key (将从环境变量自动获取对应提供商的Key)
        """
        self.model = model
        self.config = self.EMBEDDING_CONFIGS.get(model, {"base_url": None, "dimension": 1536})
        self.dimension = self.config["dimension"]
        self.base_url = self.config.get("base_url")

        # 自动选择 API Key
        if api_key:
            self.api_key = api_key
        elif self.base_url and "deepseek" in self.base_url:
            self.api_key = os.getenv("DEEPSEEK_API_KEY") or os.getenv("OPENAI_API_KEY")
        elif self.base_url and "minimax" in self.base_url:
            self.api_key = os.getenv("MINIMAX_API_KEY") or os.getenv("OPENAI_API_KEY")
        else:
            self.api_key = os.getenv("OPENAI_API_KEY")

        self._client = None

    def _get_client(self):
        """获取 OpenAI 客户端"""
        if self._client is None:
            try:
                from openai import OpenAI
                self._client = OpenAI(api_key=self.api_key, base_url=self.base_url)
            except ImportError:
                logger.error("OpenAI SDK 未安装")
                return None
        return self._client

    def embed(self, text: str) -> List[float]:
        """
        生成单条文本的 embedding 向量

        Args:
            text: 要向量化的文本

        Returns:
            embedding 向量列表
        """
        # 文本预处理：截断超长文本
        max_tokens = 8000  # ADA 模型限制
        if len(text) > max_tokens * 4:  # 粗略估算
            text = text[:max_tokens * 4]

        client = self._get_client()
        if client is None:
            # 返回零向量作为占位
            return [0.0] * self.dimension

        try:
            response = client.embeddings.create(
                model=self.model,
                input=text
            )

            return response.data[0].embedding

        except Exception as e:
            logger.error(f"Embedding 生成失败: {e}")
            return [0.0] * self.dimension

    def embed_batch(self, texts: List[str],
                   batch_size: int = 100) -> List[List[float]]:
        """
        批量生成 embedding

        Args:
            texts: 文本列表
            batch_size: 每批数量

        Returns:
            embedding 向量列表
        """
        results = []

        for i in range(0, len(texts), batch_size):
            batch = texts[i:i + batch_size]

            # 预处理
            batch = [text[:32000] for text in batch]  # 截断

            client = self._get_client()
            if client is None:
                results.extend([[0.0] * self.dimension for _ in batch])
                continue

            try:
                response = client.embeddings.create(
                    model=self.model,
                    input=batch
                )

                for item in response.data:
                    results.append(item.embedding)

            except Exception as e:
                logger.error(f"批量 Embedding 生成失败: {e}")
                results.extend([[0.0] * self.dimension for _ in batch])

        return results


# 全局单例
_embedder: Optional[Embedder] = None


def get_embedder(model: str = "text-embedding-ada-002") -> Embedder:
    """获取 Embedder 单例"""
    global _embedder
    if _embedder is None:
        _embedder = Embedder(model=model)
    return _embedder