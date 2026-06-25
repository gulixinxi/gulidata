"""
Model setup helpers for runtime detection, connectivity verification,
and async local model download tracking.

支持多种本地运行时: Ollama, LM Studio, llama.cpp 等
"""

from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import threading
import uuid
from abc import ABC, abstractmethod
from datetime import datetime, timezone
from enum import Enum
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import requests

# === 常量 ===

DEFAULT_LOCAL_BASE_URL = "http://127.0.0.1:11434"
DOWNLOAD_LOG_LIMIT = 24
DATA_DIR = Path(os.getenv("GULIDATA_DATA_DIR", Path(__file__).resolve().parents[2] / "data"))
SETTINGS_FILE = Path(os.getenv("GULIDATA_SETTINGS_FILE", DATA_DIR / "settings.json"))
DOWNLOAD_TASKS_FILE = Path(os.getenv("GULIDATA_DOWNLOAD_TASKS_FILE", DATA_DIR / "download_tasks.json"))
INSTALLER_TASKS_FILE = Path(os.getenv("GULIDATA_INSTALLER_TASKS_FILE", DATA_DIR / "installer_tasks.json"))
DOWNLOADS_DIR = Path(os.getenv("GULIDATA_DOWNLOADS_DIR", DATA_DIR / "downloads"))
OLLAMA_INSTALLER_URL = "https://ollama.com/download/OllamaSetup.exe"

DEFAULT_PROVIDER_BASE_URLS = {
    "openai": "https://api.openai.com/v1",
    "deepseek": "https://api.deepseek.com/v1",
    "qwen": "https://dashscope.aliyuncs.com/compatible-mode/v1",
    "zhipu": "https://open.bigmodel.cn/api/paas/v4",
    "ollama": "http://127.0.0.1:11434/v1",
    "lmstudio": "http://127.0.0.1:1234/v1",
    "llamacpp": "http://127.0.0.1:8080/v1",
}


class RuntimeType(Enum):
    OLLAMA = "ollama"
    LM_STUDIO = "lmstudio"
    LLAMACPP = "llamacpp"
    CUSTOM = "custom"


# === 下载任务持久化 ===

def _load_download_tasks() -> Dict[str, Dict[str, Any]]:
    """从文件加载下载任务"""
    if DOWNLOAD_TASKS_FILE.exists():
        try:
            return json.loads(DOWNLOAD_TASKS_FILE.read_text(encoding="utf-8"))
        except (json.JSONDecodeError, OSError):
            return {}
    return {}


def _save_download_tasks(tasks: Dict[str, Dict[str, Any]]) -> None:
    """保存下载任务到文件"""
    try:
        DOWNLOAD_TASKS_FILE.parent.mkdir(parents=True, exist_ok=True)
        DOWNLOAD_TASKS_FILE.write_text(
            json.dumps(tasks, ensure_ascii=False, indent=2),
            encoding="utf-8"
        )
    except OSError:
        pass


def _load_installer_tasks() -> Dict[str, Dict[str, Any]]:
    if INSTALLER_TASKS_FILE.exists():
        try:
            return json.loads(INSTALLER_TASKS_FILE.read_text(encoding="utf-8"))
        except (json.JSONDecodeError, OSError):
            return {}
    return {}


def _save_installer_tasks(tasks: Dict[str, Dict[str, Any]]) -> None:
    try:
        INSTALLER_TASKS_FILE.parent.mkdir(parents=True, exist_ok=True)
        INSTALLER_TASKS_FILE.write_text(
            json.dumps(tasks, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
    except OSError:
        pass


# === 运行时抽象 ===

class LocalRuntime(ABC):
    """本地运行时抽象基类"""

    @abstractmethod
    def get_type(self) -> RuntimeType:
        """返回运行时类型"""
        pass

    @abstractmethod
    def is_installed(self) -> bool:
        """检查是否已安装"""
        pass

    @abstractmethod
    def get_base_url(self) -> str:
        """获取默认base URL"""
        pass

    @abstractmethod
    def detect_models(self) -> List[str]:
        """检测已下载的模型列表"""
        pass

    @abstractmethod
    def verify_connection(self) -> Tuple[bool, str]:
        """验证连接,返回(成功,错误信息)"""
        pass

    @abstractmethod
    def verify_model(self, model: str) -> Tuple[bool, str, str]:
        """验证模型可用性,返回(成功,消息,详情)"""
        pass

    @abstractmethod
    def get_download_command(self, model: str) -> List[str]:
        """获取下载模型的命令"""
        pass

    def normalize_base_url(self, base_url: Optional[str]) -> str:
        """标准化base URL"""
        candidate = (base_url or "").strip().rstrip("/")
        if candidate:
            return candidate
        return self.get_base_url()


class OllamaRuntime(LocalRuntime):
    """Ollama 本地运行时"""

    def __init__(self, base_url: Optional[str] = None):
        self._base_url = self.normalize_base_url(base_url)

    def get_type(self) -> RuntimeType:
        return RuntimeType.OLLAMA

    def normalize_base_url(self, base_url: Optional[str]) -> str:
        candidate = (base_url or "").strip().rstrip("/")
        if candidate.endswith("/v1"):
            candidate = candidate[:-3]
        return candidate or self.get_base_url()

    def get_executable_path(self) -> Optional[str]:
        command = shutil.which("ollama")
        if command:
            return command

        if os.name == "nt":
            candidates = [
                Path(os.environ.get("LOCALAPPDATA", "")) / "Programs" / "Ollama" / "ollama.exe",
                Path(os.environ.get("PROGRAMFILES", "")) / "Ollama" / "ollama.exe",
                Path(os.environ.get("PROGRAMFILES(X86)", "")) / "Ollama" / "ollama.exe",
            ]
            for candidate in candidates:
                if candidate.is_file():
                    return str(candidate)
        return None

    def is_installed(self) -> bool:
        return self.get_executable_path() is not None

    def get_base_url(self) -> str:
        return "http://127.0.0.1:11434"

    def detect_models(self) -> List[str]:
        try:
            response = requests.get(f"{self._base_url}/api/tags", timeout=2)
            response.raise_for_status()
            models = response.json().get("models", [])
            return [m.get("name", "") for m in models if m.get("name")]
        except Exception:
            return []

    def verify_connection(self) -> Tuple[bool, str]:
        try:
            response = requests.get(f"{self._base_url}/api/tags", timeout=2)
            response.raise_for_status()
            return True, ""
        except Exception as exc:
            return False, str(exc)

    def verify_model(self, model: str) -> Tuple[bool, str, str]:
        models = self.detect_models()
        if model not in models and not any(name.startswith(f"{model}:") for name in models):
            return False, "模型尚未下载", f"可用模型: {', '.join(models) if models else '无'}"

        try:
            response = requests.post(
                f"{self._base_url}/api/generate",
                json={"model": model, "prompt": "ping", "stream": False},
                timeout=20,
            )
            response.raise_for_status()
            content = response.json().get("response", "")[:120]
            return True, "验证通过", content
        except Exception as exc:
            return False, "最小推理未通过", str(exc)

    def get_download_command(self, model: str) -> List[str]:
        return [self.get_executable_path() or "ollama", "pull", model]


class LMStudioRuntime(LocalRuntime):
    """LM Studio 本地运行时"""

    def __init__(self, base_url: Optional[str] = None):
        self._base_url = self.normalize_base_url(base_url)

    def get_type(self) -> RuntimeType:
        return RuntimeType.LM_STUDIO

    def is_installed(self) -> bool:
        return True

    def get_base_url(self) -> str:
        return "http://127.0.0.1:1234/v1"

    def detect_models(self) -> List[str]:
        return []

    def verify_connection(self) -> Tuple[bool, str]:
        try:
            response = requests.post(
                f"{self._base_url}/models",
                json={"model": "dummy", "messages": [{"role": "user", "content": "test"}]},
                timeout=1,
            )
            return True, ""
        except Exception as exc:
            return False, str(exc)

    def verify_model(self, model: str) -> Tuple[bool, str, str]:
        try:
            response = requests.post(
                f"{self._base_url}/chat/completions",
                json={
                    "model": model,
                    "messages": [{"role": "user", "content": "ping"}],
                    "max_tokens": 8,
                },
                timeout=20,
            )
            response.raise_for_status()
            content = response.json().get("choices", [{}])[0].get("message", {}).get("content", "")
            return True, "验证通过", content[:120]
        except Exception as exc:
            return False, "验证失败", str(exc)

    def get_download_command(self, model: str) -> List[str]:
        return ["# 请在 LM Studio 应用中下载模型: " + model]


class LlamaCPPRuntime(LocalRuntime):
    """llama.cpp 服务器运行时"""

    def __init__(self, base_url: Optional[str] = None):
        self._base_url = self.normalize_base_url(base_url)

    def get_type(self) -> RuntimeType:
        return RuntimeType.LLAMACPP

    def is_installed(self) -> bool:
        return True

    def get_base_url(self) -> str:
        return "http://127.0.0.1:8080/v1"

    def detect_models(self) -> List[str]:
        return []

    def verify_connection(self) -> Tuple[bool, str]:
        try:
            response = requests.get(f"{self._base_url}/v1/models", timeout=2)
            if response.status_code == 200:
                data = response.json()
                return True, data.get("model", "unknown")
            return False, f"HTTP {response.status_code}"
        except Exception as exc:
            return False, str(exc)

    def verify_model(self, model: str) -> Tuple[bool, str, str]:
        try:
            response = requests.post(
                f"{self._base_url}/v1/chat/completions",
                json={
                    "model": model,
                    "messages": [{"role": "user", "content": "ping"}],
                    "max_tokens": 8,
                },
                timeout=20,
            )
            response.raise_for_status()
            content = response.json().get("choices", [{}])[0].get("message", {}).get("content", "")
            return True, "验证通过", content[:120]
        except Exception as exc:
            return False, "验证失败", str(exc)

    def get_download_command(self, model: str) -> List[str]:
        return ["# 请手动下载 GGUF 模型并启动 llama.cpp 服务器"]


# === 运行时工厂 ===

def get_runtime(runtime_type: str = "ollama", base_url: Optional[str] = None) -> LocalRuntime:
    """获取运行时实例"""
    runtime_map = {
        RuntimeType.OLLAMA.value: OllamaRuntime,
        RuntimeType.LM_STUDIO.value: LMStudioRuntime,
        RuntimeType.LLAMACPP.value: LlamaCPPRuntime,
    }
    runtime_class = runtime_map.get(runtime_type.lower(), OllamaRuntime)
    return runtime_class(base_url)


def get_available_runtimes() -> List[Dict[str, Any]]:
    """获取所有可用运行时及其状态"""
    runtimes = [
        OllamaRuntime(),
        LMStudioRuntime(),
        LlamaCPPRuntime(),
    ]

    result = []
    for runtime in runtimes:
        installed = runtime.is_installed()
        connected, error = runtime.verify_connection()
        result.append({
            "type": runtime.get_type().value,
            "installed": installed,
            "reachable": connected,
            "base_url": runtime.normalize_base_url(None),
            "error": error if not connected else None,
        })

    return result


# === 工具函数 ===

def _normalize_base_url(provider: str, base_url: Optional[str]) -> str:
    candidate = (base_url or "").strip().rstrip("/")
    if candidate:
        return candidate
    return DEFAULT_PROVIDER_BASE_URLS.get(provider.lower(), "")


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _trim_logs(lines: List[str]) -> List[str]:
    return lines[-DOWNLOAD_LOG_LIMIT:]


def _parse_download_progress(line: str) -> Optional[int]:
    match = re.search(r"(\d{1,3})%", line)
    if not match:
        return None
    percent = int(match.group(1))
    return max(0, min(percent, 100))

def _size_to_bytes(value: str, unit: str) -> int:
    multipliers = {
        "B": 1,
        "KB": 1024,
        "MB": 1024**2,
        "GB": 1024**3,
        "TB": 1024**4,
    }
    return int(float(value) * multipliers.get(unit.upper(), 1))


def _parse_download_telemetry(line: str) -> Dict[str, Any]:
    telemetry: Dict[str, Any] = {}
    progress = _parse_download_progress(line)
    if progress is not None:
        telemetry["progress"] = progress

    size_match = re.search(
        r"([\d.]+)\s*(B|KB|MB|GB|TB)\s*/\s*([\d.]+)\s*(B|KB|MB|GB|TB)",
        line,
        re.IGNORECASE,
    )
    if size_match:
        telemetry["downloaded_bytes"] = _size_to_bytes(size_match.group(1), size_match.group(2))
        telemetry["total_bytes"] = _size_to_bytes(size_match.group(3), size_match.group(4))

    speed_match = re.search(r"([\d.]+)\s*(B|KB|MB|GB|TB)/s", line, re.IGNORECASE)
    if speed_match:
        telemetry["speed_bytes_per_second"] = _size_to_bytes(speed_match.group(1), speed_match.group(2))

    eta_match = re.search(r"(?<![\w/])((?:\d+h)?(?:\d+m)?\d+s)(?![\w/])", line, re.IGNORECASE)
    if eta_match:
        telemetry["eta"] = eta_match.group(1)

    lowered = line.lower()
    if "pulling manifest" in lowered:
        telemetry["current_phase"] = "正在读取模型清单"
    elif "verifying sha256 digest" in lowered:
        telemetry["current_phase"] = "正在校验模型文件"
    elif "writing manifest" in lowered:
        telemetry["current_phase"] = "正在写入模型清单"
    elif "success" in lowered:
        telemetry["current_phase"] = "模型已就绪"
    elif progress is not None:
        telemetry["current_phase"] = "正在下载模型文件"

    return telemetry


def _model_is_available(runtime: LocalRuntime, model: str) -> bool:
    models = runtime.detect_models()
    return model in models or any(name.startswith(f"{model}:") for name in models)


def _completed_download_task(model: str, runtime_type: str, detail: str) -> Dict[str, Any]:
    now = _utc_now_iso()
    return {
        "task_id": uuid.uuid4().hex,
        "model": model,
        "runtime_type": runtime_type,
        "status": "done",
        "stage": "download",
        "progress": 100,
        "message": "模型已存在，无需重复下载",
        "detail": detail,
        "logs": [detail],
        "created_at": now,
        "updated_at": now,
        "started_at": now,
        "finished_at": now,
        "process_id": None,
        "downloaded_bytes": 0,
        "total_bytes": 0,
        "speed_bytes_per_second": 0,
        "eta": "0s",
        "current_phase": "模型已就绪",
    }


def _update_download_task(task_id: str, **patch: Any) -> Dict[str, Any]:
    tasks = _load_download_tasks()
    task = tasks.get(task_id)
    if task is None:
        raise KeyError(task_id)
    task.update(patch)
    if "logs" in patch:
        task["logs"] = _trim_logs(list(task["logs"]))
    tasks[task_id] = task
    _save_download_tasks(tasks)
    return dict(task)


def _update_installer_task(task_id: str, **patch: Any) -> Dict[str, Any]:
    tasks = _load_installer_tasks()
    task = tasks.get(task_id)
    if task is None:
        raise KeyError(task_id)
    task.update(patch)
    if "logs" in patch:
        task["logs"] = _trim_logs(list(task["logs"]))
    tasks[task_id] = task
    _save_installer_tasks(tasks)
    return dict(task)


# === 核心函数 ===

def get_model_runtime_status(
    ai_providers: List[Dict[str, Any]],
    runtime_type: str = "ollama"
) -> Dict[str, Any]:
    """获取运行时状态"""
    local_status = get_local_runtime_status(runtime_type=runtime_type)
    cloud_status = get_cloud_runtime_status(ai_providers)
    available_runtimes = get_available_runtimes()

    return {
        "local": local_status,
        "cloud": cloud_status,
        "available_runtimes": available_runtimes,
    }


def get_local_runtime_status(
    base_url: Optional[str] = None,
    runtime_type: str = "ollama"
) -> Dict[str, Any]:
    """获取本地运行时状态"""
    runtime = get_runtime(runtime_type, base_url)
    reachable, connection_error = runtime.verify_connection()
    executable_path = runtime.get_executable_path() if isinstance(runtime, OllamaRuntime) else None
    installed = runtime.is_installed() or reachable

    return {
        "runtime": runtime_type,
        "type": runtime.get_type().value,
        "installed": installed,
        "reachable": reachable,
        "executable_path": executable_path,
        "base_url": runtime.normalize_base_url(base_url),
        "detected_models": runtime.detect_models(),
        "download_url": "https://ollama.com/download" if runtime_type == "ollama" else "",
        "serve_command": "ollama serve" if runtime_type == "ollama" else "",
        "error": connection_error if not reachable else None,
    }


def get_cloud_runtime_status(ai_providers: List[Dict[str, Any]]) -> Dict[str, Any]:
    configured_providers = []
    for provider in ai_providers:
        if provider.get("provider") == "local":
            continue
        configured_providers.append({
            "id": provider.get("id"),
            "name": provider.get("display_name") or provider.get("name") or "未命名模型",
            "provider": provider.get("provider"),
            "model": provider.get("model"),
            "base_url": _normalize_base_url(provider.get("provider", "custom"), provider.get("base_url")),
            "has_api_key": bool(provider.get("api_key")),
            "enabled": bool(provider.get("enabled", True)),
        })

    ready = any(
        provider["enabled"] and provider["has_api_key"] and provider["base_url"]
        for provider in configured_providers
    )

    return {
        "ready": ready,
        "configured_providers": configured_providers,
    }


def verify_model_setup(
    *,
    source: str,
    provider: str,
    model: str,
    base_url: Optional[str] = None,
    api_key: Optional[str] = None,
    runtime_type: str = "ollama",
) -> Dict[str, Any]:
    """验证模型设置"""
    if source == "local":
        return verify_local_model(model=model, base_url=base_url, runtime_type=runtime_type)
    return verify_cloud_model(provider=provider, model=model, base_url=base_url, api_key=api_key)


def verify_local_model(
    *,
    model: str,
    base_url: Optional[str] = None,
    runtime_type: str = "ollama"
) -> Dict[str, Any]:
    """验证本地模型"""
    runtime = get_runtime(runtime_type, base_url)
    runtime_base_url = runtime.normalize_base_url(base_url)

    connected, error = runtime.verify_connection()
    if not connected:
        return {
            "success": False,
            "source": "local",
            "stage": "runtime",
            "message": f"本地运行时 ({runtime_type}) 不可达",
            "detail": error,
            "base_url": runtime_base_url,
        }

    success, message, detail = runtime.verify_model(model)
    if not success:
        return {
            "success": False,
            "source": "local",
            "stage": "download",
            "message": message,
            "detail": detail,
            "base_url": runtime_base_url,
        }

    return {
        "success": True,
        "source": "local",
        "stage": "verify",
        "message": "本地模型验证通过",
        "detail": detail,
        "base_url": runtime_base_url,
    }


def verify_cloud_model(
    *,
    provider: str,
    model: str,
    base_url: Optional[str] = None,
    api_key: Optional[str] = None,
) -> Dict[str, Any]:
    """验证云端模型"""
    resolved_base_url = _normalize_base_url(provider, base_url)
    normalized_key = (api_key or "").strip()

    if not normalized_key:
        return {
            "success": False,
            "source": "cloud",
            "stage": "runtime",
            "message": "缺少 API Key",
            "detail": "请先填写并保存 API Key",
            "base_url": resolved_base_url,
        }

    if not resolved_base_url:
        return {
            "success": False,
            "source": "cloud",
            "stage": "runtime",
            "message": "缺少服务地址",
            "detail": "请先填写 Base URL",
            "base_url": "",
        }

    try:
        response = requests.post(
            f"{resolved_base_url.rstrip('/')}/chat/completions",
            headers={
                "Authorization": f"Bearer {normalized_key}",
                "Content-Type": "application/json",
            },
            json={
                "model": model,
                "messages": [{"role": "user", "content": "ping"}],
                "max_tokens": 8,
                "temperature": 0,
            },
            timeout=20,
        )
        response.raise_for_status()
        payload = response.json()
        choices = payload.get("choices") or []
        content = ""
        if choices:
            content = (
                choices[0].get("message", {}).get("content")
                or choices[0].get("text")
                or ""
            )
        return {
            "success": True,
            "source": "cloud",
            "stage": "verify",
            "message": "云端模型验证通过",
            "detail": str(content)[:120],
            "base_url": resolved_base_url,
        }
    except Exception as exc:
        return {
            "success": False,
            "source": "cloud",
            "stage": "verify",
            "message": "云端模型最小请求未通过",
            "detail": str(exc),
            "base_url": resolved_base_url,
        }


def _run_download_task(task_id: str, model: str, runtime_type: str = "ollama") -> None:
    """后台执行下载任务"""
    started_at = _utc_now_iso()
    runtime = get_runtime(runtime_type)

    try:
        cmd = runtime.get_download_command(model)
        if cmd[0].startswith("#"):
            _update_download_task(
                task_id,
                status="error",
                message="此运行时不支持自动下载",
                detail=cmd[0][2:].strip(),
                updated_at=_utc_now_iso(),
                finished_at=_utc_now_iso(),
                started_at=started_at,
            )
            return

        process = subprocess.Popen(
            cmd,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            encoding="utf-8",
            errors="replace",
        )
    except Exception as exc:
        _update_download_task(
            task_id,
            status="error",
            message="下载执行失败",
            detail=str(exc),
            updated_at=_utc_now_iso(),
            finished_at=_utc_now_iso(),
            started_at=started_at,
        )
        return

    _update_download_task(
        task_id,
        process_id=process.pid,
        status="running",
        message="下载已开始",
        updated_at=_utc_now_iso(),
        started_at=started_at,
    )

    logs: List[str] = []
    latest_progress = 0

    try:
        if process.stdout is not None:
            for raw_line in process.stdout:
                line = raw_line.strip()
                if not line:
                    continue
                logs.append(line)
                telemetry = _parse_download_telemetry(line)
                parsed_progress = telemetry.get("progress")
                if parsed_progress is not None:
                    latest_progress = max(latest_progress, parsed_progress)
                _update_download_task(
                    task_id,
                    status="running",
                    progress=latest_progress,
                    logs=logs,
                    detail=line,
                    updated_at=_utc_now_iso(),
                    **{key: value for key, value in telemetry.items() if key != "progress"},
                )

        return_code = process.wait(timeout=60 * 30)
        final_logs = _trim_logs(logs)
        if return_code != 0:
            detail = final_logs[-1] if final_logs else "下载进程返回异常"
            if _model_is_available(runtime, model):
                _update_download_task(
                    task_id,
                    status="done",
                    progress=100,
                    message="模型已存在，无需重复下载",
                    detail="已在 Ollama 中检测到该模型，可以继续验证。",
                    logs=final_logs,
                    current_phase="模型已就绪",
                    eta="0s",
                    updated_at=_utc_now_iso(),
                    finished_at=_utc_now_iso(),
                )
                return
            _update_download_task(
                task_id,
                status="error",
                progress=latest_progress,
                message="下载失败",
                detail=detail,
                logs=final_logs,
                updated_at=_utc_now_iso(),
                finished_at=_utc_now_iso(),
            )
            return

        _update_download_task(
            task_id,
            status="done",
            progress=100,
            message="下载完成",
            detail=final_logs[-1] if final_logs else "模型已就绪",
            logs=final_logs,
            updated_at=_utc_now_iso(),
            finished_at=_utc_now_iso(),
        )
    except subprocess.TimeoutExpired:
        process.kill()
        _update_download_task(
            task_id,
            status="error",
            progress=latest_progress,
            message="下载超时",
            detail="超过30分钟,请检查网络",
            logs=_trim_logs(logs),
            updated_at=_utc_now_iso(),
            finished_at=_utc_now_iso(),
        )
    except Exception as exc:
        process.kill()
        logs.append(str(exc))
        _update_download_task(
            task_id,
            status="error",
            progress=latest_progress,
            message="下载异常",
            detail=str(exc),
            logs=_trim_logs(logs),
            updated_at=_utc_now_iso(),
            finished_at=_utc_now_iso(),
        )


def start_local_model_download(
    model: str,
    runtime_type: str = "ollama"
) -> Dict[str, Any]:
    """开始本地模型下载"""
    runtime = get_runtime(runtime_type)

    if not runtime.is_installed():
        return {
            "success": False,
            "stage": "runtime",
            "status": "error",
            "message": f"未检测到 {runtime_type} 运行时",
            "detail": "请先安装对应运行时",
        }

    normalized_model = model.strip()
    if not normalized_model:
        return {
            "success": False,
            "stage": "download",
            "status": "error",
            "message": "缺少模型名称",
            "detail": "请重新选择模型",
        }

    tasks = _load_download_tasks()
    if _model_is_available(runtime, normalized_model):
        task = _completed_download_task(
            normalized_model,
            runtime_type,
            "已在 Ollama 中检测到该模型，可以继续验证。",
        )
        tasks[task["task_id"]] = task
        _save_download_tasks(tasks)
        return {
            "success": True,
            "stage": "download",
            "status": "done",
            "message": task["message"],
            "task": task,
        }

    for task in tasks.values():
        if task["model"] == normalized_model and task["status"] in {"queued", "running"}:
            return {
                "success": True,
                "stage": "download",
                "status": task["status"],
                "message": "该模型已有下载任务",
                "task": dict(task),
            }

    task_id = uuid.uuid4().hex
    task = {
        "task_id": task_id,
        "model": normalized_model,
        "runtime_type": runtime_type,
        "status": "queued",
        "stage": "download",
        "progress": 0,
        "message": "已创建下载任务",
        "detail": "等待启动下载",
        "logs": [],
        "created_at": _utc_now_iso(),
        "updated_at": _utc_now_iso(),
        "started_at": None,
        "finished_at": None,
        "process_id": None,
        "downloaded_bytes": 0,
        "total_bytes": 0,
        "speed_bytes_per_second": 0,
        "eta": None,
        "current_phase": "等待启动下载",
    }
    tasks[task_id] = task
    _save_download_tasks(tasks)

    worker = threading.Thread(
        target=_run_download_task,
        args=(task_id, normalized_model, runtime_type),
        daemon=True,
        name=f"{runtime_type}-pull-{normalized_model}",
    )
    worker.start()

    return {
        "success": True,
        "stage": "download",
        "status": "queued",
        "message": "下载任务已启动",
        "task": get_local_model_download_task(task_id),
    }


def retry_local_model_download(task_id: str) -> Dict[str, Any]:
    """Retry a failed model download with the same model/runtime."""
    tasks = _load_download_tasks()
    task = tasks.get(task_id)
    if task is None:
        return {
            "success": False,
            "stage": "download",
            "status": "error",
            "message": "未找到对应的模型下载任务",
            "detail": "请重新选择模型并开始下载。",
        }

    if task.get("status") in {"queued", "running"}:
        return {
            "success": True,
            "stage": "download",
            "status": task.get("status"),
            "message": "该模型下载任务仍在执行",
            "task": dict(task),
        }

    return start_local_model_download(
        str(task.get("model") or ""),
        str(task.get("runtime_type") or "ollama"),
    )


def get_local_model_download_task(task_id: str) -> Optional[Dict[str, Any]]:
    """获取下载任务状态"""
    tasks = _load_download_tasks()
    task = tasks.get(task_id)
    if task is None:
        return None
    return dict(task)


def _run_ollama_installer_download(task_id: str, download_url: str) -> None:
    started_at = _utc_now_iso()
    DOWNLOADS_DIR.mkdir(parents=True, exist_ok=True)
    installer_path = DOWNLOADS_DIR / "OllamaSetup.exe"
    temp_path = installer_path.with_suffix(".exe.part")

    _update_installer_task(
        task_id,
        status="running",
        message="Ollama 安装包下载已开始",
        current_phase="正在连接下载服务器",
        started_at=started_at,
        updated_at=started_at,
    )

    downloaded = 0
    logs: List[str] = []
    try:
        with requests.get(download_url, stream=True, timeout=20) as response:
            response.raise_for_status()
            total = int(response.headers.get("content-length") or 0)
            with temp_path.open("wb") as handle:
                for chunk in response.iter_content(chunk_size=1024 * 256):
                    if not chunk:
                        continue
                    handle.write(chunk)
                    downloaded += len(chunk)
                    progress = int(downloaded / total * 100) if total else 0
                    logs.append(f"downloaded {downloaded}/{total or 0} bytes")
                    _update_installer_task(
                        task_id,
                        status="running",
                        progress=max(0, min(progress, 99 if total else 0)),
                        downloaded_bytes=downloaded,
                        total_bytes=total,
                        logs=logs,
                        current_phase="正在下载 Ollama 安装包",
                        updated_at=_utc_now_iso(),
                    )

        temp_path.replace(installer_path)
        _update_installer_task(
            task_id,
            status="done",
            progress=100,
            message="Ollama 安装包下载完成",
            detail=str(installer_path),
            installer_path=str(installer_path),
            current_phase="安装包已就绪",
            updated_at=_utc_now_iso(),
            finished_at=_utc_now_iso(),
        )
    except Exception as exc:
        try:
            if temp_path.exists():
                temp_path.unlink()
        except OSError:
            pass
        _update_installer_task(
            task_id,
            status="error",
            message="Ollama 安装包下载失败",
            detail=str(exc),
            downloaded_bytes=downloaded,
            logs=_trim_logs([*logs, str(exc)]),
            current_phase="下载失败，可重试",
            updated_at=_utc_now_iso(),
            finished_at=_utc_now_iso(),
        )


def start_ollama_installer_download(download_url: str = OLLAMA_INSTALLER_URL) -> Dict[str, Any]:
    runtime = OllamaRuntime()
    if runtime.is_installed():
        now = _utc_now_iso()
        task = {
            "task_id": uuid.uuid4().hex,
            "status": "done",
            "stage": "runtime",
            "progress": 100,
            "message": "已检测到 Ollama，无需下载安装包",
            "detail": runtime.get_executable_path(),
            "download_url": download_url,
            "installer_path": None,
            "downloaded_bytes": 0,
            "total_bytes": 0,
            "logs": ["已检测到本机 Ollama。"],
            "current_phase": "Ollama 已安装",
            "created_at": now,
            "updated_at": now,
            "started_at": now,
            "finished_at": now,
        }
        tasks = _load_installer_tasks()
        tasks[task["task_id"]] = task
        _save_installer_tasks(tasks)
        return {"success": True, "status": "done", "stage": "runtime", "message": task["message"], "task": task}

    tasks = _load_installer_tasks()
    for task in tasks.values():
        if task.get("status") in {"queued", "running"}:
            return {"success": True, "status": task["status"], "stage": "runtime", "message": "Ollama 安装包已有下载任务", "task": dict(task)}

    now = _utc_now_iso()
    task_id = uuid.uuid4().hex
    task = {
        "task_id": task_id,
        "status": "queued",
        "stage": "runtime",
        "progress": 0,
        "message": "已创建 Ollama 安装包下载任务",
        "detail": "等待启动下载",
        "download_url": download_url,
        "installer_path": None,
        "downloaded_bytes": 0,
        "total_bytes": 0,
        "logs": [],
        "current_phase": "等待启动下载",
        "created_at": now,
        "updated_at": now,
        "started_at": None,
        "finished_at": None,
    }
    tasks[task_id] = task
    _save_installer_tasks(tasks)

    worker = threading.Thread(
        target=_run_ollama_installer_download,
        args=(task_id, download_url),
        daemon=True,
        name="ollama-installer-download",
    )
    worker.start()
    return {"success": True, "status": "queued", "stage": "runtime", "message": "Ollama 安装包下载任务已启动", "task": get_ollama_installer_download_task(task_id)}


def retry_ollama_installer_download(task_id: str) -> Dict[str, Any]:
    task = _load_installer_tasks().get(task_id)
    if task is None:
        return {"success": False, "status": "error", "stage": "runtime", "message": "未找到 Ollama 安装包下载任务"}
    if task.get("status") in {"queued", "running"}:
        return {"success": True, "status": task.get("status"), "stage": "runtime", "message": "Ollama 安装包下载仍在执行", "task": dict(task)}
    return start_ollama_installer_download(str(task.get("download_url") or OLLAMA_INSTALLER_URL))


def get_ollama_installer_download_task(task_id: str) -> Optional[Dict[str, Any]]:
    task = _load_installer_tasks().get(task_id)
    return dict(task) if task else None
