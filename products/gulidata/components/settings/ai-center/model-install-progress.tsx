"use client";

import { AlertCircle, CheckCircle2, Download, Loader2, Logs, RotateCcw } from "lucide-react";
import type { LocalModelDownloadTask } from "@/lib/api/settings";

interface ModelInstallProgressProps {
  task: LocalModelDownloadTask | undefined;
  onClose: () => void;
  onRetry?: (taskId: string) => void;
  isRetrying?: boolean;
}

function formatBytes(bytes?: number) {
  if (!bytes || bytes <= 0) return "等待数据";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** index).toFixed(index >= 3 ? 1 : 0)} ${units[index]}`;
}

export function ModelInstallProgress({ task, onClose, onRetry, isRetrying }: ModelInstallProgressProps) {
  if (!task) return null;

  const statusIcon = {
    queued: <Loader2 className="h-4 w-4 animate-spin text-slate-400" />,
    running: <Loader2 className="h-4 w-4 animate-spin text-blue-500" />,
    done: <CheckCircle2 className="h-4 w-4 text-emerald-600" />,
    error: <AlertCircle className="h-4 w-4 text-red-500" />,
  }[task.status];
  const statusText = { queued: "排队中", running: "下载中", done: "已完成", error: "失败" }[task.status];
  const statusColor = {
    queued: "text-slate-500",
    running: "text-blue-600",
    done: "text-emerald-600",
    error: "text-red-600",
  }[task.status];

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-slate-100 p-2">
          <Download className="h-4 w-4 text-slate-600" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-3">
            <span className="truncate text-sm font-medium text-slate-900">{task.model}</span>
            <div className="flex items-center gap-2">
              {statusIcon}
              <span className={`text-xs font-medium ${statusColor}`}>{statusText}</span>
            </div>
          </div>
          <p className="mt-1 text-xs text-slate-500">{task.current_phase || task.message}</p>
          {task.status === "running" ? (
            <div className="mt-3">
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-blue-500 transition-all" style={{ width: `${task.progress}%` }} />
              </div>
              <p className="mt-1 text-right text-xs text-slate-400">{task.progress}%</p>
              <div className="mt-2 grid gap-2 text-xs text-slate-500 sm:grid-cols-3">
                <span>{formatBytes(task.downloaded_bytes)} / {formatBytes(task.total_bytes)}</span>
                <span>{task.speed_bytes_per_second ? `${formatBytes(task.speed_bytes_per_second)}/s` : "速度估算中"}</span>
                <span>{task.eta ? `剩余 ${task.eta}` : "时间估算中"}</span>
              </div>
            </div>
          ) : null}
        </div>
      </div>
      {task.logs.length > 0 ? (
        <div className="mt-4 rounded-lg border border-slate-100 bg-slate-50 p-3">
          <div className="mb-2 flex items-center gap-2">
            <Logs className="h-3 w-3 text-slate-400" />
            <span className="text-xs font-medium text-slate-500">实时日志</span>
          </div>
          <div className="max-h-32 space-y-1 overflow-y-auto">
            {task.logs.slice(-5).map((log, index) => (
              <p key={`${index}-${log}`} className="font-mono text-xs text-slate-500">
                {log}
              </p>
            ))}
          </div>
        </div>
      ) : null}
      <div className="mt-4 flex justify-end gap-2">
        {task.status === "error" && onRetry ? (
          <button
            type="button"
            onClick={() => onRetry(task.task_id)}
            disabled={isRetrying}
            className="inline-flex items-center rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-100 disabled:opacity-60"
          >
            {isRetrying ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : <RotateCcw className="mr-1 h-3 w-3" />}
            重试下载
          </button>
        ) : null}
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          关闭
        </button>
      </div>
    </div>
  );
}
