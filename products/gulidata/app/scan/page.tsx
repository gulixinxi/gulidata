"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  FolderOpen,
  FolderPlus,
  Loader2,
  ScanSearch,
  Settings2,
  ShieldCheck,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/system/empty-state";
import { PageShell } from "@/components/system/page-shell";
import { useScanFiles, useScanProgress } from "@/lib/api/files";
import { useSettings, useUpdateSettings } from "@/lib/api/settings";
import { formatShortPath } from "@/lib/display/path";
import { chooseLocalDirectory, useDesktopEnvironment, useDesktopShellAvailability } from "@/lib/runtime/local-shell";

interface PathEntry {
  id: string;
  value: string;
}

const scanSteps = [
  { title: "选择资料来源", description: "添加临时目录或长期整理目录。" },
  { title: "设置扫描范围", description: "默认递归读取文件信息，不计算重型内容。" },
  { title: "开始扫描", description: "只生成待整理清单，不移动原文件。" },
  { title: "查看扫描结果", description: "进入待整理工作台人工确认。" },
];

const aiStatuses = [
  "正在建立文件清单...",
  "正在识别文件类型与基础标签...",
  "正在生成待整理清单...",
  "正在准备进入待整理工作台...",
] as const;

function scanStateLabel({
  activePaths,
  isScanning,
  completed,
  failed,
}: {
  activePaths: string[];
  isScanning: boolean;
  completed: boolean;
  failed: boolean;
}) {
  if (failed) return "扫描失败";
  if (completed) return "扫描完成";
  if (isScanning) return "扫描中";
  if (activePaths.length) return "等待扫描";
  return "未选择目录";
}

export default function ScanPage() {
  const [paths, setPaths] = useState<PathEntry[]>([]);
  const [manualPath, setManualPath] = useState("");
  const [pathMessage, setPathMessage] = useState("");
  const [statusIndex, setStatusIndex] = useState(0);
  const [isScanning, setIsScanning] = useState(false);
  const [recursive, setRecursive] = useState(true);
  const [scanMode, setScanMode] = useState<"temporary" | "longterm">("temporary");

  const { data: settings } = useSettings();
  const updateSettings = useUpdateSettings();
  const scanMutation = useScanFiles();
  const desktopBridgeReady = useDesktopShellAvailability();
  const { environment: desktopEnvironment } = useDesktopEnvironment();
  const taskId = scanMutation.data?.data?.task_id || null;
  const { data: progress } = useScanProgress(taskId);

  const activePaths = useMemo(
    () =>
      paths
        .map((item) => item.value.trim())
        .filter((value, index, arr) => value && arr.indexOf(value) === index),
    [paths],
  );

  const recommendedScanCandidates = useMemo(
    () =>
      (desktopEnvironment?.defaultScanCandidates || [])
        .filter((candidate) => candidate.recommended && candidate.exists)
        .filter((candidate) => !activePaths.includes(candidate.path))
        .slice(0, 4),
    [activePaths, desktopEnvironment?.defaultScanCandidates],
  );

  useEffect(() => {
    if (!settings) return;
    setPaths(settings.scan_paths.map((value, index) => ({ id: `saved-${index}-${value}`, value })));
  }, [settings]);

  useEffect(() => {
    if (!isScanning) return;
    const timer = window.setInterval(() => {
      setStatusIndex((prev) => (prev + 1) % aiStatuses.length);
    }, 1600);
    return () => window.clearInterval(timer);
  }, [isScanning]);

  useEffect(() => {
    if (progress?.status === "completed") {
      setIsScanning(false);
    }
  }, [progress?.status]);

  const completed = progress?.status === "completed" || (progress?.progress || 0) >= 100;
  const failed = scanMutation.isError;
  const statusLabel = scanStateLabel({ activePaths, isScanning, completed, failed });
  const currentStepIndex = !activePaths.length ? 0 : isScanning ? 2 : completed ? 3 : 1;

  const savePaths = (nextPaths: string[]) => {
    updateSettings.mutate({
      scan_paths: nextPaths,
      workspace_settings: settings
        ? {
            ...settings.workspace_settings,
            scan_paths: nextPaths,
          }
        : undefined,
    });
  };

  const addPath = (path: string) => {
    const normalized = path.trim().replace(/^"|"$/g, "");
    if (!normalized) {
      setPathMessage("请先选择或粘贴一个有效的本机文件夹路径。");
      return false;
    }
    if (activePaths.includes(normalized)) {
      setPathMessage("这个目录已经在扫描列表中，无需重复添加。");
      return false;
    }
    const nextPaths = [...activePaths, normalized];
    setPaths(nextPaths.map((value, index) => ({ id: `${Date.now()}-${index}`, value })));
    savePaths(nextPaths);
    setPathMessage(`已添加扫描目录：${formatShortPath(normalized, 48)}`);
    return true;
  };

  const addManualPath = () => {
    if (addPath(manualPath)) setManualPath("");
  };

  const addPathViaDialog = async () => {
    const result = await chooseLocalDirectory();
    if (result.ok && result.path) {
      addPath(result.path);
      return;
    }
    setPathMessage(result.message || "当前环境无法打开目录选择器，请手动粘贴路径。");
  };

  const removePath = (id: string) => {
    const nextPaths = paths.filter((item) => item.id !== id).map((item) => item.value);
    setPaths(nextPaths.map((value, index) => ({ id: `${Date.now()}-${index}`, value })));
    savePaths(nextPaths);
  };

  const handleScan = () => {
    if (!activePaths.length) {
      setPathMessage("请先添加至少一个扫描目录。");
      return;
    }
    setIsScanning(true);
    scanMutation.mutate({
      paths: activePaths,
      recursive,
      calculate_hash: false,
      embed: false,
    });
  };

  return (
    <PageShell>
      <div className="flex min-w-0 flex-col gap-5 pb-6">
        <section className="rounded-panel border border-slate-200/80 bg-white/90 px-6 py-5 shadow-soft">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="mb-2 flex items-center gap-2 text-sm font-medium text-indigo-500">
                <ScanSearch className="h-4 w-4" />
                扫描入口
              </p>
              <h1 className="text-[30px] font-semibold tracking-tight text-slate-950">
                选择目录，生成待整理清单
              </h1>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">
                扫描会读取文件名、路径、类型和基础信息，结果进入待整理工作台。只有你确认后，系统才会索引、复制或移动文件。
              </p>
            </div>
            <Badge className="rounded-full bg-indigo-50 px-3 py-1 text-indigo-700 hover:bg-indigo-50">
              {statusLabel}
            </Badge>
          </div>
        </section>

        <section className="grid gap-3 xl:grid-cols-4">
          {scanSteps.map((step, index) => (
            <div
              key={step.title}
              className={`rounded-2xl border px-4 py-4 ${
                index === currentStepIndex
                  ? "border-indigo-300 bg-indigo-50 ring-2 ring-indigo-100"
                  : index < currentStepIndex
                    ? "border-emerald-200 bg-emerald-50"
                    : "border-slate-200 bg-white"
              }`}
            >
              <div className="flex items-start gap-3">
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                  index <= currentStepIndex ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-500"
                }`}>
                  {index + 1}
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-950">{step.title}</p>
                  <p className="mt-1 text-xs leading-5 text-slate-500">{step.description}</p>
                </div>
              </div>
            </div>
          ))}
        </section>

        <section className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="flex min-w-0 flex-col gap-5">
            <section className="rounded-panel border border-slate-200/80 bg-white/90 px-6 py-5 shadow-soft">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold text-slate-950">选择资料来源</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {desktopBridgeReady ? "桌面端可以直接选择文件夹；Web 降级模式可以粘贴本机绝对路径。" : "当前为 Web 降级模式，请手动粘贴本机绝对路径。"}
                  </p>
                </div>
                <Button onClick={addPathViaDialog} className="gap-2 rounded-xl bg-slate-900 text-white hover:bg-slate-800">
                  <FolderPlus className="h-4 w-4" />
                  添加扫描目录
                </Button>
              </div>

              <div className="mt-5 grid gap-3 md:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setScanMode("temporary")}
                  className={`rounded-2xl border px-4 py-4 text-left ${
                    scanMode === "temporary" ? "border-indigo-300 bg-indigo-50" : "border-slate-200 bg-slate-50"
                  }`}
                >
                  <p className="text-sm font-semibold text-slate-950">临时整理</p>
                  <p className="mt-1 text-xs leading-5 text-slate-500">手动选择一个目录，扫描一次。</p>
                </button>
                <button
                  type="button"
                  onClick={() => setScanMode("longterm")}
                  className={`rounded-2xl border px-4 py-4 text-left ${
                    scanMode === "longterm" ? "border-indigo-300 bg-indigo-50" : "border-slate-200 bg-slate-50"
                  }`}
                >
                  <p className="text-sm font-semibold text-slate-950">长期整理目录</p>
                  <p className="mt-1 text-xs leading-5 text-slate-500">持续关注桌面、下载、微信文件等固定目录。</p>
                </button>
              </div>

              {recommendedScanCandidates.length ? (
                <div className="mt-5">
                  <p className="mb-2 text-xs font-medium text-slate-500">推荐资料入口</p>
                  <div className="grid gap-2 md:grid-cols-2">
                    {recommendedScanCandidates.map((candidate) => (
                      <button
                        key={candidate.path}
                        onClick={() => addPath(candidate.path)}
                        className="flex min-w-0 items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-left transition hover:border-indigo-200 hover:bg-indigo-50/60"
                      >
                        <FolderPlus className="h-4 w-4 shrink-0 text-indigo-500" />
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium text-slate-900">{candidate.label}</span>
                          <span className="block truncate text-xs text-slate-500">{formatShortPath(candidate.path, 40)}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-3">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-slate-500">手动添加路径</span>
                  <span className="text-xs text-slate-400">例如桌面、下载、项目资料目录</span>
                </div>
                <div className="flex flex-col gap-3 md:flex-row">
                  <input
                    value={manualPath}
                    onChange={(event) => setManualPath(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") addManualPath();
                    }}
                    placeholder="粘贴本机文件夹绝对路径"
                    className="min-w-0 flex-1 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-indigo-400"
                  />
                  <Button
                    onClick={addManualPath}
                    disabled={!manualPath.trim()}
                    variant="outline"
                    className="rounded-xl border-slate-200 bg-white px-5 disabled:opacity-50"
                  >
                    添加路径
                  </Button>
                </div>
              </div>

              {pathMessage ? (
                <p className="mt-3 rounded-xl bg-blue-50 px-3 py-2 text-xs text-blue-700">{pathMessage}</p>
              ) : null}

              <div className="mt-5 space-y-3">
                <AnimatePresence initial={false}>
                  {paths.map((entry) => (
                    <motion.div
                      key={entry.id}
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3"
                    >
                      <div className="rounded-xl bg-blue-50 p-2 text-blue-500">
                        <FolderOpen className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p title={entry.value} className="truncate text-sm font-medium text-slate-900">
                          {formatShortPath(entry.value)}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          已选择目录，状态：已选择目录
                        </p>
                      </div>
                      <button
                        onClick={() => removePath(entry.id)}
                        className="rounded-xl p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-500"
                        aria-label="移除目录"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </motion.div>
                  ))}
                </AnimatePresence>
                {!paths.length ? (
                  <EmptyState
                    title="未选择目录"
                    description="请先添加一个临时整理目录或长期整理目录，扫描结果会进入待整理工作台。"
                    action={
                      <Button onClick={addPathViaDialog} className="rounded-xl bg-slate-900 text-white hover:bg-slate-800">
                        添加扫描目录
                      </Button>
                    }
                  />
                ) : null}
              </div>
            </section>

            <section className="rounded-panel border border-slate-200/80 bg-white/90 px-6 py-5 shadow-soft">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold text-slate-950">设置扫描范围</h2>
                  <p className="mt-1 text-sm text-slate-500">默认递归读取子目录，只生成文件清单和整理建议。</p>
                </div>
                <Badge className="rounded-full bg-slate-100 text-slate-600 hover:bg-slate-100">
                  {statusLabel}
                </Badge>
              </div>
              <div className="mt-4 grid gap-3 md:grid-cols-3">
                <button
                  type="button"
                  onClick={() => setRecursive(true)}
                  className={`rounded-2xl border px-4 py-4 text-left ${recursive ? "border-indigo-300 bg-indigo-50" : "border-slate-200 bg-slate-50"}`}
                >
                  <p className="text-sm font-semibold text-slate-950">包含子目录</p>
                  <p className="mt-1 text-xs text-slate-500">适合整理下载、桌面、项目资料夹。</p>
                </button>
                <button
                  type="button"
                  onClick={() => setRecursive(false)}
                  className={`rounded-2xl border px-4 py-4 text-left ${!recursive ? "border-indigo-300 bg-indigo-50" : "border-slate-200 bg-slate-50"}`}
                >
                  <p className="text-sm font-semibold text-slate-950">仅当前目录</p>
                  <p className="mt-1 text-xs text-slate-500">适合只处理一个固定层级。</p>
                </button>
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-4">
                  <p className="flex items-center gap-2 text-sm font-semibold text-emerald-800">
                    <ShieldCheck className="h-4 w-4" />
                    安全默认
                  </p>
                  <p className="mt-1 text-xs leading-5 text-emerald-700">
                    本步骤不会移动、删除或修改原文件。
                  </p>
                </div>
              </div>
            </section>
          </div>

          <aside className="sticky top-4 grid h-fit gap-5">
            <section className="rounded-panel border border-slate-200/80 bg-white/90 px-6 py-5 shadow-soft">
              <h2 className="text-lg font-semibold text-slate-950">开始扫描</h2>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                扫描只读取文件信息并生成待整理清单，不会移动、删除或修改原文件。
              </p>
              <Button
                onClick={handleScan}
                disabled={!activePaths.length || scanMutation.isPending || isScanning}
                className="mt-4 w-full gap-2 rounded-xl bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {scanMutation.isPending || isScanning ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ScanSearch className="h-4 w-4" />
                )}
                开始扫描目录
              </Button>
              <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
                <div className="mb-2 flex items-center justify-between text-sm text-slate-500">
                  <span>扫描进度</span>
                  <span>{Math.round(progress?.progress || 0)}%</span>
                </div>
                <Progress value={progress?.progress || 0} className="h-2" />
                <p className="mt-3 text-xs leading-5 text-slate-500">
                  {isScanning
                    ? aiStatuses[statusIndex]
                    : completed
                      ? "扫描完成，待整理清单已经生成。"
                      : failed
                        ? "扫描失败，请检查目录或稍后重试。"
                        : activePaths.length
                          ? "等待扫描。"
                          : "未选择目录。"}
                </p>
              </div>
              {completed ? (
                <Link href="/organize" className="mt-3 block">
                  <Button className="w-full gap-2 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700">
                    <CheckCircle2 className="h-4 w-4" />
                    查看扫描结果
                  </Button>
                </Link>
              ) : (
                <Link href="/organize" className="mt-3 block">
                  <Button variant="outline" className="w-full gap-2 rounded-xl border-slate-200 bg-white">
                    进入待整理工作台
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              )}
            </section>

            <section className="rounded-panel border border-slate-200/80 bg-white/90 px-6 py-5 shadow-soft">
              <h2 className="text-lg font-semibold text-slate-950">状态说明</h2>
              <div className="mt-4 space-y-3 text-sm text-slate-600">
                {[
                  "未选择目录：还没有资料来源。",
                  "已选择目录：目录已加入本轮扫描列表。",
                  "等待扫描：可以点击开始扫描目录。",
                  "扫描中：正在生成待整理清单。",
                  "扫描完成：进入待整理工作台确认方案。",
                  "扫描失败：检查目录权限或重试。",
                ].map((item) => (
                  <div key={item} className="rounded-2xl bg-slate-50 px-4 py-3">
                    {item}
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-panel border border-slate-200/80 bg-white/90 px-6 py-5 shadow-soft">
              <h2 className="text-lg font-semibold text-slate-950">相关配置</h2>
              <p className="mt-2 text-sm text-slate-500">如果要提升分类、摘要和搜索效果，先检查 AI 模型。</p>
              <Link href="/ai/models" className="mt-3 block">
                <Button variant="outline" className="w-full rounded-xl border-slate-200 bg-white">
                  <Settings2 className="mr-2 h-4 w-4" />
                  AI 模型配置
                </Button>
              </Link>
            </section>
          </aside>
        </section>
      </div>
    </PageShell>
  );
}
