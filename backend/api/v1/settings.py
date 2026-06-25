"""
Structured settings API with backward-compatible preference payloads.
"""

import json
import os
import re
import tempfile
import time
import zipfile
from io import BytesIO
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Literal, Optional

from fastapi import APIRouter
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from services.model_recommender import get_model_recommendation
from services.resource_detector import get_resource_profile
from services.model_setup import (
    get_model_runtime_status,
    get_local_runtime_status,
    verify_model_setup,
    start_local_model_download,
    get_local_model_download_task,
    retry_local_model_download,
    start_ollama_installer_download,
    retry_ollama_installer_download,
    get_ollama_installer_download_task,
)

router = APIRouter()

DATA_DIR = Path(os.getenv("GULIDATA_DATA_DIR", Path(__file__).resolve().parents[2] / "data"))
SETTINGS_FILE = Path(os.getenv("GULIDATA_SETTINGS_FILE", DATA_DIR / "settings.json"))
DEFAULT_WORKSPACE_ID = "default"
DEFAULT_USER_ID = "local"
SCHEMA_VERSION = 2

ThemeMode = Literal["light", "dark", "system"]
LayoutDensity = Literal["comfortable", "compact"]
ViewMode = Literal["grid", "list"]
SearchMode = Literal["global", "semantic"]
VectorDb = Literal["chroma", "pgvector"]
EmbeddingProvider = Literal["local", "openai", "deepseek"]
AiCapability = Literal["text", "vision", "video", "embedding"]


class SearchPreferences(BaseModel):
    default_mode: SearchMode = "global"
    show_history: bool = True
    recent_queries: List[str] = Field(default_factory=list)


class OCRPreferences(BaseModel):
    auto_extract_after_archive: bool = False
    language: str = "zh-CN"
    batch_size: int = 10


class DuplicatePreferences(BaseModel):
    threshold: float = 0.92
    auto_group: bool = True


class ExtractionPreferences(BaseModel):
    include_summary: bool = True
    include_tags: bool = True
    include_entities: bool = True
    include_relations: bool = True


class EmbeddingPreferences(BaseModel):
    provider: EmbeddingProvider = "local"
    model: str = "hash-fallback"
    enabled: bool = False


class AiProviderConfig(BaseModel):
    id: str
    name: str
    display_name: Optional[str] = None
    provider: str = "openai"
    base_url: str = ""
    model: str = ""
    api_key: Optional[str] = None
    enabled: bool = True
    capabilities: List[AiCapability] = Field(default_factory=lambda: ["text"])
    weight: int = 1


class AiRoutingConfig(BaseModel):
    text_model_id: str = ""
    vision_model_id: str = ""
    video_model_id: str = ""
    embedding_model_id: str = ""
    rotation_enabled: bool = False


class UserPreferences(BaseModel):
    theme: ThemeMode = "light"
    language: str = "zh-CN"
    sidebar_collapsed: bool = False
    layout_density: LayoutDensity = "comfortable"
    default_view_mode: ViewMode = "grid"
    search: SearchPreferences = Field(default_factory=SearchPreferences)
    ocr: OCRPreferences = Field(default_factory=OCRPreferences)
    duplicates: DuplicatePreferences = Field(default_factory=DuplicatePreferences)


class WorkspaceSettings(BaseModel):
    workspace_id: str = DEFAULT_WORKSPACE_ID
    auto_scan: bool = True
    scan_paths: List[str] = Field(default_factory=list)
    excluded_paths: List[str] = Field(default_factory=list)
    file_type_filters: List[str] = Field(default_factory=list)
    workspace_name: str = "默认空间"
    home_page: str = "/assets"


class SystemConfig(BaseModel):
    ai_confidence_threshold: float = 0.7
    auto_archive: bool = False
    ai_api_key: Optional[str] = None
    ai_model: str = "gpt-4o"
    ai_temperature: float = 0.7
    ai_providers: List[AiProviderConfig] = Field(default_factory=list)
    ai_routing: AiRoutingConfig = Field(default_factory=AiRoutingConfig)
    vector_db: VectorDb = "chroma"
    chroma_host: str = "localhost"
    chroma_port: str = "8000"
    extraction: ExtractionPreferences = Field(default_factory=ExtractionPreferences)
    embedding: EmbeddingPreferences = Field(default_factory=EmbeddingPreferences)


class ModelSetupStepState(BaseModel):
    status: Literal["idle", "active", "done", "error"] = "idle"
    message: Optional[str] = None
    updated_at: Optional[str] = None


class ModelSetupWorkspace(BaseModel):
    strategy: Literal["local", "cloud", "hybrid"] = "local"
    current_step: Literal["detect", "runtime", "download", "verify", "apply", "trial"] = "detect"
    steps: Dict[str, ModelSetupStepState] = Field(
        default_factory=lambda: {
            "detect": ModelSetupStepState(status="active"),
            "runtime": ModelSetupStepState(),
            "download": ModelSetupStepState(),
            "verify": ModelSetupStepState(),
            "apply": ModelSetupStepState(),
            "trial": ModelSetupStepState(),
        }
    )
    last_verification: Optional[Dict[str, Any]] = None
    active_download: Optional[Dict[str, Any]] = None
    candidate_provider_id: Optional[str] = None
    candidate_model: Optional[str] = None
    candidate_source: Optional[Literal["local", "cloud"]] = None
    preferred_local_model: Optional[str] = None
    preferred_cloud_model: Optional[str] = None


class SettingsEnvelope(BaseModel):
    schema_version: int = SCHEMA_VERSION
    current_workspace_id: str = DEFAULT_WORKSPACE_ID
    current_user_id: str = DEFAULT_USER_ID
    user_preferences: UserPreferences = Field(default_factory=UserPreferences)
    workspace_settings: WorkspaceSettings = Field(default_factory=WorkspaceSettings)
    system_config: SystemConfig = Field(default_factory=SystemConfig)
    model_setup: ModelSetupWorkspace = Field(default_factory=ModelSetupWorkspace)
    onboarding_state: Optional[Dict[str, Any]] = None


class UpdatePreferencesRequest(BaseModel):
    theme: Optional[ThemeMode] = None
    language: Optional[str] = None
    auto_scan: Optional[bool] = None
    scan_paths: Optional[List[str]] = None
    excluded_paths: Optional[List[str]] = None
    file_type_filters: Optional[List[str]] = None
    ai_confidence_threshold: Optional[float] = None
    auto_archive: Optional[bool] = None
    ai_api_key: Optional[str] = None
    ai_model: Optional[str] = None
    ai_temperature: Optional[float] = None
    vector_db: Optional[VectorDb] = None
    chroma_host: Optional[str] = None
    chroma_port: Optional[str] = None
    sidebar_collapsed: Optional[bool] = None
    layout_density: Optional[LayoutDensity] = None
    default_view_mode: Optional[ViewMode] = None
    search_preferences: Optional[SearchPreferences] = None
    ocr_preferences: Optional[OCRPreferences] = None
    duplicate_preferences: Optional[DuplicatePreferences] = None
    extraction_preferences: Optional[ExtractionPreferences] = None
    embedding_preferences: Optional[EmbeddingPreferences] = None
    ai_providers: Optional[List[AiProviderConfig]] = None
    ai_routing: Optional[AiRoutingConfig] = None
    workspace_id: Optional[str] = None
    workspace_name: Optional[str] = None
    home_page: Optional[str] = None
    user_preferences: Optional[UserPreferences] = None
    workspace_settings: Optional[WorkspaceSettings] = None
    system_config: Optional[SystemConfig] = None
    onboarding_state: Optional[Dict[str, Any]] = None


class UpdateModelSetupRequest(BaseModel):
    strategy: Optional[Literal["local", "cloud", "hybrid"]] = None
    current_step: Optional[Literal["detect", "runtime", "download", "verify", "apply", "trial"]] = None
    steps: Optional[Dict[str, ModelSetupStepState]] = None
    last_verification: Optional[Dict[str, Any]] = None
    active_download: Optional[Dict[str, Any]] = None
    candidate_provider_id: Optional[str] = None
    candidate_model: Optional[str] = None
    candidate_source: Optional[Literal["local", "cloud"]] = None
    preferred_local_model: Optional[str] = None
    preferred_cloud_model: Optional[str] = None


class VerifyModelRequest(BaseModel):
    source: Literal["local", "cloud"]
    provider_id: Optional[str] = None
    provider: str = "local"
    model: str
    base_url: Optional[str] = None
    api_key: Optional[str] = None


class DownloadLocalModelRequest(BaseModel):
    model: str


class DownloadOllamaInstallerRequest(BaseModel):
    download_url: Optional[str] = None


def _model_dump(model: BaseModel) -> Dict[str, Any]:
    return model.model_dump()


def _read_raw_settings() -> Dict[str, Any]:
    if SETTINGS_FILE.exists():
        try:
            return json.loads(SETTINGS_FILE.read_text(encoding="utf-8", errors="replace"))
        except (json.JSONDecodeError, OSError):
            return {}
    return {}


def _coerce_user_preferences(raw: Dict[str, Any]) -> UserPreferences:
    return UserPreferences(
        theme=raw.get("theme", "light"),
        language=raw.get("language", "zh-CN"),
        sidebar_collapsed=raw.get("sidebar_collapsed", False),
        layout_density=raw.get("layout_density", "comfortable"),
        default_view_mode=raw.get("default_view_mode", "grid"),
        search=raw.get("search", {}),
        ocr=raw.get("ocr", {}),
        duplicates=raw.get("duplicates", {}),
    )


def _coerce_workspace_settings(raw: Dict[str, Any]) -> WorkspaceSettings:
    return WorkspaceSettings(
        workspace_id=raw.get("workspace_id", DEFAULT_WORKSPACE_ID),
        auto_scan=raw.get("auto_scan", True),
        scan_paths=raw.get("scan_paths", []),
        excluded_paths=raw.get("excluded_paths", []),
        file_type_filters=raw.get("file_type_filters", []),
        workspace_name=raw.get("workspace_name", "默认空间"),
        home_page=raw.get("home_page", "/assets"),
    )


def _coerce_model_setup(raw: Dict[str, Any]) -> ModelSetupWorkspace:
    data = raw or {}
    return ModelSetupWorkspace(
        strategy=data.get("strategy", "local"),
        current_step=data.get("current_step", "detect"),
        steps=data.get("steps", {}),
        last_verification=data.get("last_verification"),
        active_download=data.get("active_download"),
        candidate_provider_id=data.get("candidate_provider_id"),
        candidate_model=data.get("candidate_model"),
        candidate_source=data.get("candidate_source"),
        preferred_local_model=data.get("preferred_local_model"),
        preferred_cloud_model=data.get("preferred_cloud_model"),
    )


def _refresh_download_state(settings: SettingsEnvelope) -> bool:
    active_download = settings.model_setup.active_download
    if not active_download or not active_download.get("task_id"):
        return False

    task = get_local_model_download_task(active_download["task_id"])
    if task is None:
        return False

    settings.model_setup.active_download = task
    status = task.get("status")
    message = task.get("message") or task.get("detail") or "本地模型下载处理中。"
    updated_at = datetime.utcnow().isoformat()

    if status == "error":
        detected_models = get_local_runtime_status().get("detected_models", [])
        model = task.get("model", "")
        if model in detected_models or any(name.startswith(f"{model}:") for name in detected_models):
            task = {
                **task,
                "status": "done",
                "progress": 100,
                "message": "模型已存在，无需重复下载",
                "detail": "已在 Ollama 中检测到该模型，可以继续验证。",
                "current_phase": "模型已就绪",
                "eta": "0s",
                "updated_at": updated_at,
                "finished_at": task.get("finished_at") or updated_at,
            }
            settings.model_setup.active_download = task
            status = "done"
            message = task["message"]

    if status in {"queued", "running"}:
        settings.model_setup.current_step = "download"
        settings.model_setup.steps["download"] = ModelSetupStepState(
            status="active",
            message=message,
            updated_at=updated_at,
        )
        if settings.model_setup.steps.get("verify", ModelSetupStepState()).status == "active":
            settings.model_setup.steps["verify"] = ModelSetupStepState(
                status="idle",
                updated_at=updated_at,
            )
        return True

    if status == "done":
        settings.model_setup.steps["download"] = ModelSetupStepState(
            status="done",
            message=message,
            updated_at=updated_at,
        )
        if settings.model_setup.current_step in {"detect", "runtime", "download"}:
            settings.model_setup.current_step = "verify"
        verify_state = settings.model_setup.steps.get("verify", ModelSetupStepState())
        if verify_state.status == "idle" and settings.model_setup.current_step == "verify":
            settings.model_setup.steps["verify"] = ModelSetupStepState(
                status="active",
                updated_at=updated_at,
            )
        return True

    if status == "error":
        settings.model_setup.steps["download"] = ModelSetupStepState(
            status="error",
            message=message,
            updated_at=updated_at,
        )
        settings.model_setup.current_step = "download"
        return True

    return False


def _coerce_system_config(raw: Dict[str, Any]) -> SystemConfig:
    ai_model = raw.get("ai_model", "gpt-4o")
    ai_api_key = raw.get("ai_api_key")
    ai_providers = raw.get("ai_providers") or []

    return SystemConfig(
        ai_confidence_threshold=raw.get("ai_confidence_threshold", 0.7),
        auto_archive=raw.get("auto_archive", False),
        ai_api_key=ai_api_key,
        ai_model=ai_model,
        ai_temperature=raw.get("ai_temperature", 0.7),
        ai_providers=ai_providers,
        ai_routing=raw.get("ai_routing", {}),
        vector_db=raw.get("vector_db", "chroma"),
        chroma_host=raw.get("chroma_host", "localhost"),
        chroma_port=str(raw.get("chroma_port", "8000")),
        extraction=raw.get("extraction", {}),
        embedding=raw.get("embedding", {}),
    )


def _canonical_provider_model(provider: AiProviderConfig) -> str:
    model = provider.model.strip()
    if provider.provider == "local":
        match = re.match(r"^(qwen(?:2\.5|3))-(\d+(?:\.\d+)?b)$", model, re.IGNORECASE)
        if match:
            return f"{match.group(1)}:{match.group(2)}".lower()
    return model.lower()


def _normalize_ai_providers(
    providers: List[AiProviderConfig],
    preferred_ids: Optional[List[str]] = None,
) -> tuple[List[AiProviderConfig], Dict[str, str]]:
    preferred = {provider_id: index for index, provider_id in enumerate(preferred_ids or []) if provider_id}
    normalized: List[AiProviderConfig] = []
    by_key: Dict[tuple[str, str, str], AiProviderConfig] = {}
    replacements: Dict[str, str] = {}
    for provider in sorted(providers, key=lambda item: preferred.get(item.id, len(preferred))):
        if not provider.display_name:
            provider.display_name = provider.name
        elif not provider.name:
            provider.name = provider.display_name
        provider.base_url = provider.base_url.strip().rstrip("/")
        provider.model = _canonical_provider_model(provider)
        if provider.id.startswith("recommended-local-"):
            provider.name = f"本地推荐 · {provider.model}"
            provider.display_name = provider.name
        key = (provider.provider.lower(), provider.base_url.lower(), provider.model)
        existing = by_key.get(key)
        if existing is None:
            by_key[key] = provider
            normalized.append(provider)
            continue
        replacements[provider.id] = existing.id
        existing.enabled = existing.enabled or provider.enabled
        existing.capabilities = list(dict.fromkeys([*existing.capabilities, *provider.capabilities]))
        existing.weight = max(existing.weight, provider.weight)
        if not existing.api_key and provider.api_key:
            existing.api_key = provider.api_key
    return normalized, replacements


def _dedupe_settings_ai_providers(settings: SettingsEnvelope) -> None:
    routing = settings.system_config.ai_routing
    preferred_ids = [
        settings.model_setup.candidate_provider_id or "",
        routing.text_model_id,
        routing.embedding_model_id,
        routing.vision_model_id,
        routing.video_model_id,
    ]
    providers, replacements = _normalize_ai_providers(settings.system_config.ai_providers, preferred_ids)
    settings.system_config.ai_providers = providers
    for key in ("text_model_id", "vision_model_id", "video_model_id", "embedding_model_id"):
        current = getattr(routing, key)
        setattr(routing, key, replacements.get(current, current))
    if settings.model_setup.candidate_provider_id:
        settings.model_setup.candidate_provider_id = replacements.get(
            settings.model_setup.candidate_provider_id,
            settings.model_setup.candidate_provider_id,
        )
    candidate = next(
        (provider for provider in providers if provider.id == settings.model_setup.candidate_provider_id),
        None,
    )
    if candidate:
        settings.model_setup.candidate_model = candidate.model


def _remove_stale_generated_local_providers(settings: SettingsEnvelope) -> bool:
    detected = set(get_local_runtime_status().get("detected_models", []))
    routing = settings.system_config.ai_routing
    protected_ids = {
        settings.model_setup.candidate_provider_id,
        routing.text_model_id,
        routing.vision_model_id,
        routing.video_model_id,
        routing.embedding_model_id,
    }
    before_count = len(settings.system_config.ai_providers)
    settings.system_config.ai_providers = [
        provider
        for provider in settings.system_config.ai_providers
        if not (
            provider.id.startswith("recommended-local-")
            and provider.id not in protected_ids
            and provider.model not in detected
        )
    ]
    return len(settings.system_config.ai_providers) != before_count


def load_settings() -> SettingsEnvelope:
    raw = _read_raw_settings()
    if raw.get("schema_version") == SCHEMA_VERSION:
        settings = SettingsEnvelope(**raw)
        if not settings.system_config.ai_providers:
            settings.system_config = _coerce_system_config(_model_dump(settings.system_config))
        _dedupe_settings_ai_providers(settings)
        return settings

    settings = SettingsEnvelope(
        schema_version=SCHEMA_VERSION,
        current_workspace_id=raw.get("current_workspace_id", DEFAULT_WORKSPACE_ID),
        current_user_id=raw.get("current_user_id", DEFAULT_USER_ID),
        user_preferences=_coerce_user_preferences(raw.get("user_preferences", raw)),
        workspace_settings=_coerce_workspace_settings(raw.get("workspace_settings", raw)),
        system_config=_coerce_system_config(raw.get("system_config", raw)),
        model_setup=_coerce_model_setup(raw.get("model_setup", {})),
    )
    _dedupe_settings_ai_providers(settings)
    return settings


def save_settings(settings: SettingsEnvelope) -> None:
    SETTINGS_FILE.parent.mkdir(parents=True, exist_ok=True)
    payload = json.dumps(_model_dump(settings), ensure_ascii=False, indent=2)

    with tempfile.NamedTemporaryFile("w", encoding="utf-8", dir=SETTINGS_FILE.parent, delete=False) as handle:
        temp_path = Path(handle.name)
        handle.write(payload)
        handle.flush()
        os.fsync(handle.fileno())

    last_error: OSError | None = None
    for attempt in range(5):
        try:
            os.replace(temp_path, SETTINGS_FILE)
            return
        except PermissionError as error:
            last_error = error
            if attempt == 4:
                break
            time.sleep(0.05 * (attempt + 1))

    temp_path.unlink(missing_ok=True)
    if last_error:
        raise last_error


def build_preferences_payload(settings: SettingsEnvelope) -> Dict[str, Any]:
    api_key = settings.system_config.ai_api_key
    user_preferences = _model_dump(settings.user_preferences)
    workspace_settings = _model_dump(settings.workspace_settings)
    system_config = _model_dump(settings.system_config)
    system_config["ai_api_key"] = None
    system_config["has_ai_api_key"] = bool(api_key)
    masked_ai_providers = []
    for provider in settings.system_config.ai_providers:
        provider_payload = _model_dump(provider)
        provider_payload["api_key"] = None
        provider_payload["has_api_key"] = bool(provider.api_key)
        masked_ai_providers.append(provider_payload)
    system_config["ai_providers"] = masked_ai_providers

    return {
        "workspace_id": settings.workspace_settings.workspace_id,
        "workspace_name": settings.workspace_settings.workspace_name,
        "home_page": settings.workspace_settings.home_page,
        "theme": settings.user_preferences.theme,
        "language": settings.user_preferences.language,
        "sidebar_collapsed": settings.user_preferences.sidebar_collapsed,
        "layout_density": settings.user_preferences.layout_density,
        "default_view_mode": settings.user_preferences.default_view_mode,
        "auto_scan": settings.workspace_settings.auto_scan,
        "scan_paths": settings.workspace_settings.scan_paths,
        "excluded_paths": settings.workspace_settings.excluded_paths,
        "file_type_filters": settings.workspace_settings.file_type_filters,
        "ai_confidence_threshold": settings.system_config.ai_confidence_threshold,
        "auto_archive": settings.system_config.auto_archive,
        "ai_api_key": None,
        "has_ai_api_key": bool(api_key),
        "ai_model": settings.system_config.ai_model,
        "ai_temperature": settings.system_config.ai_temperature,
        "ai_providers": masked_ai_providers,
        "ai_routing": _model_dump(settings.system_config.ai_routing),
        "vector_db": settings.system_config.vector_db,
        "chroma_host": settings.system_config.chroma_host,
        "chroma_port": settings.system_config.chroma_port,
        "search_preferences": user_preferences["search"],
        "ocr_preferences": user_preferences["ocr"],
        "duplicate_preferences": user_preferences["duplicates"],
        "extraction_preferences": system_config["extraction"],
        "embedding_preferences": system_config["embedding"],
        "user_preferences": user_preferences,
        "workspace_settings": workspace_settings,
        "system_config": system_config,
        "model_setup": _model_dump(settings.model_setup),
        "onboarding_state": settings.onboarding_state,
    }


def _apply_flat_updates(settings: SettingsEnvelope, request: UpdatePreferencesRequest) -> SettingsEnvelope:
    if request.theme is not None:
        settings.user_preferences.theme = request.theme
    if request.language is not None:
        settings.user_preferences.language = request.language
    if request.sidebar_collapsed is not None:
        settings.user_preferences.sidebar_collapsed = request.sidebar_collapsed
    if request.layout_density is not None:
        settings.user_preferences.layout_density = request.layout_density
    if request.default_view_mode is not None:
        settings.user_preferences.default_view_mode = request.default_view_mode
    if request.search_preferences is not None:
        settings.user_preferences.search = request.search_preferences
    if request.ocr_preferences is not None:
        settings.user_preferences.ocr = request.ocr_preferences
    if request.duplicate_preferences is not None:
        settings.user_preferences.duplicates = request.duplicate_preferences

    if request.workspace_id is not None:
        settings.workspace_settings.workspace_id = request.workspace_id
        settings.current_workspace_id = request.workspace_id
    if request.workspace_name is not None:
        settings.workspace_settings.workspace_name = request.workspace_name
    if request.home_page is not None:
        settings.workspace_settings.home_page = request.home_page
    if request.auto_scan is not None:
        settings.workspace_settings.auto_scan = request.auto_scan
    if request.scan_paths is not None:
        settings.workspace_settings.scan_paths = request.scan_paths
    if request.excluded_paths is not None:
        settings.workspace_settings.excluded_paths = request.excluded_paths
    if request.file_type_filters is not None:
        settings.workspace_settings.file_type_filters = request.file_type_filters

    if request.ai_confidence_threshold is not None:
        settings.system_config.ai_confidence_threshold = request.ai_confidence_threshold
    if request.auto_archive is not None:
        settings.system_config.auto_archive = request.auto_archive
    if request.ai_api_key is not None:
        normalized_key = request.ai_api_key.strip()
        settings.system_config.ai_api_key = normalized_key or None
    if request.ai_model is not None:
        settings.system_config.ai_model = request.ai_model
    if request.ai_temperature is not None:
        settings.system_config.ai_temperature = request.ai_temperature
    if request.vector_db is not None:
        settings.system_config.vector_db = request.vector_db
    if request.chroma_host is not None:
        settings.system_config.chroma_host = request.chroma_host
    if request.chroma_port is not None:
        settings.system_config.chroma_port = request.chroma_port
    if request.extraction_preferences is not None:
        settings.system_config.extraction = request.extraction_preferences
    if request.embedding_preferences is not None:
        settings.system_config.embedding = request.embedding_preferences
    if request.ai_providers is not None:
        existing_keys = {
            provider.id: provider.api_key
            for provider in settings.system_config.ai_providers
            if provider.api_key
        }
        next_providers = []
        for provider in request.ai_providers:
            if not provider.display_name:
                provider.display_name = provider.name
            elif not provider.name:
                provider.name = provider.display_name
            if provider.api_key is None and provider.id in existing_keys:
                provider.api_key = existing_keys[provider.id]
            if provider.api_key is not None:
                provider.api_key = provider.api_key.strip() or None
            next_providers.append(provider)
        settings.system_config.ai_providers = next_providers
        primary = next((provider for provider in next_providers if provider.enabled), next_providers[0] if next_providers else None)
        if primary:
            settings.system_config.ai_model = primary.model
            settings.system_config.ai_api_key = primary.api_key
    if request.ai_routing is not None:
        settings.system_config.ai_routing = request.ai_routing

    return settings


@router.get("/preferences")
async def get_preferences() -> Dict[str, Any]:
    settings = load_settings()
    if _remove_stale_generated_local_providers(settings):
        save_settings(settings)
    return {
        "success": True,
        "data": build_preferences_payload(settings),
        "message": "Preferences retrieved successfully",
    }


@router.patch("/preferences")
async def update_preferences(request: UpdatePreferencesRequest) -> Dict[str, Any]:
    settings = load_settings()

    if request.user_preferences is not None:
        settings.user_preferences = request.user_preferences
    if request.workspace_settings is not None:
        settings.workspace_settings = request.workspace_settings
        settings.current_workspace_id = request.workspace_settings.workspace_id
    if request.system_config is not None:
        existing_api_key = settings.system_config.ai_api_key
        existing_provider_keys = {
            provider.id: provider.api_key
            for provider in settings.system_config.ai_providers
            if provider.api_key
        }
        existing_ai_routing = settings.system_config.ai_routing
        settings.system_config = request.system_config
        settings.system_config.ai_providers, _ = _normalize_ai_providers(settings.system_config.ai_providers)
        if settings.system_config.ai_api_key is None and existing_api_key:
            settings.system_config.ai_api_key = existing_api_key
        for provider in settings.system_config.ai_providers:
            if provider.api_key is None and provider.id in existing_provider_keys:
                provider.api_key = existing_provider_keys[provider.id]
        if not request.system_config.ai_routing.rotation_enabled and existing_ai_routing.rotation_enabled:
            settings.system_config.ai_routing = existing_ai_routing
    if request.onboarding_state is not None:
        settings.onboarding_state = request.onboarding_state

    settings = _apply_flat_updates(settings, request)
    _dedupe_settings_ai_providers(settings)
    save_settings(settings)

    return {
        "success": True,
        "data": build_preferences_payload(settings),
        "message": "Preferences updated successfully",
    }


@router.get("/model-recommendation")
async def get_recommendation(
    industry: Optional[str] = None,
    privacy_mode: str = "local_first"
) -> Dict[str, Any]:
    """获取基于硬件资源的AI模型推荐"""
    resource_profile = get_resource_profile()
    recommendation = get_model_recommendation(resource_profile, industry, privacy_mode)
    return {
        "success": True,
        "data": recommendation,
        "message": "Model recommendation generated"
    }


@router.get("/resource-profile")
async def get_resources() -> Dict[str, Any]:
    """获取当前系统资源Profile"""
    profile = get_resource_profile()
    return {
        "success": True,
        "data": profile,
        "message": "Resource profile retrieved"
    }


@router.get("/model-runtime")
async def get_model_runtime() -> Dict[str, Any]:
    settings = load_settings()
    if _refresh_download_state(settings):
        save_settings(settings)
    profile = get_model_runtime_status(
        [_model_dump(provider) for provider in settings.system_config.ai_providers]
    )
    return {
        "success": True,
        "data": profile,
        "message": "Model runtime status retrieved",
    }


@router.get("/model-setup")
async def get_model_setup() -> Dict[str, Any]:
    settings = load_settings()
    if _refresh_download_state(settings):
        save_settings(settings)
    return {
        "success": True,
        "data": _model_dump(settings.model_setup),
        "message": "Model setup state retrieved",
    }


@router.patch("/model-setup")
async def update_model_setup(request: UpdateModelSetupRequest) -> Dict[str, Any]:
    settings = load_settings()
    current = settings.model_setup

    if request.strategy is not None:
        current.strategy = request.strategy
    if request.current_step is not None:
        current.current_step = request.current_step
    if request.steps is not None:
        current.steps = request.steps
    if request.last_verification is not None:
        current.last_verification = request.last_verification
    if request.active_download is not None:
        current.active_download = request.active_download
    if request.candidate_provider_id is not None:
        current.candidate_provider_id = request.candidate_provider_id
    if request.candidate_model is not None:
        current.candidate_model = request.candidate_model
    if request.candidate_source is not None:
        current.candidate_source = request.candidate_source
    if request.preferred_local_model is not None:
        current.preferred_local_model = request.preferred_local_model
    if request.preferred_cloud_model is not None:
        current.preferred_cloud_model = request.preferred_cloud_model

    settings.model_setup = current
    save_settings(settings)

    return {
        "success": True,
        "data": _model_dump(settings.model_setup),
        "message": "Model setup state updated",
    }


@router.post("/model-verify")
async def verify_model(request: VerifyModelRequest) -> Dict[str, Any]:
    settings = load_settings()
    provider_record = None
    if request.provider_id:
        provider_record = next(
            (provider for provider in settings.system_config.ai_providers if provider.id == request.provider_id),
            None,
        )
    verification = verify_model_setup(
        source=request.source,
        provider=request.provider if not provider_record else provider_record.provider,
        model=request.model if request.model else (provider_record.model if provider_record else ""),
        base_url=request.base_url if request.base_url is not None else (provider_record.base_url if provider_record else None),
        api_key=request.api_key if request.api_key is not None else (provider_record.api_key if provider_record else None),
    )

    settings.model_setup.last_verification = {
        **verification,
        "checked_at": datetime.utcnow().isoformat(),
    }

    step_key = "verify"
    status = "done" if verification.get("success") else "error"
    previous = settings.model_setup.steps.get(step_key, ModelSetupStepState())
    settings.model_setup.steps[step_key] = ModelSetupStepState(
        status=status,
        message=verification.get("message"),
        updated_at=datetime.utcnow().isoformat(),
    )
    if verification.get("success"):
        settings.model_setup.current_step = "apply"
        if "apply" in settings.model_setup.steps and settings.model_setup.steps["apply"].status == "idle":
            settings.model_setup.steps["apply"] = ModelSetupStepState(status="active")
    elif previous.status == "done":
        settings.model_setup.current_step = "verify"

    save_settings(settings)

    return {
        "success": verification.get("success", False),
        "data": verification,
        "message": verification.get("message", "Model verification completed"),
    }


@router.post("/model-download")
async def trigger_local_model_download(request: DownloadLocalModelRequest) -> Dict[str, Any]:
    settings = load_settings()
    result = start_local_model_download(request.model)

    updated_at = datetime.utcnow().isoformat()
    if result.get("success"):
        task = result.get("task")
        settings.model_setup.active_download = task
        if result.get("status") == "done":
            settings.model_setup.current_step = "verify"
            settings.model_setup.steps["download"] = ModelSetupStepState(
                status="done",
                message=result.get("message"),
                updated_at=updated_at,
            )
            settings.model_setup.steps["verify"] = ModelSetupStepState(
                status="active",
                updated_at=updated_at,
            )
        else:
            settings.model_setup.current_step = "download"
            settings.model_setup.steps["download"] = ModelSetupStepState(
                status="active",
                message=result.get("message"),
                updated_at=updated_at,
            )
            settings.model_setup.steps["verify"] = ModelSetupStepState(
                status="idle",
                updated_at=updated_at,
            )
    else:
        settings.model_setup.steps["download"] = ModelSetupStepState(
            status="error",
            message=result.get("message"),
            updated_at=updated_at,
        )

    save_settings(settings)

    return {
        "success": result.get("success", False),
        "data": result,
        "message": result.get("message", "Local model download task started"),
    }


@router.get("/model-download/{task_id}")
async def get_local_model_download_status(task_id: str) -> Dict[str, Any]:
    settings = load_settings()
    task = get_local_model_download_task(task_id)
    if task is None:
        return {
            "success": False,
            "data": None,
            "message": "未找到对应的模型下载任务。",
        }

    if (
        settings.model_setup.active_download
        and settings.model_setup.active_download.get("task_id") == task_id
    ):
        if _refresh_download_state(settings):
            save_settings(settings)
            task = settings.model_setup.active_download

    return {
        "success": True,
        "data": task,
        "message": task.get("message", "Model download status retrieved"),
    }


@router.post("/model-download/{task_id}/retry")
async def retry_local_model_download_status(task_id: str) -> Dict[str, Any]:
    settings = load_settings()
    result = retry_local_model_download(task_id)

    updated_at = datetime.utcnow().isoformat()
    if result.get("success") and result.get("task"):
        settings.model_setup.active_download = result["task"]
        settings.model_setup.current_step = "download" if result.get("status") != "done" else "verify"
        settings.model_setup.steps["download"] = ModelSetupStepState(
            status="active" if result.get("status") in {"queued", "running"} else "done",
            message=result.get("message"),
            updated_at=updated_at,
        )
    elif not result.get("success"):
        settings.model_setup.steps["download"] = ModelSetupStepState(
            status="error",
            message=result.get("message"),
            updated_at=updated_at,
        )
    save_settings(settings)

    return {
        "success": result.get("success", False),
        "data": result,
        "message": result.get("message", "Local model download retried"),
    }


@router.post("/ollama-installer-download")
async def trigger_ollama_installer_download(request: DownloadOllamaInstallerRequest) -> Dict[str, Any]:
    result = start_ollama_installer_download(request.download_url) if request.download_url else start_ollama_installer_download()
    return {
        "success": result.get("success", False),
        "data": result,
        "message": result.get("message", "Ollama installer download started"),
    }


@router.get("/ollama-installer-download/{task_id}")
async def get_ollama_installer_download_status(task_id: str) -> Dict[str, Any]:
    task = get_ollama_installer_download_task(task_id)
    if task is None:
        return {
            "success": False,
            "data": None,
            "message": "未找到对应的 Ollama 安装包下载任务。",
        }
    return {
        "success": True,
        "data": task,
        "message": task.get("message", "Ollama installer download status retrieved"),
    }


@router.post("/ollama-installer-download/{task_id}/retry")
async def retry_ollama_installer_download_status(task_id: str) -> Dict[str, Any]:
    result = retry_ollama_installer_download(task_id)
    return {
        "success": result.get("success", False),
        "data": result,
        "message": result.get("message", "Ollama installer download retried"),
    }


def _collect_diagnostics_payload() -> Dict[str, Any]:
    from core.config import settings as app_settings
    from core.runtime import read_runtime_config
    from core.database import engine
    from services.model_setup import get_local_runtime_status

    db_status: Dict[str, Any]
    try:
        from sqlalchemy import text

        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        db_status = {"status": "ok", "type": app_settings.database_url.split(":", 1)[0]}
    except Exception as exc:
        db_status = {"status": "error", "message": str(exc)}

    chroma_dir = Path("data/chroma")
    vector_status = {
        "provider": app_settings.vector_db_type,
        "available": chroma_dir.exists(),
        "fallback": "database_keyword_search" if not chroma_dir.exists() else "vector_search",
        "path": str(chroma_dir.resolve()),
    }

    return {
        "exported_at": datetime.utcnow().isoformat() + "Z",
        "runtime": read_runtime_config(),
        "database": db_status,
        "vector_search": vector_status,
        "ollama": get_local_runtime_status(),
        "settings": build_preferences_payload(load_settings()),
    }


@router.get("/diagnostics/export")
async def export_diagnostics() -> StreamingResponse:
    payload = _collect_diagnostics_payload()
    buffer = BytesIO()

    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("diagnostics.json", json.dumps(payload, ensure_ascii=False, indent=2))
        for candidate in [
            Path("backend-server.out.log"),
            Path("backend-server.err.log"),
            Path("data/runtime.json"),
            Path("backend/.download_tasks.json"),
            SETTINGS_FILE,
        ]:
            if candidate.exists() and candidate.is_file():
                archive.write(candidate, candidate.as_posix())

    buffer.seek(0)
    filename = f"gulidata-diagnostics-{datetime.utcnow().strftime('%Y%m%d-%H%M%S')}.zip"
    return StreamingResponse(
        buffer,
        media_type="application/zip",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
