"""
AI 内容分析器 (V1-AI-002)

使用 AI 模型分析文件内容，提取:
- 主题
- 标签 (3-5个)
- 项目归属
- 摘要

支持多种 AI 模型:
- OpenAI (gpt-4, gpt-4o, gpt-3.5-turbo)
- DeepSeek (deepseek-chat, deepseek-coder)
- MiniMax (abab6-chat, abab5.5-chat)
"""

import os
import json
from typing import Optional, Literal
from openai import OpenAI


class ContentAnalysisResult:
    """内容分析结果"""
    def __init__(self, topic: str, tags: list[str],
                 project_suggestion: Optional[str] = None,
                 summary: Optional[str] = None,
                 confidence: float = 0.0):
        self.topic = topic
        self.tags = tags
        self.project_suggestion = project_suggestion
        self.summary = summary
        self.confidence = confidence


class ContentAnalyzer:
    """AI 内容分析器"""

    def __init__(self, api_key: Optional[str] = None, model: Optional[str] = None):
        self.model = model or os.getenv("AI_MODEL", "gpt-4o")
        self._configure_client(api_key)

    def _configure_client(self, api_key: Optional[str] = None):
        """根据模型类型配置客户端"""
        if api_key is None:
            api_key = os.getenv("OPENAI_API_KEY") or os.getenv("DEEPSEEK_API_KEY") or os.getenv("MINIMAX_API_KEY")

        # 根据模型类型选择 API 基础 URL 和模型
        if self.model.startswith("deepseek"):
            self.base_url = "https://api.deepseek.com"
            self.real_model = self.model
        elif self.model.startswith("abab"):
            self.base_url = "https://api.minimax.chat/v"
            self.real_model = self.model
        else:
            # OpenAI 默认
            self.base_url = None
            self.real_model = self.model

        self.client = OpenAI(api_key=api_key, base_url=self.base_url)

    def analyze(self, file_content: str, file_name: str = "",
                file_type: str = "") -> ContentAnalysisResult:
        """
        分析文件内容

        Args:
            file_content: 文件文本内容
            file_name: 文件名
            file_type: 文件类型 (扩展名)

        Returns:
            ContentAnalysisResult 对象
        """
        # 构建 prompt
        prompt = self._build_analysis_prompt(file_content, file_name, file_type)

        try:
            response = self.client.chat.completions.create(
                model=self.real_model,
                messages=[
                    {"role": "system", "content": "你是一个专业的文件分析助手。请分析文件内容并提取关键信息。"},
                    {"role": "user", "content": prompt}
                ],
                temperature=0.3,
                max_tokens=500
            )

            result_text = response.choices[0].message.content

            # 解析 JSON 结果
            return self._parse_result(result_text)

        except Exception as e:
            # 如果 API 调用失败，返回默认值
            return ContentAnalysisResult(
                topic="未知",
                tags=[],
                confidence=0.0
            )

    def _build_analysis_prompt(self, content: str, file_name: str,
                               file_type: str) -> str:
        """构建分析 prompt"""
        # 截断过长的内容
        max_chars = 3000
        truncated_content = content[:max_chars] if len(content) > max_chars else content

        return f"""分析以下文件，提取关键信息:

文件名: {file_name}
文件类型: {file_type}

文件内容:
{truncated_content}

请以 JSON 格式返回分析结果:
{{
    "topic": "文件主题/标题",
    "tags": ["标签1", "标签2", "标签3"],
    "project_suggestion": "建议的项目归属(可选)",
    "summary": "简短摘要(可选)",
    "confidence": 0.0-1.0 置信度
}}

只返回 JSON，不要有其他内容。"""

    def _parse_result(self, result_text: str) -> ContentAnalysisResult:
        """解析 AI 返回结果"""
        try:
            # 尝试提取 JSON
            json_str = result_text.strip()
            if json_str.startswith("```"):
                json_str = json_str.split("```")[1]
                if json_str.startswith("json"):
                    json_str = json_str[4:]

            data = json.loads(json_str.strip())

            return ContentAnalysisResult(
                topic=data.get("topic", "未知"),
                tags=data.get("tags", []),
                project_suggestion=data.get("project_suggestion"),
                summary=data.get("summary"),
                confidence=data.get("confidence", 0.5)
            )
        except json.JSONDecodeError:
            return ContentAnalysisResult(
                topic="解析失败",
                tags=[],
                confidence=0.0
            )

    def suggest_tags(self, content: str, max_tags: int = 5) -> list[str]:
        """
        快速建议标签

        Args:
            content: 文件内容
            max_tags: 最大标签数

        Returns:
            标签列表
        """
        result = self.analyze(content)
        return result.tags[:max_tags]