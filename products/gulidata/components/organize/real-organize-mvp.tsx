"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileSearch,
  FolderOpen,
  Loader2,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FallbackNotice } from "@/components/common/status/FallbackNotice";
import { EmptyState } from "@/components/system/empty-state";
import { SectionCard } from "@/components/system/section-card";
import { TaskProgressBar } from "@/components/organize/TaskProgressBar";
import { RiskBadge } from "@/components/common/status/RiskBadge";
import { SafetyNotice } from "@/components/common/status/SafetyNotice";
import { StatusBadge } from "@/components/common/status/StatusBadge";
import { StatusBadgeGroup } from "@/components/common/status/StatusBadgeGroup";
import { chooseLocalDirectory, useDesktopShellAvailability } from "@/lib/runtime/local-shell";
import { generateOrganizePreview, rollbackOrganize, scanFolder } from "@/lib/api/files";
import { saveOrganizeExecution } from "@/lib/organize-history";
import type {
  ExecuteOrganizeResult,
  OrganizeAction,
  OrganizeRecord,
  OrganizeSuggestion,
  ScanFolderResult,
} from "@/lib/types/files";
import { cn } from "@/lib/utils";
import { formatShortPath } from "@/lib/display/path";

type Stage = "select_directory" | "scan" | "preview" | "confirm" | "done";
type AiMode = "cloud" | "local" | "none";
type OrganizeExecutionStatus = "idle" | "executing" | "completed" | "failed";
type ExecutionStageId = "preparing" | "indexing" | "copying" | "writing" | "search_index" | "done";
type ExecutionProgress = {
  currentStage: ExecutionStageId;
  progress: number;
  processedFiles: number;
  totalFiles: number;
  successFiles: number;
  skippedFiles: number;
  failedFiles: number;
  currentFileName: string;
  logs: string[];
};

const quickFolders = [
  { label: "桌面", path: "C:/Users/Administrator/Desktop" },
  { label: "下载", path: "C:/Users/Administrator/Downloads" },
  { label: "文档", path: "C:/Users/Administrator/Documents" },
  { label: "微信文件", path: "C:/Users/Administrator/Documents/WeChat Files" },
];

const categoryOptions = ["合同资料", "发票票据", "报价资料", "方案文档", "数据报表", "图片素材", "待人工确认"];

const actionLabels: Record<OrganizeAction, string> = {
  copy: "复制到资料库",
  move: "移动到资料库",
  keep: "保持原位",
  skip: "暂不处理",
  rename: "重命名后归档",
};

const aiModeLabels: Record<AiMode, string> = {
  cloud: "云端 AI",
  local: "本地 AI",
  none: "基础规则",
};

const executionStages: Array<{ id: ExecutionStageId; title: string; percent: number }> = [
  { id: "preparing", title: "生成整理任务", percent: 8 },
  { id: "indexing", title: "建立文件索引", percent: 26 },
  { id: "copying", title: "复制 / 移动文件", percent: 58 },
  { id: "writing", title: "写入资料库记录", percent: 76 },
  { id: "search_index", title: "生成搜索索引", percent: 92 },
  { id: "done", title: "完成归档", percent: 100 },
];

function formatRisk(flags: string[]) {
  if (!flags.length) return "低风险";
  const labels: Record<string, string> = {
    project_directory: "项目目录",
    software_directory: "软件目录",
    executable_file: "可执行文件",
    privacy: "隐私敏感",
    duplicate_name: "重名风险",
    mock_fallback: "本地兜底",
  };
  return flags.map((flag) => labels[flag] || flag).join("、");
}

function riskTone(flags: string[]) {
  if (!flags.length) return "safe";

  const dangerFlags = ["privacy", "project_directory", "software_directory", "executable_file"];
  return flags.some((flag) => dangerFlags.includes(flag)) ? "danger" : "warning";
}

function currentModeLabel(aiMode: AiMode, source?: "api" | "fallback") {
  if (source === "fallback") {
    return "本地兜底 / 演示建议";
  }
  if (aiMode === "none") {
    return "基础规则预览";
  }
  if (aiMode === "local") {
    return "本地 AI";
  }
  return "真实接口";
}

function formatSize(size: number) {
  if (!size) return "--";
  const units = ["B", "KB", "MB", "GB"];
  let value = size;
  let index = 0;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index += 1;
  }
  return `${value.toFixed(value >= 100 || index === 0 ? 0 : 1)} ${units[index]}`;
}

function countSelected(suggestions: OrganizeSuggestion[]) {
  return suggestions.filter((suggestion) => suggestion.selected).length;
}

function countKeepOriginal(suggestions: OrganizeSuggestion[]) {
  return suggestions.filter((suggestion) => suggestion.suggestedAction === "keep" || suggestion.suggestedAction === "skip").length;
}

function stageFromProgress(progress: number) {
  let current = executionStages[0];
  for (const stage of executionStages) {
    if (progress >= stage.percent) {
      current = stage;
    }
  }
  return current;
}

function buildExecutionProgress(progress: number, suggestions: OrganizeSuggestion[], finalResult?: ExecuteOrganizeResult): ExecutionProgress {
  const normalizedProgress = Math.min(Math.max(progress, 0), 100);
  const stage = normalizedProgress >= 100 ? executionStages[executionStages.length - 1] : stageFromProgress(normalizedProgress);
  const total = Math.max(suggestions.length, finalResult?.records.length || 0, 1);
  const processedFiles = finalResult ? total : Math.min(total, Math.max(0, Math.round((normalizedProgress / 100) * total)));
  const skippedTarget =
    finalResult?.skipped ?? suggestions.filter((suggestion) => suggestion.suggestedAction === "skip" || suggestion.suggestedAction === "keep").length;
  const failedFiles = finalResult?.failed ?? 0;
  const skippedFiles = finalResult ? skippedTarget : Math.min(skippedTarget, Math.floor((processedFiles * skippedTarget) / total));
  const successFiles = finalResult ? finalResult.copied + finalResult.moved : Math.max(0, processedFiles - skippedFiles - failedFiles);
  const currentFileName = finalResult
    ? finalResult.records[0]?.fileName || "整理任务已完成"
    : suggestions[Math.max(0, Math.min(processedFiles - 1, suggestions.length - 1))]?.fileName || "准备整理任务";

  return {
    currentStage: stage.id,
    progress: normalizedProgress,
    processedFiles,
    totalFiles: total,
    successFiles,
    skippedFiles,
    failedFiles,
    currentFileName,
    logs: executionStages
      .filter((item) => item.percent <= normalizedProgress)
      .map((item) => `${item.title}${item.id === "done" ? "。" : "中..."}`),
  };
}

function createSimulatedExecuteResult(suggestions: OrganizeSuggestion[]): ExecuteOrganizeResult {
  const now = new Date().toISOString();
  const rollbackId = `frontend-simulated-rollback-${Date.now()}`;
  const records: OrganizeRecord[] = suggestions.map((suggestion, index) => {
    const skipped = suggestion.suggestedAction === "skip" || suggestion.suggestedAction === "keep";
    return {
      id: `frontend-simulated-record-${Date.now()}-${index + 1}`,
      fileName: suggestion.fileName,
      sourcePath: suggestion.sourcePath,
      targetPath: skipped ? suggestion.sourcePath : suggestion.targetPath,
      action: suggestion.suggestedAction,
      category: suggestion.suggestedCategory,
      status: skipped ? "skipped" : "success",
      rollbackId,
      createdAt: now,
      riskFlags: suggestion.riskFlags,
      summary: `${suggestion.fileName} 已按前端模拟流程归入 ${suggestion.suggestedCategory}。`,
      tags: [suggestion.suggestedCategory, "前端模拟"].filter(Boolean),
      fallback: true,
    };
  });

  return {
    jobId: `frontend-simulated-job-${Date.now()}`,
    status: "success",
    moved: records.filter((record) => record.status === "success" && record.action === "move").length,
    copied: records.filter((record) => record.status === "success" && record.action !== "move").length,
    skipped: records.filter((record) => record.status === "skipped").length,
    failed: 0,
    rollbackId,
    records,
    warnings: ["当前为前端模拟归档进度，没有调用真实后端归档接口，也没有移动真实文件。"],
    source: "fallback",
  };
}

export function RealOrganizeMvp() {
  const desktopBridgeReady = useDesktopShellAvailability();
  const [folderPath, setFolderPath] = useState("C:/Users/Administrator/Downloads");
  const [libraryPath, setLibraryPath] = useState("D:/gulidata-library");
  const [aiMode, setAiMode] = useState<AiMode>("none");
  const [stage, setStage] = useState<Stage>("select_directory");
  const [scanResult, setScanResult] = useState<ScanFolderResult | null>(null);
  const [suggestions, setSuggestions] = useState<OrganizeSuggestion[]>([]);
  const [executeResult, setExecuteResult] = useState<ExecuteOrganizeResult | null>(null);
  const [organizeExecutionStatus, setOrganizeExecutionStatus] = useState<OrganizeExecutionStatus>("idle");
  const [executionProgress, setExecutionProgress] = useState<ExecutionProgress | null>(null);
  const executionTimerRef = useRef<number | null>(null);
  const [selectedSuggestionId, setSelectedSuggestionId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [scanWarnings, setScanWarnings] = useState<string[]>([]);
  const [previewWarnings, setPreviewWarnings] = useState<string[]>([]);
  const [scanErrorMessage, setScanErrorMessage] = useState("");
  const [previewErrorMessage, setPreviewErrorMessage] = useState("");
  const [executeErrorMessage, setExecuteErrorMessage] = useState("");
  const [isScanning, setIsScanning] = useState(false);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isExecuting, setIsExecuting] = useState(false);
  const [isRollingBack, setIsRollingBack] = useState(false);

  const selectedSuggestion = useMemo(
    () => suggestions.find((suggestion) => suggestion.id === selectedSuggestionId) || suggestions[0] || null,
    [selectedSuggestionId, suggestions],
  );
  const selectedSuggestions = useMemo(
    () => suggestions.filter((suggestion) => suggestion.selected),
    [suggestions],
  );
  const riskCount = useMemo(
    () => suggestions.filter((suggestion) => suggestion.riskFlags.length > 0).length,
    [suggestions],
  );
  const scanRiskCount = useMemo(
    () => scanResult?.files.filter((file) => file.riskFlags.length > 0).length || 0,
    [scanResult?.files],
  );
  const summary = useMemo(
    () => ({
      scanned: scanResult?.stats.total || 0,
      selected: countSelected(suggestions),
      keepOriginal: countKeepOriginal(suggestions),
      riskCount,
      targetLibraryPath: libraryPath || "资料库",
      rollbackEnabled: true,
      fallback: scanResult?.source === "fallback" || previewWarnings.length > 0,
    }),
    [libraryPath, previewWarnings.length, riskCount, scanResult?.source, scanResult?.stats.total, suggestions],
  );
  const executionTime = executeResult?.records?.[0]?.createdAt || "";
  const modeText = currentModeLabel(aiMode, scanResult?.source);

  const clearExecutionTimer = () => {
    if (!executionTimerRef.current) return;
    window.clearInterval(executionTimerRef.current);
    executionTimerRef.current = null;
  };

  useEffect(() => {
    return () => {
      if (executionTimerRef.current) {
        window.clearInterval(executionTimerRef.current);
      }
    };
  }, []);

  const updateSuggestion = (id: string, patch: Partial<OrganizeSuggestion>) => {
    setSuggestions((current) =>
      current.map((suggestion) => {
        if (suggestion.id !== id) return suggestion;
        const next = { ...suggestion, ...patch };
        if (patch.suggestedCategory || patch.suggestedAction) {
          next.targetPath =
            next.suggestedAction === "skip" || next.suggestedAction === "keep"
              ? next.sourcePath
              : `${libraryPath}/${next.suggestedCategory}/${next.fileName}`;
        }
        return next;
      }),
    );
  };

  const choosePresetFolder = (path: string) => {
    setFolderPath(path);
    setNotice(`已选择目录：${formatShortPath(path, 52)}`);
  };

  const handlePickDirectory = async () => {
    const result = await chooseLocalDirectory();
    if (result.ok && result.path) {
      choosePresetFolder(result.path);
      return;
    }
    setNotice(result.message || "当前环境无法打开目录选择器，请手动粘贴路径。");
  };

  const handleScan = async () => {
    if (!folderPath.trim()) {
      setNotice("请先输入一个待整理目录。");
      return;
    }

    setIsScanning(true);
    setNotice("");
    setExecuteResult(null);
    setOrganizeExecutionStatus("idle");
    setExecutionProgress(null);
    setPreviewWarnings([]);
    setScanErrorMessage("");
    try {
      const result = await scanFolder({ path: folderPath, maxDepth: 3, includeHidden: false });
      setScanResult(result);
      setSuggestions([]);
      setSelectedSuggestionId(result.files[0]?.id || null);
      setStage("scan");
      setScanWarnings(result.warnings);
      setNotice(result.warnings[0] || `已扫描 ${result.stats.total} 个文件，下一步可以生成整理建议。`);
    } catch (error) {
      setScanResult(null);
      setSuggestions([]);
      setScanWarnings([]);
      setScanErrorMessage("扫描失败，请检查目录路径是否存在，或稍后重试。如果当前是 Web 环境，可先使用演示建议体验流程。");
      setNotice(error instanceof Error ? error.message : "扫描失败，请检查目录路径是否存在，或稍后重试。");
    } finally {
      setIsScanning(false);
    }
  };

  const handlePreview = async () => {
    if (!scanResult?.files.length) {
      setNotice("请先完成扫描，再生成整理建议。");
      return;
    }

    setIsPreviewing(true);
    setNotice("");
    setPreviewWarnings([]);
    setPreviewErrorMessage("");
    try {
      const result = await generateOrganizePreview({
        files: scanResult.files,
        libraryPath,
        archiveMode: "library",
        classificationScheme: "office",
        aiMode,
      });
      setSuggestions(result.suggestions);
      setSelectedSuggestionId(result.suggestions[0]?.id || null);
      setStage("preview");
      setExecuteResult(null);
      setOrganizeExecutionStatus("idle");
      setExecutionProgress(null);
      setPreviewWarnings(result.warnings);
      setNotice(result.warnings[0] || "已生成整理预览。当前只是预览，不会移动文件。");
    } catch (error) {
      setSuggestions([]);
      setPreviewWarnings([]);
      setPreviewErrorMessage("生成建议失败，请稍后重试。当前只是预览，不会移动文件。");
      setNotice(error instanceof Error ? error.message : "生成建议失败，请稍后重试。");
    } finally {
      setIsPreviewing(false);
    }
  };

  const handleExecute = () => {
    if (!selectedSuggestions.length) {
      setNotice("请至少勾选一条建议，再执行整理。");
      return;
    }
    if (organizeExecutionStatus === "executing" || executionTimerRef.current) {
      setNotice("整理正在执行，请等待当前进度完成。");
      return;
    }

    setIsExecuting(true);
    setNotice("");
    setExecuteErrorMessage("");
    setExecuteResult(null);
    setOrganizeExecutionStatus("executing");
    setStage("confirm");
    setExecutionProgress(buildExecutionProgress(0, selectedSuggestions));

    let progress = 0;
    executionTimerRef.current = window.setInterval(() => {
      progress = Math.min(100, progress + 10);

      if (progress < 100) {
        setExecutionProgress(buildExecutionProgress(progress, selectedSuggestions));
        return;
      }

      clearExecutionTimer();
      const result = createSimulatedExecuteResult(selectedSuggestions);
      setExecutionProgress(buildExecutionProgress(100, selectedSuggestions, result));
      saveOrganizeExecution(result);
      setExecuteResult(result);
      setOrganizeExecutionStatus("completed");
      setStage("done");
      setIsExecuting(false);
      setNotice("前端模拟归档已完成，记录已写入本地资料库，可进入资料库验收。");
    }, 600);
  };

  const handleSaveSuggestionOnly = () => {
    setStage(scanResult?.files.length ? "preview" : "scan");
    setNotice("已暂存当前建议，但没有执行归档。你可以继续调整分类后再确认。");
  };

  const handleCancelConfirm = () => {
    setStage(scanResult?.files.length ? "preview" : "scan");
    setNotice("已取消本次确认，仍可继续查看或修改建议。");
  };

  const handleRollback = async () => {
    if (!executeResult?.rollbackId) {
      setNotice("当前没有可回滚的整理记录。");
      return;
    }

    setIsRollingBack(true);
    setNotice("");
    try {
      const result = await rollbackOrganize({ rollbackId: executeResult.rollbackId });
      if (result.ok) {
        setNotice(result.warning || "已完成回滚处理。");
        setExecuteResult(null);
        setOrganizeExecutionStatus("idle");
        setExecutionProgress(null);
        setStage("preview");
      } else {
        setNotice(result.warning || "回滚失败。");
      }
    } finally {
      setIsRollingBack(false);
    }
  };

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <section className="rounded-panel border border-slate-200/80 bg-white/90 px-6 py-6 shadow-soft">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1">
            <p className="mb-2 flex items-center gap-2 text-xs font-medium text-indigo-500">
              <Sparkles className="h-4 w-4" />
              真实整理闭环
            </p>
            <h1 className="text-[28px] font-semibold tracking-tight text-slate-950">整理工作台</h1>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">
              先选择一个文件夹，系统会扫描文件并生成整理建议。确认前不会移动任何文件。
            </p>
            <StatusBadgeGroup className="mt-4">
              <StatusBadge variant="safe">安全模式：确认后才归档</StatusBadge>
              <StatusBadge variant="safe">回滚记录：已开启</StatusBadge>
              <StatusBadge variant={summary.fallback ? "warning" : "mode"}>当前模式：{modeText}</StatusBadge>
              <StatusBadge variant="muted">资料库路径：{formatShortPath(summary.targetLibraryPath, 34)}</StatusBadge>
            </StatusBadgeGroup>
          </div>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row lg:justify-end">
            <Button asChild className="rounded-xl bg-indigo-600 text-white hover:bg-indigo-500">
              <Link href="#organize-directory">
                <FolderOpen className="mr-2 h-4 w-4" />
                继续整理
              </Link>
            </Button>
            <Button asChild variant="outline" className="rounded-xl border-slate-200 bg-white">
              <Link href="/assets">查看资料库</Link>
            </Button>
          </div>
        </div>
      </section>

      <SectionCard title="任务进度" description="这条进度线表示整理任务，不是首次引导。">
        <TaskProgressBar currentStep={stage} />
      </SectionCard>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-5">
          <SectionCard
            id="organize-directory"
            title="第一步：选择要整理的文件夹"
            description="可以先从下载、桌面、微信文件夹开始整理。第一次建议先选择一个文件较少的目录试用。"
          >
            <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <label className="space-y-2">
                <span className="text-sm font-medium text-slate-700">待整理目录</span>
                <input
                  value={folderPath}
                  onChange={(event) => setFolderPath(event.target.value)}
                  className="h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm outline-none focus:border-indigo-400"
                  placeholder="例如 C:/Users/Administrator/Downloads"
                />
              </label>
              <label className="space-y-2">
                <span className="text-sm font-medium text-slate-700">目标资料库路径</span>
                <input
                  value={libraryPath}
                  onChange={(event) => setLibraryPath(event.target.value)}
                  className="h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm outline-none focus:border-indigo-400"
                  placeholder="例如 D:/gulidata-library"
                />
              </label>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {quickFolders.map((folder) => (
                <Button
                  key={folder.label}
                  variant="outline"
                  onClick={() => choosePresetFolder(folder.path)}
                  className="rounded-xl border-slate-200 bg-white"
                >
                  {folder.label}
                </Button>
              ))}
              <Button
                variant="outline"
                onClick={handlePickDirectory}
                disabled={!desktopBridgeReady}
                className="rounded-xl border-slate-200 bg-white disabled:opacity-50"
              >
                选择本机目录
              </Button>
              <Button onClick={handleScan} disabled={!folderPath.trim() || isScanning} className="rounded-xl bg-indigo-600 text-white hover:bg-indigo-500">
                {isScanning ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileSearch className="mr-2 h-4 w-4" />}
                开始扫描
              </Button>
            </div>
            <p className="mt-4 text-xs text-slate-500">扫描深度：默认 3 层，优先保证首次整理更快更稳。</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {(Object.keys(aiModeLabels) as AiMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setAiMode(mode)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-xs font-medium transition",
                    aiMode === mode ? "border-indigo-300 bg-indigo-50 text-indigo-700" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300",
                  )}
                >
                  {aiModeLabels[mode]}
                </button>
              ))}
            </div>
          </SectionCard>

          <SectionCard
            title="第二步：扫描结果"
            description="扫描只会读取文件名、类型、路径和修改时间，不会移动、删除或修改任何文件。"
            action={
              <Button
                onClick={handlePreview}
                disabled={!scanResult?.files.length || isPreviewing}
                className="rounded-xl bg-indigo-600 text-white hover:bg-indigo-500"
              >
                {isPreviewing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                生成整理建议
              </Button>
            }
          >
            {scanErrorMessage ? (
              <div className="mb-4 rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-800">
                {scanErrorMessage}
              </div>
            ) : null}
            {!scanResult ? (
              <EmptyState
                title="还没有扫描结果"
                description="选择文件夹后，点击“开始扫描”查看整理建议。"
                action={
                  <Button
                    onClick={handleScan}
                    disabled={!folderPath.trim() || isScanning}
                    className="rounded-xl bg-indigo-600 text-white hover:bg-indigo-500"
                  >
                    开始扫描
                  </Button>
                }
              />
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <MiniStat label="总文件数" value={scanResult.stats.total} />
                  <MiniStat label="文档" value={scanResult.stats.documents} />
                  <MiniStat label="图片" value={scanResult.stats.images} />
                  <MiniStat label="表格" value={scanResult.stats.spreadsheets} />
                  <MiniStat label="压缩包" value={scanResult.stats.archives} />
                  <MiniStat label="其他" value={scanResult.stats.others} />
                  <MiniStat label="风险项" value={scanRiskCount} />
                </div>
                <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
                  <p className="text-sm font-medium text-slate-900">扫描风险提示</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <RiskBadge type="project" level="medium" />
                    <RiskBadge type="software" level="medium" />
                    <RiskBadge type="privacy" level="high" />
                    <RiskBadge type="duplicate" level="medium" />
                  </div>
                </div>
                {scanWarnings.length ? (
                  <div className="mt-4 rounded-2xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                    {scanWarnings[0]}
                  </div>
                ) : null}
              </>
            )}
            {scanResult?.files.length ? (
              <div className="mt-4 max-h-[280px] overflow-auto rounded-2xl border border-slate-200">
                <div className="mb-2 px-1 text-xs text-slate-500">可左右滑动查看更多字段</div>
                <table className="w-full min-w-[860px] text-left text-sm">
                  <thead>
                    <tr className="bg-slate-50 text-xs text-slate-500">
                      <th className="px-3 py-3">文件名</th>
                      <th className="px-3 py-3">当前目录</th>
                      <th className="px-3 py-3">类型</th>
                      <th className="px-3 py-3">大小</th>
                      <th className="px-3 py-3">风险提示</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {scanResult.files.map((file) => (
                      <tr
                        key={file.id}
                        onClick={() => setSelectedSuggestionId(file.id)}
                        className={cn("cursor-pointer hover:bg-slate-50", selectedSuggestionId === file.id ? "bg-indigo-50/50" : "")}
                      >
                        <td className="px-3 py-3 font-medium text-slate-950">{file.name}</td>
                        <td className="max-w-[280px] truncate px-3 py-3 text-slate-500">{file.directory}</td>
                        <td className="px-3 py-3 text-slate-600">{file.type}</td>
                        <td className="px-3 py-3 text-slate-600">{formatSize(file.size)}</td>
                        <td className="px-3 py-3">
                          <RiskBadge level={riskTone(file.riskFlags) === "danger" ? "high" : file.riskFlags.length ? "medium" : "low"}>
                            {formatRisk(file.riskFlags)}
                          </RiskBadge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </SectionCard>

          <SectionCard
            title="第三步：查看整理建议"
            description="下面是系统生成的整理建议，你可以勾选、修改分类、保持原位或暂不处理。"
          >
            {previewErrorMessage ? (
              <div className="mb-4 rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-800">
                {previewErrorMessage}
              </div>
            ) : null}
            {!suggestions.length ? (
              <EmptyState
                title="还没有整理建议"
                description="扫描完成后点击“生成整理建议”，这里会用表格展示分类、动作、目标位置和风险提示。"
                action={
                  <Button
                    onClick={handlePreview}
                    disabled={!scanResult?.files.length || isPreviewing}
                    className="rounded-xl bg-indigo-600 text-white hover:bg-indigo-500"
                  >
                    生成整理建议
                  </Button>
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <div className="mb-2 px-1 text-xs text-slate-500">可左右滑动查看更多字段</div>
                <table className="w-full min-w-[1380px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                      <th className="px-3 py-3">选</th>
                      <th className="px-3 py-3">文件名</th>
                      <th className="px-3 py-3">当前目录</th>
                      <th className="px-3 py-3">建议分类</th>
                      <th className="px-3 py-3">建议操作</th>
                      <th className="px-3 py-3">目标位置</th>
                      <th className="px-3 py-3">可信度</th>
                      <th className="px-3 py-3">风险提示</th>
                      <th className="px-3 py-3">操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {suggestions.map((suggestion) => (
                      <tr
                        key={suggestion.id}
                        onClick={() => setSelectedSuggestionId(suggestion.id)}
                        className={cn("cursor-pointer transition hover:bg-slate-50", selectedSuggestion?.id === suggestion.id ? "bg-indigo-50/40" : "")}
                      >
                        <td className="px-3 py-3">
                          <input
                            type="checkbox"
                            checked={suggestion.selected}
                            onChange={(event) => updateSuggestion(suggestion.id, { selected: event.target.checked })}
                            className="h-4 w-4 rounded border-slate-300"
                            aria-label={`选择 ${suggestion.fileName}`}
                          />
                        </td>
                        <td className="max-w-[200px] truncate px-3 py-3 font-medium text-slate-950">{suggestion.fileName}</td>
                        <td className="max-w-[240px] truncate px-3 py-3 text-slate-500">{suggestion.currentDirectory}</td>
                        <td className="px-3 py-3">
                          <select
                            value={suggestion.suggestedCategory}
                            onClick={(event) => event.stopPropagation()}
                            onChange={(event) => updateSuggestion(suggestion.id, { suggestedCategory: event.target.value })}
                            className="h-9 rounded-xl border border-slate-200 bg-white px-2 text-xs"
                            aria-label="修改建议分类"
                          >
                            {categoryOptions.map((category) => (
                              <option key={category} value={category}>
                                {category}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-3 py-3">
                          <select
                            value={suggestion.suggestedAction}
                            onClick={(event) => event.stopPropagation()}
                            onChange={(event) => updateSuggestion(suggestion.id, { suggestedAction: event.target.value as OrganizeAction })}
                            className="h-9 rounded-xl border border-slate-200 bg-white px-2 text-xs"
                            aria-label="修改建议操作"
                          >
                            {Object.entries(actionLabels).map(([value, label]) => (
                              <option key={value} value={value}>
                                {label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="max-w-[280px] truncate px-3 py-3 text-slate-500">{suggestion.targetPath}</td>
                        <td className="px-3 py-3">
                          <Badge
                            className={cn(
                              "rounded-full hover:bg-emerald-50",
                              suggestion.confidence >= 85
                                ? "bg-emerald-50 text-emerald-700"
                                : suggestion.confidence >= 65
                                  ? "bg-indigo-50 text-indigo-700"
                                  : "bg-slate-100 text-slate-600",
                            )}
                          >
                            {suggestion.confidence}%
                          </Badge>
                        </td>
                        <td className="px-3 py-3">
                          <RiskBadge level={riskTone(suggestion.riskFlags) === "danger" ? "high" : suggestion.riskFlags.length ? "medium" : "low"}>
                            {formatRisk(suggestion.riskFlags)}
                          </RiskBadge>
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex flex-wrap gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={(event) => {
                                event.stopPropagation();
                                updateSuggestion(suggestion.id, { selected: true });
                              }}
                              className="rounded-xl border-slate-200 bg-white"
                            >
                              接受建议
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={(event) => {
                                event.stopPropagation();
                                updateSuggestion(suggestion.id, { selected: false, suggestedAction: "keep" });
                              }}
                              className="rounded-xl border-slate-200 bg-white"
                            >
                              保持原位
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={(event) => {
                                event.stopPropagation();
                                updateSuggestion(suggestion.id, { selected: false, suggestedAction: "skip" });
                              }}
                              className="rounded-xl border-slate-200 bg-white"
                            >
                              暂不处理
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={(event) => {
                                event.stopPropagation();
                                setSelectedSuggestionId(suggestion.id);
                              }}
                              className="rounded-xl border-slate-200 bg-white"
                            >
                              查看详情
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={(event) => {
                                event.stopPropagation();
                                setSelectedSuggestionId(suggestion.id);
                              }}
                              className="rounded-xl border-slate-200 bg-white"
                            >
                              修改分类
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </div>

        <aside className="sticky top-4 grid h-fit gap-5">
          <SectionCard title="第四步：确认归档">
            <div className="space-y-3">
              <MiniStat label="本次扫描" value={summary.scanned} />
              <MiniStat label="已勾选" value={summary.selected} />
              <MiniStat label="保持原位" value={summary.keepOriginal} />
              <MiniStat label="风险项" value={summary.riskCount} />
              <MiniStat label="目标资料库路径" value={summary.targetLibraryPath} />
              <MiniStat label="回滚记录" value={summary.rollbackEnabled ? "已开启" : "未开启"} />
              <div className="rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-4 text-sm leading-6 text-emerald-800">
                <p className="flex items-center gap-2 font-semibold">
                  <ShieldCheck className="h-4 w-4" />
                  安全边界
                </p>
                <p className="mt-2">当前只是预览，不会自动移动文件。点击确认后，系统才会按照你勾选的建议进行归档，并生成整理记录。</p>
                <p>默认不删除原文件，移动、复制、重命名前会生成整理记录。</p>
                <p>已开启回滚记录，可查看整理历史。</p>
                <SafetyNotice
                  compact
                  variant="soft"
                  className="mt-3"
                  title="安全提示"
                  items={[
                    "当前只是预览，不会移动文件。",
                    "确认后才会归档。",
                    "默认不删除原文件。",
                    "移动、复制、重命名前会生成整理记录。",
                    "已开启回滚记录，可查看整理历史。",
                  ]}
                />
                {summary.fallback ? <FallbackNotice scene="organize" compact className="mt-3" /> : null}
              </div>
              {executeErrorMessage ? (
                <div className="rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-800">
                  {executeErrorMessage}
                </div>
              ) : null}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Button
                  onClick={handleExecute}
                  disabled={!suggestions.length || !selectedSuggestions.length || isExecuting}
                  className="rounded-xl bg-indigo-600 text-white hover:bg-indigo-500 sm:col-span-2"
                >
                  {isExecuting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
                  {isExecuting ? "正在归档入库..." : "开始归档入库"}
                </Button>
                <Button variant="outline" onClick={handleSaveSuggestionOnly} className="rounded-xl border-slate-200 bg-white">
                  仅保存建议
                </Button>
                <Button variant="outline" onClick={handleCancelConfirm} className="rounded-xl border-slate-200 bg-white">
                  取消
                </Button>
              </div>
            </div>
          </SectionCard>

          {notice ? (
            <div className="rounded-panel border border-blue-100 bg-blue-50 px-5 py-4 text-sm leading-6 text-blue-800 shadow-soft">
              {notice}
            </div>
          ) : null}

          <SectionCard title="当前选中详情">
            {!selectedSuggestion ? (
              <EmptyState
                title="请选择一条建议"
                description="选中后可以查看建议分类、目标位置、风险提示和可执行动作。"
                action={
                  <Button
                    variant="outline"
                    className="rounded-xl border-slate-200 bg-white"
                    onClick={handlePreview}
                    disabled={!scanResult?.files.length || isPreviewing}
                  >
                    生成整理建议
                  </Button>
                }
              />
            ) : (
              <div className="space-y-4 text-sm text-slate-600">
                <div className="rounded-2xl bg-slate-50 px-4 py-4">
                  <p className="text-xs text-slate-500">文件名</p>
                  <p className="mt-1 font-semibold text-slate-950">{selectedSuggestion.fileName}</p>
                  <p className="mt-2 text-xs text-slate-500">{formatShortPath(selectedSuggestion.sourcePath, 52)}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4">
                  <p className="text-xs text-slate-500">建议分类</p>
                  <p className="mt-1 font-semibold text-slate-950">{selectedSuggestion.suggestedCategory}</p>
                  <p className="mt-2 text-xs leading-5 text-slate-500">{selectedSuggestion.reason}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4">
                  <p className="text-xs text-slate-500">目标位置</p>
                  <p className="mt-1 font-semibold text-slate-950">{selectedSuggestion.targetPath}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4">
                  <p className="text-xs text-slate-500">风险提示</p>
                  <p
                    className={cn(
                      "mt-1 font-semibold",
                      riskTone(selectedSuggestion.riskFlags) === "danger"
                        ? "text-red-700"
                        : selectedSuggestion.riskFlags.length
                          ? "text-amber-700"
                          : "text-emerald-700",
                    )}
                  >
                    {formatRisk(selectedSuggestion.riskFlags)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    className="rounded-xl border-slate-200 bg-white"
                    onClick={() => updateSuggestion(selectedSuggestion.id, { selected: true })}
                  >
                    接受建议
                  </Button>
                  <Button
                    variant="outline"
                    className="rounded-xl border-slate-200 bg-white"
                    onClick={() => updateSuggestion(selectedSuggestion.id, { selected: false, suggestedAction: "keep" })}
                  >
                    保持原位
                  </Button>
                  <Button
                    variant="outline"
                    className="rounded-xl border-slate-200 bg-white"
                    onClick={() => updateSuggestion(selectedSuggestion.id, { selected: false, suggestedAction: "skip" })}
                  >
                    暂不处理
                  </Button>
                </div>
              </div>
            )}
          </SectionCard>

          {executionProgress ? <ExecutionProgressPanel progress={executionProgress} /> : null}

          {executeResult ? (
            <SectionCard title="整理完成，资料已进入资料库">
              <div className="space-y-3 text-sm text-slate-600">
                <p className="font-medium text-slate-950">
                  {executeResult.source === "fallback" ? "本地兜底记录已生成" : "整理任务已完成"}
                </p>
                <p>
                  已整理 {executeResult.copied + executeResult.moved} 个，跳过 {executeResult.skipped} 个，失败 {executeResult.failed} 个。
                </p>
                <p>回滚记录 ID：{executeResult.rollbackId || "已开启回滚记录"}</p>
                {executionTime ? <p>整理时间：{new Date(executionTime).toLocaleString()}</p> : null}
                {executeResult.source === "fallback" ? (
                  <p className="flex gap-2 rounded-2xl border border-amber-100 bg-amber-50 px-3 py-3 text-amber-800">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    当前是本地兜底执行记录，没有移动、复制或重命名真实文件。
                  </p>
                ) : null}
                <p>整理完成后，你可以在资料库中查看文件，也可以直接用自然语言搜索资料。</p>
                <div className="grid gap-2">
                  <Button asChild className="w-full rounded-xl bg-slate-950 text-white hover:bg-slate-900">
                    <Link href="/assets">进入资料库</Link>
                  </Button>
                  <Button asChild variant="outline" className="w-full rounded-xl border-slate-200 bg-white">
                    <Link href="/organize?tab=workbench">处理待确认文件</Link>
                  </Button>
                  <Button asChild variant="outline" className="w-full rounded-xl border-slate-200 bg-white">
                    <Link href="/history">查看整理记录</Link>
                  </Button>
                  <Button asChild variant="outline" className="w-full rounded-xl border-slate-200 bg-white">
                    <Link href="/search">进入 AI 搜索</Link>
                  </Button>
                  <Link href="/auto-archive">
                    <Button variant="outline" className="w-full rounded-xl border-slate-200 bg-white">
                      生成自动规则
                    </Button>
                  </Link>
                  <Button variant="outline" onClick={handleRollback} disabled={isRollingBack || !executeResult.rollbackId} className="w-full rounded-xl border-slate-200 bg-white">
                    {isRollingBack ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />}
                    回滚本次整理
                  </Button>
                </div>
              </div>
            </SectionCard>
          ) : null}

          <SectionCard title="下一步">
            <div className="space-y-2 text-sm text-slate-600">
              <p>1. 扫描完成后先生成预览。</p>
              <p>2. 勾选需要处理的文件并调整分类。</p>
              <p>3. 确认后才会生成整理记录和回滚提示。</p>
              <p>4. 整理结果会同步到资料库、首页和自动规则建议。</p>
            </div>
          </SectionCard>
        </aside>
      </section>
    </div>
  );
}

function ExecutionProgressPanel({ progress }: { progress: ExecutionProgress }) {
  const currentIndex = executionStages.findIndex((stage) => stage.id === progress.currentStage);

  return (
    <SectionCard title="第五步：归档进度" description="点击开始归档入库后，系统会先显示执行过程，再展示完成结果。">
      <div className="space-y-4 text-sm text-slate-600">
        <div className="rounded-2xl border border-indigo-100 bg-indigo-50 px-4 py-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-xs text-indigo-600">当前阶段</p>
              <p className="mt-1 font-semibold text-slate-950">
                {executionStages[currentIndex]?.title || "准备整理任务"}
              </p>
            </div>
            <p className="text-2xl font-semibold text-slate-950">{progress.progress}%</p>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-white">
            <div className="h-full rounded-full bg-indigo-600 transition-all" style={{ width: `${progress.progress}%` }} />
          </div>
        </div>

        <div className="space-y-2">
          {executionStages.map((stage, index) => {
            const active = stage.id === progress.currentStage;
            const done = index < currentIndex || progress.currentStage === "done";
            return (
              <div
                key={stage.id}
                className={cn(
                  "flex items-center gap-3 rounded-2xl border px-3 py-3",
                  active
                    ? "border-indigo-200 bg-indigo-50 text-indigo-800"
                    : done
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-slate-200 bg-slate-50 text-slate-500",
                )}
              >
                <span
                  className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                    active ? "bg-indigo-600 text-white" : done ? "bg-emerald-600 text-white" : "bg-white text-slate-400",
                  )}
                >
                  {done ? <CheckCircle2 className="h-4 w-4" /> : index + 1}
                </span>
                <span className="min-w-0 flex-1">{stage.title}</span>
              </div>
            );
          })}
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <MiniStat label="已处理" value={`${progress.processedFiles} / ${progress.totalFiles}`} />
          <MiniStat label="成功" value={progress.successFiles} />
          <MiniStat label="跳过" value={progress.skippedFiles} />
          <MiniStat label="失败" value={progress.failedFiles} />
          <MiniStat label="当前文件名" value={progress.currentFileName} />
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4">
          <p className="font-semibold text-slate-950">最近日志</p>
          <div className="mt-3 space-y-2">
            {progress.logs.slice(-5).map((log) => (
              <div key={log} className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
                {log}
              </div>
            ))}
          </div>
        </div>
      </div>
    </SectionCard>
  );
}

function MiniStat({ label, value }: { label: string; value: number | string }) {
  const isNumeric = typeof value === "number";
  return (
    <div className="min-w-0 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
      <p className="text-xs text-slate-500">{label}</p>
      <p className={cn("mt-1 break-words font-semibold text-slate-950", isNumeric ? "text-2xl leading-none" : "text-sm")}>{value}</p>
    </div>
  );
}
