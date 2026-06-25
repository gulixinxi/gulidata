import { CheckCircle2, AlertCircle, Download, ExternalLink, Loader2, RotateCcw } from "lucide-react";
import type { ModelRuntimeStatus, OllamaInstallerDownloadTask } from "@/lib/api/settings";

interface OllamaStatusCardProps {
  status: ModelRuntimeStatus["local"] | undefined;
  onDetect: () => void;
  isDetecting: boolean;
  installerTask?: OllamaInstallerDownloadTask;
  onDownloadInstaller?: () => void;
  onRetryInstaller?: (taskId: string) => void;
  isDownloadingInstaller?: boolean;
  isRetryingInstaller?: boolean;
}

function formatBytes(bytes?: number) {
  if (!bytes || bytes <= 0) return "等待数据";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** index).toFixed(index >= 3 ? 1 : 0)} ${units[index]}`;
}

export function OllamaStatusCard({
  status,
  onDetect,
  isDetecting,
  installerTask,
  onDownloadInstaller,
  onRetryInstaller,
  isDownloadingInstaller,
  isRetryingInstaller,
}: OllamaStatusCardProps) {
  const isReady = status?.reachable ?? false;
  const detectedModels = status?.detected_models || [];
  const isInstallerActive = installerTask?.status === "queued" || installerTask?.status === "running";

  return (
    <div className={`rounded-xl border p-4 ${isReady ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50"}`}>
      <div className="flex items-start gap-4">
        <div className={`rounded-xl p-2.5 ${isReady ? "bg-emerald-100" : "bg-amber-100"}`}>
          {isReady ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          ) : (
            <AlertCircle className="h-5 w-5 text-amber-600" />
          )}
        </div>
        <div className="flex-1">
          <div className="flex items-center justify-between">
            <p className={`text-sm font-semibold ${isReady ? "text-emerald-900" : "text-amber-900"}`}>
              {isReady ? "Ollama 已就绪" : "Ollama 未连接"}
            </p>
            <button
              onClick={onDetect}
              disabled={isDetecting}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {isDetecting ? "检测中..." : "重新检测"}
            </button>
          </div>
          <p className="mt-1 text-xs text-slate-600">
            {isReady
              ? "Ollama 运行正常，可以进行本地推理"
              : "请安装并启动 Ollama 以启用本地模型功能"}
          </p>

          {status?.error && (
            <div className="mt-2 flex items-center gap-1.5 text-xs text-amber-700">
              <AlertCircle className="h-3 w-3" />
              <span>{status.error}</span>
            </div>
          )}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between rounded-lg border border-slate-200/50 bg-white/80 px-4 py-3">
        <div>
          <p className="text-xs font-medium text-slate-500">已下载模型</p>
          <p className="mt-1 text-sm font-medium text-slate-900">
            {detectedModels.length > 0 ? detectedModels.join("、") : "暂无"}
          </p>
        </div>
        {!isReady && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onDownloadInstaller}
              disabled={isInstallerActive || isDownloadingInstaller}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {isInstallerActive || isDownloadingInstaller ? <Loader2 className="h-3 w-3 animate-spin" /> : <Download className="h-3 w-3" />}
              {isInstallerActive ? "下载中" : "下载安装包"}
            </button>
            <a
              href={status?.download_url || "https://ollama.com/download"}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-xs text-blue-600 hover:underline"
            >
              官网
              <ExternalLink className="h-2.5 w-2.5" />
            </a>
          </div>
        )}
      </div>
      {installerTask && !isReady ? (
        <div className="mt-3 rounded-lg border border-slate-200/60 bg-white/80 p-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-slate-700">{installerTask.current_phase || installerTask.message}</p>
              <p className="mt-1 text-xs text-slate-500">
                {formatBytes(installerTask.downloaded_bytes)} / {formatBytes(installerTask.total_bytes)}
              </p>
            </div>
            {installerTask.status === "error" && onRetryInstaller ? (
              <button
                type="button"
                onClick={() => onRetryInstaller(installerTask.task_id)}
                disabled={isRetryingInstaller}
                className="inline-flex shrink-0 items-center rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-100 disabled:opacity-60"
              >
                {isRetryingInstaller ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : <RotateCcw className="mr-1 h-3 w-3" />}
                重试
              </button>
            ) : (
              <span className="shrink-0 text-xs font-medium text-slate-500">{installerTask.progress}%</span>
            )}
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-blue-500 transition-all" style={{ width: `${installerTask.progress}%` }} />
          </div>
          {installerTask.status === "done" && installerTask.installer_path ? (
            <p className="mt-2 truncate text-xs text-emerald-700">安装包已保存：{installerTask.installer_path}</p>
          ) : null}
          {installerTask.status === "error" ? (
            <p className="mt-2 truncate text-xs text-red-600">{installerTask.detail || "下载失败，请重试或打开官网。"}</p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
