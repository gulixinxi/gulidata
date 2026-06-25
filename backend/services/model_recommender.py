"""
AI 模型推荐引擎 - 基于硬件资源Profile自动推荐本地+云模型
根据GPU显存、CPU、内存、网络等条件智能选择最优模型组合
"""
from typing import Dict, Any, List, Optional
from dataclasses import dataclass, field
from enum import Enum


class ModelSource(Enum):
    LOCAL = "local"
    CLOUD = "cloud"
    HYBRID = "hybrid"


class PrivacyMode(Enum):
    LOCAL_FIRST = "local_first"
    CLOUD_FIRST = "cloud_first"
    STRICTLY_LOCAL = "strictly_local"


class DeviceLevel(Enum):
    INSUFFICIENT_DISK = "insufficient_disk"
    CPU_ONLY = "cpu_only"
    LOW_GPU = "low_gpu"
    MID_GPU = "mid_gpu"
    HIGH_GPU = "high_gpu"


class RecommendationMode(Enum):
    LOCAL_FIRST = "local_first"
    CLOUD_FIRST = "cloud_first"
    LOCAL_ONLY = "local_only"


@dataclass
class ModelInfo:
    name: str
    display_name: str
    source: ModelSource
    size_gb: float
    min_vram_gb: float
    disk_required_gb: float
    recommended_for: List[str]
    tags: List[str]
    context_length: int
    description: str


@dataclass
class CloudModelInfo:
    name: str
    display_name: str
    provider: str
    price_level: str
    speed: str
    quality: str
    scene: str
    recommended_for: List[str]


@dataclass
class CustomCategory:
    name: str
    description: str
    keywords: List[str]
    file_suffix: List[str]
    path_contains: List[str]
    icon: str
    color: str
    enabled: bool = True


# 本地模型预设
LOCAL_MODELS: Dict[str, ModelInfo] = {
    "qwen2.5:0.5b": ModelInfo(
        name="qwen2.5:0.5b",
        display_name="Qwen2.5 0.5B",
        source=ModelSource.LOCAL,
        size_gb=0.8,
        min_vram_gb=0,
        disk_required_gb=2,
        recommended_for=["cpu_only", "low_gpu"],
        tags=["轻量", "CPU可用", "分类", "文件命名"],
        context_length=8192,
        description="通义千问超轻量版，CPU可运行"
    ),
    "qwen2.5:1.5b": ModelInfo(
        name="qwen2.5:1.5b",
        display_name="Qwen2.5 1.5B",
        source=ModelSource.LOCAL,
        size_gb=1.5,
        min_vram_gb=0,
        disk_required_gb=3,
        recommended_for=["cpu_only", "low_gpu"],
        tags=["轻量", "CPU可用", "摘要", "分类"],
        context_length=4096,
        description="通义千问极轻量版，纯CPU推理"
    ),
    "qwen2.5:3b": ModelInfo(
        name="qwen2.5:3b",
        display_name="Qwen2.5 3B",
        source=ModelSource.LOCAL,
        size_gb=2.3,
        min_vram_gb=4,
        disk_required_gb=5,
        recommended_for=["low_gpu", "mid_gpu"],
        tags=["中文友好", "分类", "摘要", "标签"],
        context_length=8192,
        description="通义千问轻量版，中文优化好"
    ),
    "qwen2.5:7b": ModelInfo(
        name="qwen2.5:7b",
        display_name="Qwen2.5 7B",
        source=ModelSource.LOCAL,
        size_gb=4.7,
        min_vram_gb=6,
        disk_required_gb=8,
        recommended_for=["mid_gpu", "high_gpu"],
        tags=["中文强", "长文本", "摘要", "分类"],
        context_length=8192,
        description="通义千问主流版本，平衡之选"
    ),
    "gemma3:4b": ModelInfo(
        name="gemma3:4b",
        display_name="Gemma 3 4B",
        source=ModelSource.LOCAL,
        size_gb=2.6,
        min_vram_gb=6,
        disk_required_gb=6,
        recommended_for=["mid_gpu", "high_gpu"],
        tags=["多语言", "轻量", "摘要", "分类"],
        context_length=8192,
        description="谷歌轻量开源模型，多语言能力强"
    ),
    "llama3.1:8b": ModelInfo(
        name="llama3.1:8b",
        display_name="LLaMA 3.1 8B",
        source=ModelSource.LOCAL,
        size_gb=4.8,
        min_vram_gb=10,
        disk_required_gb=10,
        recommended_for=["high_gpu"],
        tags=["通用", "推理", "英文强", "问答"],
        context_length=128000,
        description="Meta开源旗舰模型，通用能力强"
    ),
    "qwen3:8b": ModelInfo(
        name="qwen3:8b",
        display_name="Qwen3 8B",
        source=ModelSource.LOCAL,
        size_gb=5.2,
        min_vram_gb=10,
        disk_required_gb=10,
        recommended_for=["high_gpu"],
        tags=["中文强", "推理", "摘要", "问答"],
        context_length=128000,
        description="通义千问新一代旗舰，中文能力强"
    ),
}


# 云端模型预设
CLOUD_MODELS: Dict[str, CloudModelInfo] = {
    "gpt-4.1-mini": CloudModelInfo(
        name="gpt-4.1-mini",
        display_name="GPT-4.1 Mini",
        provider="OpenAI",
        price_level="低",
        speed="快",
        quality="较好",
        scene="普通文件整理、批量摘要、轻量问答",
        recommended_for=["所有行业"]
    ),
    "gpt-4.1": CloudModelInfo(
        name="gpt-4.1",
        display_name="GPT-4.1",
        provider="OpenAI",
        price_level="中高",
        speed="中等",
        quality="优秀",
        scene="合同分析、复杂资料整理、企业知识库",
        recommended_for=["律师/法务", "老板/创业者", "财务/会计"]
    ),
    "claude-3.5-sonnet": CloudModelInfo(
        name="claude-3.5-sonnet",
        display_name="Claude 3.5 Sonnet",
        provider="Anthropic",
        price_level="中高",
        speed="中等",
        quality="优秀",
        scene="长文档、报告、法律合同、研究资料",
        recommended_for=["律师/法务", "研究员", "财务/会计"]
    ),
    "deepseek-chat": CloudModelInfo(
        name="deepseek-chat",
        display_name="DeepSeek Chat",
        provider="DeepSeek",
        price_level="低",
        speed="快",
        quality="较好",
        scene="中文资料整理、批量分类、标签生成",
        recommended_for=["所有行业", "中文优先", "成本优先"]
    ),
    "qwen-plus": CloudModelInfo(
        name="qwen-plus",
        display_name="Qwen Plus",
        provider="阿里云",
        price_level="低",
        speed="快",
        quality="较好",
        scene="国内客户、中文办公资料、企业采购",
        recommended_for=["所有行业", "中文优先"]
    ),
}


# 行业模板
INDUSTRY_TEMPLATES: Dict[str, List[str]] = {
    "财务/会计": [
        "发票资料", "报销单据", "银行流水", "合同付款", "工资社保",
        "税务资料", "审计资料", "客户账套", "年度归档", "待处理票据"
    ],
    "律师/法务": [
        "案件资料", "合同文件", "证据材料", "客户信息", "法院文书",
        "沟通记录", "法律检索", "费用票据", "归档案件", "待处理资料"
    ],
    "自媒体/短视频": [
        "选题资料", "脚本文案", "拍摄素材", "视频素材", "图片素材",
        "音频素材", "封面设计", "发布记录", "数据复盘", "灵感收藏"
    ],
    "设计师": [
        "客户需求", "设计参考", "源文件", "图片素材", "字体素材",
        "交付文件", "修改版本", "报价合同", "项目归档", "待整理素材"
    ],
    "学生/研究生": [
        "课程资料", "论文资料", "实验数据", "参考文献", "课堂笔记",
        "考试资料", "项目作业", "证书材料", "学习计划", "待整理资料"
    ],
    "销售/客服": [
        "客户资料", "沟通记录", "报价方案", "合同订单", "产品资料",
        "竞品资料", "售后问题", "回访记录", "成交客户", "待跟进客户"
    ],
}


# 自定义分类模板
CUSTOM_CATEGORIES: Dict[str, CustomCategory] = {
    "发票收据": CustomCategory(
        name="发票收据",
        description="各类发票、收据、付款凭证",
        keywords=["发票", "收据", "票据", "凭证", "报销"],
        file_suffix=[".pdf", ".jpg", ".png", ".jpeg", ".ofd"],
        path_contains=["发票", "收据", "票据", "报销"],
        icon="receipt",
        color="blue"
    ),
    "合同协议": CustomCategory(
        name="合同协议",
        description="各类合同、协议、意向书",
        keywords=["合同", "协议", "合约", "意向书", "框架协议"],
        file_suffix=[".pdf", ".doc", ".docx"],
        path_contains=["合同", "协议"],
        icon="file-text",
        color="red"
    ),
    "个人证件": CustomCategory(
        name="个人证件",
        description="身份证、护照、驾照等证件",
        keywords=["身份证", "护照", "驾照", "证件", "证书"],
        file_suffix=[".jpg", ".png", ".pdf"],
        path_contains=["证件", "证书", "身份证", "护照"],
        icon="id-card",
        color="green"
    ),
}



class ModelRecommender:
    """基于硬件资源的AI模型推荐引擎"""

    def __init__(self, resource_profile: Dict[str, Any]):
        self.gpu = resource_profile.get("gpu", {})
        self.cpu = resource_profile.get("cpu", {})
        self.memory = resource_profile.get("memory", {})
        self.disk = resource_profile.get("disk", {})
        self.network = resource_profile.get("network", {})

    @staticmethod
    def _number(value: Any, default: float = 0) -> float:
        return value if isinstance(value, (int, float)) else default

    def get_gpu_memory_gb(self) -> float:
        """获取GPU显存大小(GB)"""
        return self._number(self.gpu.get("memoryGB"))

    def has_gpu(self) -> bool:
        """是否有可用GPU"""
        return self.gpu.get("present", False)

    def get_gpu_type(self) -> str:
        """获取GPU类型"""
        return self.gpu.get("type", "Unknown")

    def get_system_memory_gb(self) -> float:
        """获取系统内存大小(GB)"""
        return self._number(self.memory.get("totalGB"))

    def get_disk_free_gb(self) -> float:
        """获取磁盘可用空间(GB)"""
        return self._number(self.disk.get("freeGB"))

    def is_network_connected(self) -> bool:
        """网络是否连接"""
        return self.network.get("connected", False)

    def get_bandwidth_mbps(self) -> float:
        """获取估计带宽(Mbps)"""
        return self._number(self.network.get("downMbps"))

    def get_ping_ms(self) -> float:
        """获取网络延迟(ms)"""
        return self._number(self.network.get("pingMs"), 999)

    def is_network_good(self) -> bool:
        """判断网络质量是否良好"""
        ping_ms = self.get_ping_ms()
        down_mbps = self.get_bandwidth_mbps()
        return ping_ms <= 120 and down_mbps >= 5

    def get_device_level(self) -> DeviceLevel:
        """获取设备级别"""
        disk_free = self.get_disk_free_gb()
        gpu_memory = self.get_gpu_memory_gb()

        if disk_free < 10:
            return DeviceLevel.INSUFFICIENT_DISK
        elif gpu_memory <= 0:
            return DeviceLevel.CPU_ONLY
        elif gpu_memory < 6:
            return DeviceLevel.LOW_GPU
        elif gpu_memory < 10:
            return DeviceLevel.MID_GPU
        else:
            return DeviceLevel.HIGH_GPU

    def determine_recommendation_mode(self, privacy_mode: PrivacyMode = PrivacyMode.LOCAL_FIRST) -> RecommendationMode:
        """确定推荐模式"""
        disk_free = self.get_disk_free_gb()
        gpu_memory = self.get_gpu_memory_gb()
        network_good = self.is_network_good()

        # 严格本地模式
        if privacy_mode == PrivacyMode.STRICTLY_LOCAL:
            return RecommendationMode.LOCAL_ONLY

        # 硬盘不足且网络良好 -> cloud_first
        if disk_free < 10 and network_good:
            return RecommendationMode.CLOUD_FIRST

        # 显存 >= 10 且硬盘充足 -> local_first
        if gpu_memory >= 10 and disk_free >= 10:
            return RecommendationMode.LOCAL_FIRST

        # 显存 < 6 且网络良好 -> cloud_first
        if gpu_memory < 6 and network_good:
            return RecommendationMode.CLOUD_FIRST

        # 网络差或未知 -> local_first
        if not network_good:
            return RecommendationMode.LOCAL_FIRST

        # 默认
        return RecommendationMode.LOCAL_FIRST

    def recommend_local_models(self, device_level: DeviceLevel) -> List[str]:
        """推荐本地模型列表"""
        if device_level == DeviceLevel.INSUFFICIENT_DISK:
            return []

        models = []
        for model_name, model_info in LOCAL_MODELS.items():
            if device_level.value in model_info.recommended_for:
                if self.get_disk_free_gb() >= model_info.disk_required_gb:
                    models.append(model_name)

        # 如果没有匹配的回退到最小模型
        if not models:
            models = ["qwen2.5:1.5b", "qwen2.5:0.5b"]

        return models

    def recommend_cloud_models(self, recommendation_mode: RecommendationMode) -> List[str]:
        """推荐云端模型列表"""
        if recommendation_mode == RecommendationMode.LOCAL_ONLY:
            return []

        if not self.is_network_connected():
            return []

        return list(CLOUD_MODELS.keys())

    def generate_reason(
        self,
        device_level: DeviceLevel,
        recommendation_mode: RecommendationMode,
        local_models: List[str],
        cloud_models: List[str]
    ) -> str:
        """生成推荐理由"""
        reasons = []

        device_level_names = {
            DeviceLevel.INSUFFICIENT_DISK: "磁盘空间不足",
            DeviceLevel.CPU_ONLY: "CPU-only设备",
            DeviceLevel.LOW_GPU: "轻度GPU",
            DeviceLevel.MID_GPU: "中等GPU",
            DeviceLevel.HIGH_GPU: "高性能GPU"
        }

        reasons.append(f"设备级别: {device_level_names.get(device_level, '未知')}")
        reasons.append(f"可用显存: {self.get_gpu_memory_gb()}GB")
        reasons.append(f"磁盘空间: {self.get_disk_free_gb()}GB")

        if self.is_network_good():
            reasons.append(f"网络质量: 良好 (延迟{self.get_ping_ms()}ms, 带宽{self.get_bandwidth_mbps()}Mbps)")
        else:
            reasons.append("网络质量: 差或未知")

        mode_names = {
            RecommendationMode.LOCAL_FIRST: "本地优先",
            RecommendationMode.CLOUD_FIRST: "云端优先",
            RecommendationMode.LOCAL_ONLY: "仅本地"
        }
        reasons.append(f"推荐模式: {mode_names.get(recommendation_mode, '未知')}")

        if local_models:
            reasons.append(f"本地模型: {len(local_models)}个可选")
        if cloud_models:
            reasons.append(f"云端模型: {len(cloud_models)}个可选")

        return " | ".join(reasons)

    def recommend(
        self,
        industry: Optional[str] = None,
        privacy_mode: PrivacyMode = PrivacyMode.LOCAL_FIRST,
        task_type: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        综合推荐模型

        Args:
            industry: 行业类型
            privacy_mode: 隐私模式
            task_type: 任务类型

        Returns:
            Dict: 推荐结果
        """
        device_level = self.get_device_level()
        recommendation_mode = self.determine_recommendation_mode(privacy_mode)
        local_models = self.recommend_local_models(device_level)
        cloud_models = self.recommend_cloud_models(recommendation_mode)

        reason = self.generate_reason(device_level, recommendation_mode, local_models, cloud_models)

        # 构建输出
        result = {
            "deviceLevel": device_level.value,
            "recommendedMode": recommendation_mode.value,
            "localModels": local_models,
            "cloudModels": cloud_models,
            "reason": reason
        }

        return result


def get_model_recommendation(
    resource_profile: Any,
    industry: Optional[str] = None,
    privacy_mode: str = "local_first"
) -> Dict[str, Any]:
    """便捷函数：获取模型推荐"""
    privacy_mode_enum = PrivacyMode(privacy_mode) if privacy_mode in [m.value for m in PrivacyMode] else PrivacyMode.LOCAL_FIRST
    profile_data = resource_profile.to_dict() if hasattr(resource_profile, "to_dict") else resource_profile
    recommender = ModelRecommender(profile_data)
    result = recommender.recommend(industry=industry, privacy_mode=privacy_mode_enum)

    # 添加额外信息
    result["industry"] = industry
    result["industryCategories"] = INDUSTRY_TEMPLATES.get(industry, []) if industry else []
    result["customCategories"] = {
        k: {
            "name": v.name,
            "description": v.description,
            "keywords": v.keywords,
            "fileSuffix": v.file_suffix,
            "pathContains": v.path_contains,
            "icon": v.icon,
            "color": v.color,
            "enabled": v.enabled
        }
        for k, v in CUSTOM_CATEGORIES.items()
    }

    return result


def get_industry_template(industry: str) -> List[str]:
    """获取行业模板"""
    return INDUSTRY_TEMPLATES.get(industry, [])


def get_all_industries() -> List[str]:
    """获取所有行业列表"""
    return list(INDUSTRY_TEMPLATES.keys())


def get_custom_categories() -> Dict[str, Dict[str, Any]]:
    """获取自定义分类模板"""
    return {
        k: {
            "name": v.name,
            "description": v.description,
            "keywords": v.keywords,
            "fileSuffix": v.file_suffix,
            "pathContains": v.path_contains,
            "icon": v.icon,
            "color": v.color,
            "enabled": v.enabled
        }
        for k, v in CUSTOM_CATEGORIES.items()
    }
