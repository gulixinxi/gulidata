"""
向量存储服务 (V1-KNOWLEDGE-003)

使用 Chroma 向量数据库存储和检索 embeddings。
"""

import logging
from typing import Optional, List, Dict, Any
from dataclasses import dataclass


logger = logging.getLogger(__name__)


@dataclass
class SearchResult:
    """搜索结果"""
    file_id: str
    content: str
    distance: float
    metadata: Dict[str, Any]


class VectorStore:
    """Chroma 向量存储"""

    def __init__(self, persist_directory: str = "./chroma_db",
                 collection_name: str = "gulidata_files"):
        """
        初始化向量存储

        Args:
            persist_directory: Chroma 数据库持久化目录
            collection_name: Collection 名称
        """
        self.persist_directory = persist_directory
        self.collection_name = collection_name
        self._client = None
        self._collection = None

    def _get_client(self):
        """获取 Chroma 客户端"""
        if self._client is None:
            try:
                import chromadb
                from chromadb.config import Settings

                self._client = chromadb.Client(Settings(
                    persist_directory=self.persist_directory,
                    anonymized_telemetry=False
                ))
                logger.info(f"Chroma 客户端初始化成功，目录: {self.persist_directory}")
            except ImportError:
                logger.error("Chroma 未安装")
                return None

        return self._client

    def _get_collection(self):
        """获取或创建 Collection"""
        if self._collection is None:
            client = self._get_client()
            if client is None:
                return None

            try:
                self._collection = client.get_collection(
                    name=self.collection_name
                )
            except Exception:
                # Collection 不存在，创建新的
                try:
                    self._collection = client.create_collection(
                        name=self.collection_name,
                        metadata={"description": "GuliData 文件知识库"}
                    )
                except Exception as e:
                    logger.error(f"创建 Collection 失败: {e}")
                    return None

        return self._collection

    def add(self, file_id: str, content: str,
            embedding: List[float], metadata: Dict[str, Any]) -> bool:
        """
        添加文件 embedding 到向量库

        Args:
            file_id: 文件 ID
            content: 文本内容
            embedding: embedding 向量
            metadata: 元数据 (tags, project_id, etc.)

        Returns:
            是否成功
        """
        collection = self._get_collection()
        if collection is None:
            return False

        try:
            collection.add(
                ids=[file_id],
                embeddings=[embedding],
                documents=[content],
                metadatas=[{
                    "file_id": file_id,
                    "content_preview": content[:500],  # 保留预览
                    **metadata
                }]
            )
            logger.info(f"添加向量成功: {file_id}")
            return True

        except Exception as e:
            logger.error(f"添加向量失败: {file_id}, {e}")
            return False

    def search(self, query_embedding: List[float],
               n_results: int = 5,
               filter_metadata: Optional[Dict[str, Any]] = None) -> List[SearchResult]:
        """
        搜索相似文件

        Args:
            query_embedding: 查询向量
            n_results: 返回数量
            filter_metadata: 元数据过滤条件

        Returns:
            SearchResult 列表
        """
        collection = self._get_collection()
        if collection is None:
            return []

        try:
            where_clause = None
            if filter_metadata:
                where_clause = filter_metadata

            results = collection.query(
                query_embeddings=[query_embedding],
                n_results=n_results,
                where=where_clause
            )

            search_results = []
            if results and results['ids']:
                for i, file_id in enumerate(results['ids'][0]):
                    search_results.append(SearchResult(
                        file_id=file_id,
                        content=results['documents'][0][i],
                        distance=results['distances'][0][i] if 'distances' in results else 0.0,
                        metadata=results['metadatas'][0][i] if 'metadatas' in results else {}
                    ))

            return search_results

        except Exception as e:
            logger.error(f"向量搜索失败: {e}")
            return []

    def delete(self, file_id: str) -> bool:
        """
        删除文件的向量

        Args:
            file_id: 文件 ID

        Returns:
            是否成功
        """
        collection = self._get_collection()
        if collection is None:
            return False

        try:
            collection.delete(ids=[file_id])
            logger.info(f"删除向量成功: {file_id}")
            return True
        except Exception as e:
            logger.error(f"删除向量失败: {file_id}, {e}")
            return False

    def count(self) -> int:
        """获取向量数量"""
        collection = self._get_collection()
        if collection is None:
            return 0

        try:
            return collection.count()
        except:
            return 0


# 全局单例
_vector_store: Optional[VectorStore] = None


def get_vector_store(persist_directory: str = "./chroma_db") -> VectorStore:
    """获取 VectorStore 单例"""
    global _vector_store
    if _vector_store is None:
        _vector_store = VectorStore(persist_directory=persist_directory)
    return _vector_store