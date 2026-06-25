"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  mockScanFolder,
  generateSuggestion,
  generatePreview,
  type OrganizeStep,
  type ActionMode,
  type DetectedItem,
  type OrganizeSuggestion,
  type OrganizePreview,
  OBJECT_TYPE_META,
  ACTION_META,
} from "@/lib/organize/core";
import {
  FolderOpen,
  FolderOutput,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Search,
  ChevronRight,
  Loader2,
  Sparkles,
  Shield,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { apiUrl } from "@/lib/api";
import {
  getPathLeaf,
  normalizePreviewPayload,
  normalizeScanItem,
  serializePreviewPayload,
} from "@/lib/organize/wizard-payloads.mjs";

async function scanFolderApi(folderPath: string, recursive = true, maxDepth = 3): Promise<DetectedItem[]> {
  try {
    const res = await fetch(apiUrl("/api/v1/files/scan-folder"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ folder_path: folderPath, recursive, max_depth: maxDepth }),
    });
    const data = await res.json();
    if (data.success && data.data?.items) {
      return data.data.items.map(normalizeScanItem) as DetectedItem[];
    }
    return mockScanFolder(folderPath);
  } catch {
    return mockScanFolder(folderPath);
  }
}

async function generatePreviewApi(
  taskId: string,
  sourcePath: string,
  targetBasePath: string,
  actionMode: ActionMode,
  items: DetectedItem[]
): Promise<OrganizePreview | null> {
  try {
    const res = await fetch(apiUrl("/api/v1/files/organize-preview"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        task_id: taskId,
        source_path: sourcePath,
        target_base_path: targetBasePath,
        action_mode: actionMode,
        items: items.map((item) => ({
          name: item.name,
          path: item.path,
          type: item.type,
          protected: item.protected,
          size: item.size,
          extension: item.extension,
        })),
      }),
    });
    const data = await res.json();
    if (data.success && data.data) {
      return normalizePreviewPayload(data.data, {
        taskId,
        sourcePath,
        targetBasePath,
        actionMode,
      }) as OrganizePreview;
    }
    return null;
  } catch {
    return null;
  }
}

type ExecuteResponse = {
  task_id: string;
  start_time: string;
  end_time: string;
  success: boolean;
  total_count: number;
  move_count: number;
  copy_count: number;
  skip_count: number;
  protected_count: number;
  failed_count: number;
  target_directory: string;
  logs: Array<{
    id: string;
    itemName?: string;
    itemId?: string;
    objectType?: string;
    sourcePath: string;
    targetPath: string;
    action: string;
    result: string;
    success: boolean;
    rollbackAvailable: boolean;
    error?: string;
  }>;
  can_rollback: boolean;
  rollback_id?: string;
};

async function executeOrganizeApiV2(preview: OrganizePreview): Promise<ExecuteResponse | null> {
  try {
    const res = await fetch(apiUrl("/api/v1/files/execute-organize"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        task_id: preview.taskId || "temp-task",
        preview_id: preview.taskId,
        confirmed: true,
        preview: serializePreviewPayload(preview),
      }),
    });
    const data = await res.json();
    return data.success ? (data.data as ExecuteResponse) : null;
  } catch {
    return null;
  }
}

async function rollbackOrganizeApi(rollbackId: string, batchId?: string, logs?: ExecuteResponse["logs"]) {
  try {
    const res = await fetch(apiUrl("/api/v1/files/rollback-organize"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rollback_id: rollbackId, batch_id: batchId, logs }),
    });
    const data = await res.json();
    return data.success ? data.data as { restored: number; failed: number; logs: Array<{ itemName?: string; error?: string }> } : null;
  } catch {
    return null;
  }
}

const OBJECT_COLORS: Record<string, string> = {
  normal_file: "bg-slate-100 text-slate-600",
  software_package: "bg-violet-100 text-violet-600",
  project_folder: "bg-indigo-100 text-indigo-600",
  customer_package: "bg-amber-100 text-amber-600",
  archive_file: "bg-emerald-100 text-emerald-600",
};

function StepSourceSelect({ onNext }: { onNext: (path: string) => void }) {
  const [path, setPath] = useState("");
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-950">选择要整理的文件夹</h2>
        <p className="mt-1 text-sm text-slate-500">选择一个文件夹，系统将扫描并识别其中的文件和文件夹类型。</p>
      </div>
      <div className="flex gap-3">
        <input
          type="text"
          value={path}
          onChange={(e) => setPath(e.target.value)}
          placeholder="输入文件夹路径"
          className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-indigo-400"
        />
        <Button
          onClick={() => path && onNext(path)}
          disabled={!path}
          className="rounded-xl bg-indigo-500 text-white hover:bg-indigo-600"
        >
          开始扫描
        </Button>
      </div>
      <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-4">
        <div className="flex items-start gap-3">
          <Sparkles className="mt-0.5 h-4 w-4 text-indigo-500" />
          <div className="text-sm">
            <p className="font-medium text-indigo-700">扫描说明</p>
            <p className="mt-1 text-indigo-600/80">
              系统会识别：普通散文件、软件包（绿色程序）、工程项目文件夹、客户资料包、压缩包。
              受保护对象整体保留不拆分。
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function StepScanning({ path, onNext }: { path: string; onNext: (items: DetectedItem[]) => void }) {
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    let active = true;
    const timer = setInterval(() => {
      setProgress((p) => {
        if (p >= 100) {
          clearInterval(timer);
          void (async () => {
            const items = await scanFolderApi(path);
            if (active) onNext(items);
          })();
          return 100;
        }
        return p + 10;
      });
    }, 150);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [onNext, path]);
  return (
    <div className="flex flex-col items-center gap-6 py-12">
      <Loader2 className="h-10 w-10 animate-spin text-indigo-500" />
      <div className="text-center">
        <p className="text-lg font-semibold text-slate-950">正在扫描文件夹</p>
        <p className="mt-1 text-sm text-slate-500">{path}</p>
      </div>
      <div className="w-full max-w-xs rounded-full bg-slate-100">
        <div className="h-2 rounded-full bg-indigo-500 transition-all" style={{ width: `${progress}%` }} />
      </div>
      <p className="text-xs text-slate-400">正在识别文件类型和保护对象...</p>
    </div>
  );
}

function StepScanResult({
  items,
  sourcePath,
  onNext,
  onBack,
}: {
  items: DetectedItem[];
  sourcePath: string;
  onNext: (suggestion: OrganizeSuggestion, preview?: OrganizePreview) => void;
  onBack: () => void;
}) {
  const [actionMode, setActionMode] = useState<ActionMode>("move_to_archive");
  const [targetPath, setTargetPath] = useState("D:\\资料归档");
  const counts = {
    loose: items.filter((i) => i.type === "normal_file").length,
    software: items.filter((i) => i.type === "software_package").length,
    project: items.filter((i) => i.type === "project_folder").length,
    customer: items.filter((i) => i.type === "customer_package").length,
    archive: items.filter((i) => i.type === "archive_file").length,
  };
  const protectedItems = items.filter((i) => i.protected);
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-950">扫描完成 - 选择整理方式</h2>
          <p className="mt-1 text-sm text-slate-500">
            共检测到 {items.length} 个对象，请选择整理方式并设置目标路径。
          </p>
        </div>
        <Badge className="bg-emerald-100 text-emerald-700">
          <CheckCircle2 className="mr-1 h-3 w-3" />
          {protectedItems.length} 个受保护
        </Badge>
      </div>
      <div className="grid grid-cols-5 gap-3">
        {[
          { label: "普通文件", count: counts.loose, type: "normal_file" },
          { label: "软件包", count: counts.software, type: "software_package" },
          { label: "工程项目", count: counts.project, type: "project_folder" },
          { label: "客户资料", count: counts.customer, type: "customer_package" },
          { label: "压缩包", count: counts.archive, type: "archive_file" },
        ].map((item) => (
          <div
            key={item.label}
            className={cn(
              "rounded-xl border px-4 py-3 text-center",
              OBJECT_COLORS[item.type].replace("bg-", "border-").replace("-100", "200")
            )}
          >
            <p className="text-2xl font-semibold">{item.count}</p>
            <p className="mt-1 text-xs text-slate-500">{item.label}</p>
          </div>
        ))}
      </div>
      {protectedItems.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <div className="flex items-start gap-3">
            <Shield className="mt-0.5 h-4 w-4 text-amber-500" />
            <div className="text-sm">
              <p className="font-medium text-amber-700">保护对象说明</p>
              <ul className="mt-2 space-y-1">
                {protectedItems.map((item) => (
                  <li key={item.id}>
                    <span className="font-medium">{item.name}</span>
                    <span className="ml-2 text-xs">- {item.protectedReason}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
      <div>
        <p className="mb-2 text-sm font-medium text-slate-700">整理方式</p>
        <div className="grid grid-cols-2 gap-3">
          {(["move_to_archive", "copy_to_archive", "keep_in_place", "analyze_only"] as ActionMode[]).map((mode) => (
            <button
              key={mode}
              onClick={() => setActionMode(mode)}
              className={cn(
                "rounded-xl border px-4 py-3 text-left transition",
                actionMode === mode
                  ? "border-indigo-300 bg-indigo-50 ring-2 ring-indigo-100"
                  : "border-slate-200 bg-white hover:border-slate-300"
              )}
            >
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    "rounded-lg p-1.5",
                    actionMode === mode ? "bg-indigo-500 text-white" : "bg-slate-100 text-slate-600"
                  )}
                >
                  {mode === "move_to_archive" ? (
                    <FolderOutput className="h-4 w-4" />
                  ) : mode === "copy_to_archive" ? (
                    <Copy className="h-4 w-4" />
                  ) : mode === "keep_in_place" ? (
                    <FolderOpen className="h-4 w-4" />
                  ) : (
                    <Search className="h-4 w-4" />
                  )}
                </span>
                <span className="font-medium text-slate-900">{ACTION_META[mode].label}</span>
              </div>
              <p className="mt-1 text-xs text-slate-500">{ACTION_META[mode].description}</p>
            </button>
          ))}
        </div>
      </div>
      {actionMode !== "keep_in_place" && actionMode !== "analyze_only" && (
        <div>
          <p className="mb-2 text-sm font-medium text-slate-700">选择最终保存文件夹</p>
          <input
            type="text"
            value={targetPath}
            onChange={(e) => setTargetPath(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-indigo-400"
          />
        </div>
      )}
      <div className="flex gap-3">
        <Button variant="outline" onClick={onBack} className="rounded-xl border-slate-200 bg-white">
          返回
        </Button>
        <Button
          onClick={async () => {
            const suggestion = generateSuggestion(sourcePath, targetPath, actionMode, items);
            const taskId = `organize-${Date.now()}`;
            const previewResult = await generatePreviewApi(taskId, sourcePath, targetPath, actionMode, items);
            onNext(suggestion, previewResult ?? undefined);
          }}
          className="flex-1 rounded-xl bg-indigo-500 text-white hover:bg-indigo-600"
        >
          生成整理建议
          <ChevronRight className="ml-2 h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

function StepPreview({
  preview,
  onNext,
  onBack,
}: {
  preview: OrganizePreview;
  onNext: () => void;
  onBack: () => void;
}) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-950">整理预览</h2>
          <p className="mt-1 text-sm text-slate-500">
            共 {preview.totalCount} 个对象，其中 {preview.moveCount} 个将移动，{preview.protectedCount} 个受保护
          </p>
        </div>
        {preview.conflictCount > 0 && (
          <Badge className="bg-amber-100 text-amber-700">
            <AlertTriangle className="mr-1 h-3 w-3" />
            {preview.conflictCount} 个冲突
          </Badge>
        )}
      </div>
      <div className="rounded-xl border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-4 py-3 text-left font-medium text-slate-600">对象名称</th>
              <th className="px-4 py-3 text-left font-medium text-slate-600">类型</th>
              <th className="px-4 py-3 text-left font-medium text-slate-600">动作</th>
              <th className="px-4 py-3 text-left font-medium text-slate-600">目标</th>
              <th className="px-4 py-3 text-left font-medium text-slate-600">状态</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {preview.items.slice(0, 8).map((item) => (
              <tr key={item.id} className="hover:bg-slate-50">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    {item.protected && <Shield className="h-3 w-3 text-indigo-400" />}
                    <span className="font-medium text-slate-900 truncate max-w-[200px]">{item.name}</span>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <Badge className={cn("rounded-full", OBJECT_COLORS[item.objectType])}>
                    {OBJECT_TYPE_META[item.objectType].label}
                  </Badge>
                </td>
                <td className="px-4 py-3 text-slate-600">
                  {item.protected ? "整体移动" : ACTION_META[item.action]?.label || item.action}
                </td>
                <td className="px-4 py-3 text-slate-500 truncate max-w-[150px]" title={item.targetPath}>
                  {getPathLeaf(item.targetPath)}
                </td>
                <td className="px-4 py-3">
                  {item.conflictStatus !== "none" ? (
                    <Badge className="bg-amber-100 text-amber-700">
                      {item.conflictStatus === "rename" ? "需重命名" : item.conflictStatus}
                    </Badge>
                  ) : (
                    <Badge className="bg-emerald-100 text-emerald-700">正常</Badge>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {preview.items.length > 8 && (
          <div className="bg-slate-50 px-4 py-2 text-center text-xs text-slate-500">
            还有 {preview.items.length - 8} 个对象...
          </div>
        )}
      </div>
      <div className="flex gap-3">
        <Button variant="outline" onClick={onBack} className="rounded-xl border-slate-200 bg-white">
          返回修改
        </Button>
        <Button
          onClick={onNext}
          className="flex-1 rounded-xl bg-indigo-500 text-white hover:bg-indigo-600"
        >
          确认执行整理
          <ChevronRight className="ml-2 h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

function StepResult({
  success,
  execution,
  onReset,
  onRollback,
}: {
  success: boolean;
  execution: ExecuteResponse | null;
  onReset: () => void;
  onRollback: () => void;
}) {
  return (
    <div className="flex flex-col items-center gap-6 py-12">
      <div className={cn("rounded-full p-4", success ? "bg-emerald-100" : "bg-slate-100")}>
        <CheckCircle2 className={cn("h-12 w-12", success ? "text-emerald-500" : "text-slate-400")} />
      </div>
      <div className="text-center">
        <p className="text-xl font-semibold text-slate-950">{success ? "整理完成" : "整理结束"}</p>
        <p className="mt-2 text-sm text-slate-500">
          {success ? "已完成一次确认执行，日志与回滚信息已生成。" : "本次流程已结束，可重新发起整理。"}
        </p>
        {execution ? (
          <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-left text-xs text-slate-500">
            <p>批次：{execution.rollback_id || execution.task_id}</p>
            <p className="mt-1">总计：{execution.total_count}，成功：{execution.total_count - execution.failed_count}，失败：{execution.failed_count}</p>
            <p className="mt-1">目标目录：{execution.target_directory}</p>
          </div>
        ) : null}
        {execution?.logs?.length ? (
          <div className="mt-4 w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-4 text-left">
            <p className="text-sm font-medium text-slate-700">执行日志</p>
            <div className="mt-3 space-y-2">
              {execution.logs.slice(0, 4).map((log) => (
                <div key={log.id} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-800">{log.itemName || log.itemId || "未命名对象"}</p>
                    <p className="mt-1 truncate text-slate-500">{log.sourcePath} → {log.targetPath}</p>
                  </div>
                  <span className={cn("shrink-0 rounded-full px-2 py-1", log.success ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-600")}>
                    {log.success ? "成功" : "失败"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>
      <div className="flex gap-3">
        {success && execution?.can_rollback ? (
          <Button variant="outline" onClick={onRollback} className="rounded-xl border-slate-200 bg-white">
            回滚本批次
          </Button>
        ) : null}
        <Button
          onClick={onReset}
          className="rounded-xl bg-indigo-500 text-white hover:bg-indigo-600"
        >
          开始新的整理
        </Button>
      </div>
    </div>
  );
}

export function OrganizeWizard() {
  const [step, setStep] = useState<OrganizeStep>("select_source");
  const [sourcePath, setSourcePath] = useState<string>("");
  const [detectedItems, setDetectedItems] = useState<DetectedItem[]>([]);
  const [suggestion, setSuggestion] = useState<OrganizeSuggestion | null>(null);
  const [preview, setPreview] = useState<OrganizePreview | null>(null);
  const [executionResult, setExecutionResult] = useState<ExecuteResponse | null>(null);
  const [executionSuccess, setExecutionSuccess] = useState(false);

  const handleSourceSelect = (p: string) => {
    setSourcePath(p);
    setStep("scanning");
  };

  const handleScanComplete = (items: DetectedItem[]) => {
    setDetectedItems(items);
    setStep("suggesting");
  };

  const handleSuggestionNext = (s: OrganizeSuggestion, apiPreview?: OrganizePreview) => {
    setSuggestion(s);
    setPreview(
      apiPreview ??
        generatePreview(`organize-${Date.now()}`, sourcePath, s.targetBasePath, s.actionMode, detectedItems),
    );
    setStep("preview");
  };

  const handleExecute = async () => {
    if (!preview) return;
    const result = await executeOrganizeApiV2(preview);
    setExecutionResult(result);
    setExecutionSuccess(Boolean(result?.success));
    setStep("completed");
  };

  const handleRollback = async () => {
    if (!executionResult?.rollback_id) return;
    await rollbackOrganizeApi(executionResult.rollback_id, executionResult.rollback_id, executionResult.logs);
    setStep("select_source");
    setDetectedItems([]);
    setSuggestion(null);
    setPreview(null);
    setExecutionResult(null);
    setExecutionSuccess(false);
  };

  return (
    <div className="rounded-panel border border-slate-200/80 bg-white p-6 shadow-soft">
      <div className="mb-8 flex items-center gap-2">
        {(["select_source", "scanning", "suggesting", "preview", "completed"] as OrganizeStep[]).map(
          (s, i) => (
            <div key={s} className="flex items-center gap-2">
              <div
                className={cn(
                  "flex h-7 w-7 items-center justify-center rounded-full text-xs font-medium",
                  step === s
                    ? "bg-indigo-500 text-white"
                    : ["select_source", "scanning", "suggesting", "preview", "completed"].indexOf(step) > i
                      ? "bg-emerald-500 text-white"
                      : "bg-slate-100 text-slate-400"
                )}
              >
                {["select_source", "scanning", "suggesting", "preview", "completed"].indexOf(step) > i ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  i + 1
                )}
              </div>
              {i < 4 && <div className={cn("h-0.5 w-8", step === s ? "bg-indigo-300" : "bg-slate-200")} />}
            </div>
          )
        )}
      </div>
      <div className="min-h-[400px]">
        {step === "select_source" && <StepSourceSelect onNext={handleSourceSelect} />}
        {step === "scanning" && <StepScanning path={sourcePath} onNext={handleScanComplete} />}
        {step === "suggesting" && (
          <StepScanResult
            items={detectedItems}
            sourcePath={sourcePath}
            onNext={handleSuggestionNext}
            onBack={() => setStep("select_source")}
          />
        )}
        {step === "preview" && suggestion && preview && (
          <StepPreview
            preview={preview}
            onNext={handleExecute}
            onBack={() => setStep("suggesting")}
          />
        )}
        {step === "completed" && (
          <StepResult
            success={executionSuccess}
            execution={executionResult}
            onReset={() => setStep("select_source")}
            onRollback={handleRollback}
          />
        )}
      </div>
    </div>
  );
}
