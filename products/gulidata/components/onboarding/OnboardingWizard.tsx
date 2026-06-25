"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  Cloud,
  FolderClock,
  FolderOpen,
  HardDrive,
  LayoutList,
  LucideIcon,
  Loader2,
  MapPinned,
  ScanSearch,
  Settings2,
  ShieldCheck,
  Sparkles,
  Wand2,
} from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { chooseLocalDirectory, useDesktopShellAvailability } from "@/lib/runtime/local-shell";
import type {
  OnboardingArchiveMode,
  OnboardingClassificationKey,
  OnboardingClassificationScheme,
  OnboardingDirectoryKey,
  OnboardingMode,
  OnboardingModelMode,
  OnboardingState,
  OnboardingScenario,
  OnboardingStepId,
  StoredOnboardingState,
} from "@/lib/onboarding/state";
import {
  getOnboardingClassificationLabel,
  getOnboardingDirectoryDisplayLabel,
  getOnboardingModeLabel,
  getOnboardingPrimaryButtonLabel,
  getOnboardingStepByModelMode,
  onboardingStepMeta,
  writeStoredOnboardingState,
} from "@/lib/onboarding/state";
import { useDashboardHomeData } from "@/lib/api/dashboard";
import { useModelRuntimeStatus } from "@/lib/api/settings";

const organizeModes: Array<{
  id: OnboardingMode;
  title: string;
  description: string;
  tag: string;
  icon: LucideIcon;
}> = [
  {
    id: "temporary",
    title: "临时整理",
    description: "适合桌面、下载、微信接收文件，选一次、扫一次、确认后执行。",
    tag: "新手推荐",
    icon: FolderOpen,
  },
  {
    id: "longterm",
    title: "长期目录",
    description: "适合把桌面、下载、微信文件或 NAS 目录设为长期关注目录。",
    tag: "持续关注",
    icon: FolderClock,
  },
  {
    id: "scheduled",
    title: "定期整理",
    description: "适合每天或每周自动扫描固定目录，前 3 次默认人工确认。",
    tag: "可计划",
    icon: Wand2,
  },
  {
    id: "auto",
    title: "自动整理",
    description: "适合已经确认过规则的文件类型，相似文件自动沿用规则。",
    tag: "进阶",
    icon: Settings2,
  },
];

const modelModes: Array<{
  id: OnboardingModelMode;
  title: string;
  description: string;
  icon: LucideIcon;
}> = [
  {
    id: "none",
    title: "不使用 AI",
    description: "只按文件类型、时间、路径做基础整理，适合先体验。",
    icon: ShieldCheck,
  },
  {
    id: "local",
    title: "本地 Ollama",
    description: "适合隐私资料，本地分析，配置稍复杂。",
    icon: HardDrive,
  },
  {
    id: "cloud",
    title: "云端模型",
    description: "识别效果更强，但需要配置 API Key。",
    icon: Cloud,
  },
];

const directoryChoices: Array<{
  id: OnboardingDirectoryKey;
  title: string;
  description: string;
  icon: LucideIcon;
}> = [
  { id: "desktop", title: "桌面", description: "快速清理桌面堆积。", icon: FolderOpen },
  { id: "downloads", title: "下载", description: "清理安装包、附件和临时下载。", icon: ArrowRight },
  { id: "documents", title: "文档", description: "接入工作文档和资料文件夹。", icon: LayoutList },
  { id: "wechat", title: "微信文件", description: "处理聊天接收的文件与截图。", icon: ScanSearch },
  { id: "custom", title: "自定义", description: "手动填写任意本机目录。", icon: MapPinned },
  { id: "nas", title: "NAS 目录", description: "连接长期资料仓库。", icon: FolderClock },
];

const classificationChoices: Array<{
  id: OnboardingClassificationKey;
  title: string;
  description: string;
}> = [
  { id: "general", title: "默认通用分类", description: "01_文档资料、02_图片素材、03_表格数据等。" },
  { id: "office", title: "办公资料分类", description: "适合合同、通知、汇报、项目文档。" },
  { id: "accounting", title: "会计行业分类", description: "适合凭证、报表、税务、票据。" },
  { id: "safety", title: "安环行业分类", description: "适合检查、巡检、整改、培训资料。" },
  { id: "media", title: "自媒体资料分类", description: "适合选题、脚本、素材、封面图。" },
  { id: "custom", title: "自定义分类", description: "使用你自己的分类规则和命名方式。" },
];

const wizardStepOrder: Exclude<OnboardingStepId, "completed">[] = [
  "choose_mode",
  "configure_model",
  "select_directory",
  "select_classification",
  "scan_preview",
  "confirm_organize",
];

function stepToIndex(step: OnboardingStepId) {
  const order: OnboardingStepId[] = [
    "choose_mode",
    "configure_model",
    "select_directory",
    "select_classification",
    "scan_preview",
    "confirm_organize",
    "completed",
  ];
  return order.indexOf(step);
}

type OrganizeExecutionStatus =
  | "idle"
  | "preparing"
  | "indexing"
  | "copying"
  | "moving"
  | "writing"
  | "building_search_index"
  | "completed"
  | "failed";

type OrganizeExecutionLog = {
  id: string;
  text: string;
  tone: "info" | "success" | "warning" | "error";
};

interface OrganizeExecutionState {
  status: OrganizeExecutionStatus;
  progress: number;
  totalFiles: number;
  processedFiles: number;
  successFiles: number;
  skippedFiles: number;
  failedFiles: number;
  currentFileName: string;
  currentStageText: string;
  logs: OrganizeExecutionLog[];
}

interface OrganizeSummaryCounts {
  totalFiles: number;
  indexOnlyCount: number;
  copyCount: number;
  moveCount: number;
  newCategoryCount: number;
  skipCount: number;
  manualConfirmCount: number;
  sourceLabel: "mock" | "derived";
}

const ORGANIZE_STAGE_FLOW: Array<{
  status: OrganizeExecutionStatus;
  stageText: string;
  percent: number;
}> = [
  { status: "preparing", stageText: "生成整理任务", percent: 10 },
  { status: "indexing", stageText: "建立文件索引", percent: 28 },
  { status: "copying", stageText: "复制 / 移动文件", percent: 54 },
  { status: "writing", stageText: "写入资料库记录", percent: 74 },
  { status: "building_search_index", stageText: "生成搜索索引", percent: 90 },
  { status: "completed", stageText: "完成归档", percent: 100 },
];

const MOCK_ORGANIZE_FILES = [
  "2026年安全双体系建设方案.docx",
  "项目报价单.xlsx",
  "客户资料包_深圳某某公司.zip",
  "会议纪要.pdf",
  "产品介绍.pptx",
  "某某客户公司资质材料",
];

function sleep(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function buildOrganizeSummaryCounts(pendingFiles: number, archivedFiles: number): OrganizeSummaryCounts {
  const totalFiles = Math.max(pendingFiles || archivedFiles || 8, 6);
  const indexOnlyCount = Math.max(Math.round(totalFiles * 0.18), 1);
  const copyCount = Math.max(Math.round(totalFiles * 0.24), 1);
  const moveCount = Math.max(Math.round(totalFiles * 0.22), 1);
  const newCategoryCount = Math.max(Math.round(totalFiles * 0.14), 1);
  const skipCount = Math.max(Math.round(totalFiles * 0.12), 1);
  const used = indexOnlyCount + copyCount + moveCount + newCategoryCount + skipCount;
  const manualConfirmCount = Math.max(totalFiles - used, 1);

  return {
    totalFiles,
    indexOnlyCount,
    copyCount,
    moveCount,
    newCategoryCount,
    skipCount,
    manualConfirmCount,
    sourceLabel: pendingFiles || archivedFiles ? "derived" : "mock",
  };
}

function createInitialExecutionState(summary: OrganizeSummaryCounts): OrganizeExecutionState {
  return {
    status: "idle",
    progress: 0,
    totalFiles: summary.totalFiles,
    processedFiles: 0,
    successFiles: 0,
    skippedFiles: 0,
    failedFiles: 0,
    currentFileName: "",
    currentStageText: "",
    logs: [],
  };
}

function pushExecutionLog(
  state: OrganizeExecutionState,
  text: string,
  tone: OrganizeExecutionLog["tone"] = "info",
): OrganizeExecutionState {
  return {
    ...state,
    logs: [
      ...state.logs,
      {
        id: `log-${Date.now()}-${Math.random().toString(16).slice(2)}`,
        text,
        tone,
      },
    ].slice(-5),
  };
}

function modeToScenario(mode: OnboardingMode | null): OnboardingScenario {
  switch (mode) {
    case "longterm":
      return "watch";
    case "scheduled":
      return "scheduled";
    case "auto":
      return "auto";
    default:
      return "temporary";
  }
}

function modelModeToArchiveMode(mode: OnboardingModelMode | null): OnboardingArchiveMode {
  if (mode === "none") return "preview_only";
  if (mode === "local") return "library";
  return "library";
}

function formatStatusPill(step: OnboardingState) {
  return step.currentStep === "completed"
    ? "已完成"
    : `当前：${onboardingStepMeta[step.currentStep]?.title || "待开始"}`;
}

export function OnboardingWizard({
  open,
  onOpenChange,
  state,
  onStateChange,
  initialStep = "choose_mode",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  state: OnboardingState;
  onStateChange: (next: StoredOnboardingState) => void;
  initialStep?: OnboardingStepId;
}) {
  const router = useRouter();
  const { data: dashboard } = useDashboardHomeData();
  const { data: modelRuntime } = useModelRuntimeStatus();
  const desktopShellReady = useDesktopShellAvailability();
  const [currentStep, setCurrentStep] = useState<OnboardingStepId>(initialStep);
  const [selectedMode, setSelectedMode] = useState<OnboardingMode | null>(state.selectedMode || null);
  const [selectedModelMode, setSelectedModelMode] = useState<OnboardingModelMode | null>(
    state.selectedModelMode || null,
  );
  const [selectedDirectory, setSelectedDirectory] = useState<OnboardingDirectoryKey | null>(
    state.selectedDirectory || null,
  );
  const [customDirectoryPath, setCustomDirectoryPath] = useState(state.customDirectoryPath || "");
  const [directoryMessage, setDirectoryMessage] = useState("");
  const [selectedClassification, setSelectedClassification] = useState<OnboardingClassificationKey | null>(
    state.selectedClassification || null,
  );
  const [executionState, setExecutionState] = useState<OrganizeExecutionState>(() =>
    createInitialExecutionState(buildOrganizeSummaryCounts(dashboard?.summary?.pendingFiles || 0, dashboard?.summary?.archivedFiles || 0)),
  );
  const [isExecuting, setIsExecuting] = useState(false);
  const executionStartedRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    setCurrentStep(initialStep);
    setSelectedMode(state.selectedMode || (state.scenario === "watch" ? "longterm" : state.scenario === "scheduled" ? "scheduled" : state.scenario === "auto" ? "auto" : "temporary"));
    setSelectedModelMode(state.selectedModelMode || state.aiMode || null);
    setSelectedDirectory(state.selectedDirectory || null);
    setCustomDirectoryPath(state.customDirectoryPath || "");
    setDirectoryMessage("");
    setSelectedClassification(
      state.selectedClassification ||
        (state.classificationScheme as OnboardingClassificationKey | undefined) ||
        null,
    );
  }, [
    initialStep,
    open,
    state.customDirectoryPath,
    state.aiMode,
    state.selectedClassification,
    state.selectedDirectory,
    state.selectedMode,
    state.selectedModelMode,
    state.scenario,
    state.classificationScheme,
  ]);

  const selectedDirectoryLabel = useMemo(
    () => getOnboardingDirectoryDisplayLabel(selectedDirectory, customDirectoryPath),
    [customDirectoryPath, selectedDirectory],
  );

  const selectedClassificationLabel = useMemo(
    () => getOnboardingClassificationLabel(selectedClassification),
    [selectedClassification],
  );

  const organizeSummary = useMemo(
    () => buildOrganizeSummaryCounts(dashboard?.summary?.pendingFiles || 0, dashboard?.summary?.archivedFiles || 0),
    [dashboard?.summary?.archivedFiles, dashboard?.summary?.pendingFiles],
  );
  const currentStepIndex = stepToIndex(currentStep);

  useEffect(() => {
    setExecutionState((current) => ({
      ...current,
      totalFiles: organizeSummary.totalFiles,
    }));
  }, [organizeSummary.totalFiles]);

  const handleEnterLibrary = () => {
    onOpenChange(false);
    router.push("/assets");
  };

  const handleViewPendingFiles = () => {
    onOpenChange(false);
    router.push("/organize?tab=workbench");
  };

  const handleViewOrganizeRecords = () => {
    onOpenChange(false);
    router.push("/search");
  };

  const handleStartOrganize = async () => {
    if (isExecuting || executionStartedRef.current) {
      return;
    }

    executionStartedRef.current = true;
    setIsExecuting(true);
    setExecutionState(createInitialExecutionState(organizeSummary));
    setCurrentStep("confirm_organize");

    try {
      const summary = organizeSummary;
      const stageFiles = MOCK_ORGANIZE_FILES.slice(0, Math.min(summary.totalFiles, MOCK_ORGANIZE_FILES.length));
      // TODO: replace mock progress with real organize execution progress API / websocket / SSE.

      setExecutionState((current) =>
        pushExecutionLog(
          {
            ...current,
            status: "preparing",
            progress: ORGANIZE_STAGE_FLOW[0].percent,
            currentStageText: ORGANIZE_STAGE_FLOW[0].stageText,
            currentFileName: "整理方案已确认",
          },
          "已生成整理任务，准备开始执行。",
        ),
      );
      await sleep(500);

      setExecutionState((current) =>
        pushExecutionLog(
          {
            ...current,
            status: "indexing",
            progress: ORGANIZE_STAGE_FLOW[1].percent,
            currentStageText: ORGANIZE_STAGE_FLOW[1].stageText,
            currentFileName: stageFiles[0] || "建立文件索引",
            processedFiles: Math.min(1, summary.totalFiles),
            successFiles: Math.min(1, summary.totalFiles),
          },
          "文件索引已建立，正在汇总待处理文件。",
        ),
      );
      await sleep(600);

      const copyOrMoveStatus: OrganizeExecutionStatus = summary.moveCount >= summary.copyCount ? "moving" : "copying";
      setExecutionState((current) =>
        pushExecutionLog(
          {
            ...current,
            status: copyOrMoveStatus,
            progress: ORGANIZE_STAGE_FLOW[2].percent,
            currentStageText: ORGANIZE_STAGE_FLOW[2].stageText,
            currentFileName: stageFiles[1] || "复制 / 移动文件",
            processedFiles: Math.min(2, summary.totalFiles),
            successFiles: Math.min(2, summary.totalFiles),
          },
          summary.moveCount >= summary.copyCount
            ? "正在移动文件到资料库与分类目录。"
            : "正在复制文件到资料库与索引目录。",
        ),
      );
      await sleep(700);

      setExecutionState((current) =>
        pushExecutionLog(
          {
            ...current,
            status: "writing",
            progress: ORGANIZE_STAGE_FLOW[3].percent,
            currentStageText: ORGANIZE_STAGE_FLOW[3].stageText,
            currentFileName: stageFiles[2] || "写入资料库记录",
            processedFiles: Math.min(3, summary.totalFiles),
            successFiles: Math.min(3, summary.totalFiles),
            skippedFiles: summary.skipCount > 0 ? 1 : 0,
          },
          "资料库记录正在写入，整理历史会同步更新。",
        ),
      );
      await sleep(600);

      setExecutionState((current) =>
        pushExecutionLog(
          {
            ...current,
            status: "building_search_index",
            progress: ORGANIZE_STAGE_FLOW[4].percent,
            currentStageText: ORGANIZE_STAGE_FLOW[4].stageText,
            currentFileName: stageFiles[3] || "生成搜索索引",
            processedFiles: Math.min(4, summary.totalFiles),
            successFiles: Math.min(4, summary.totalFiles),
          },
          "搜索索引已开始生成，完成后即可在资料库中检索。",
        ),
      );
      await sleep(650);

      setExecutionState((current) =>
        pushExecutionLog(
          {
            ...current,
            status: "completed",
            progress: ORGANIZE_STAGE_FLOW[5].percent,
            currentStageText: ORGANIZE_STAGE_FLOW[5].stageText,
            currentFileName: stageFiles[4] || "整理完成",
            processedFiles: summary.totalFiles,
            successFiles: Math.max(summary.totalFiles - summary.skipCount, 0),
            skippedFiles: summary.skipCount,
            failedFiles: 0,
          },
          "整理已完成，资料已进入资料库。",
          "success",
        ),
      );

      persist({
        hasScanResult: true,
        hasConfirmedPlan: true,
        hasArchiveIndex: true,
        completed: true,
        currentStep: "completed",
      });
      setCurrentStep("completed");
    } catch (error) {
      setExecutionState((current) =>
        pushExecutionLog(
          {
            ...current,
            status: "failed",
            currentStageText: "整理失败",
            failedFiles: Math.max(current.failedFiles + 1, 1),
          },
          error instanceof Error ? error.message : "执行整理时发生未知错误。",
          "error",
        ),
      );
    } finally {
      setIsExecuting(false);
      executionStartedRef.current = false;
    }
  };

  const persist = (patch: Partial<StoredOnboardingState>) => {
    const resolvedMode = selectedMode || "temporary";
    const resolvedModelMode = selectedModelMode || "none";
    const resolvedDirectory = selectedDirectory || null;
    const resolvedClassification = selectedClassification || "general";
    const nextDirectories = (patch.sourceDirectories || state.sourceDirectories || []) as Array<{
      path: string;
      type: "temporary" | "watch";
      label?: string | null;
    }>;
    const directoryEntry:
      | {
          path: string;
          type: "temporary" | "watch";
          label?: string | null;
        }
      | null =
      resolvedDirectory && !patch.sourceDirectories
        ? {
            path: resolvedDirectory === "custom" ? customDirectoryPath.trim() : getOnboardingDirectoryDisplayLabel(resolvedDirectory, customDirectoryPath),
            type: (resolvedMode === "longterm" ? "watch" : "temporary") as "temporary" | "watch",
            label: getOnboardingDirectoryDisplayLabel(resolvedDirectory, customDirectoryPath),
          }
        : null;
    const next: StoredOnboardingState = {
      completed: patch.completed ?? (currentStep === "completed" || patch.currentStep === "completed"),
      currentStep: patch.currentStep || currentStep,
      scenario: modeToScenario(resolvedMode),
      aiMode: resolvedModelMode,
      cloudProvider: state.cloudProvider || "deepseek",
      localProvider: "ollama",
      localModel: state.localModel || "",
      sourceDirectories: directoryEntry
        ? nextDirectories.some((entry) => entry.path === directoryEntry.path)
          ? nextDirectories
          : [...nextDirectories, directoryEntry]
        : nextDirectories,
      archiveMode: modelModeToArchiveMode(resolvedModelMode),
      libraryPath: state.libraryPath || null,
      classificationScheme: (resolvedClassification === "general" ? "office" : resolvedClassification) as OnboardingClassificationScheme,
      safetyMode: {
        previewBeforeMove: true,
        neverDeleteOriginal: true,
        rollbackEnabled: true,
        requireHumanConfirm: true,
      },
      selectedMode: resolvedMode,
      selectedModelMode: resolvedModelMode,
      selectedDirectory: resolvedDirectory,
      customDirectoryPath: resolvedDirectory === "custom" ? customDirectoryPath.trim() || null : null,
      selectedClassification: resolvedClassification,
      hasScanResult: state.hasScanResult || patch.hasScanResult || false,
      hasConfirmedPlan: state.hasConfirmedPlan || patch.hasConfirmedPlan || false,
      hasArchiveIndex: state.hasArchiveIndex || patch.hasArchiveIndex || false,
      lastUpdatedAt: new Date().toISOString(),
      ...patch,
    };
    onStateChange(next);
    writeStoredOnboardingState(next);
  };

  const goNext = () => {
    if (currentStep === "choose_mode") {
      const nextMode = selectedMode || "temporary";
      setSelectedMode(nextMode);
      persist({ selectedMode: nextMode, scenario: modeToScenario(nextMode) });
      setCurrentStep("configure_model");
      return;
    }
    if (currentStep === "configure_model") {
      const nextModelMode = selectedModelMode || "none";
      setSelectedModelMode(nextModelMode);
      persist({ selectedModelMode: nextModelMode, aiMode: nextModelMode, archiveMode: modelModeToArchiveMode(nextModelMode) });
      setCurrentStep("select_directory");
      return;
    }
    if (currentStep === "select_directory") {
      const nextDirectory = selectedDirectory || "desktop";
      setSelectedDirectory(nextDirectory);
      persist({
        selectedDirectory: nextDirectory,
      sourceDirectories: [
        ...(state.sourceDirectories || []),
        {
          path: nextDirectory === "custom" ? customDirectoryPath.trim() : getOnboardingDirectoryDisplayLabel(nextDirectory, customDirectoryPath),
          type: (selectedMode === "longterm" ? "watch" : "temporary") as "temporary" | "watch",
          label: getOnboardingDirectoryDisplayLabel(nextDirectory, customDirectoryPath),
        },
      ],
      });
      setCurrentStep("select_classification");
      return;
    }
    if (currentStep === "select_classification") {
      const nextClassification = selectedClassification || "general";
      setSelectedClassification(nextClassification);
      persist({ selectedClassification: nextClassification, classificationScheme: nextClassification === "general" ? "office" : nextClassification });
      setCurrentStep("scan_preview");
      return;
    }
    if (currentStep === "scan_preview") {
      persist({ hasScanResult: true, currentStep: "confirm_organize" });
      setCurrentStep("confirm_organize");
      router.push("/scan");
      onOpenChange(false);
      return;
    }
    if (currentStep === "confirm_organize") {
      void handleStartOrganize();
      return;
    }
    if (currentStep === "completed") {
      onOpenChange(false);
      router.push("/assets");
      return;
    }
  };

  const goPrev = () => {
    if (currentStep === "completed") {
      setCurrentStep("confirm_organize");
      return;
    }
    const index = wizardStepOrder.indexOf(currentStep);
    if (index <= 0) {
      return;
    }
    setCurrentStep(wizardStepOrder[index - 1]);
  };

  const saveAndClose = () => {
    persist({
      selectedMode,
      selectedModelMode,
      selectedDirectory,
      selectedClassification,
      completed: currentStep === "completed",
      currentStep,
    });
    onOpenChange(false);
  };

  const pickDirectory = async () => {
    const result = await chooseLocalDirectory();
    if (!result.ok || !result.path) {
      setDirectoryMessage(result.message || "未选择目录。");
      return;
    }

    setSelectedDirectory("custom");
    setCustomDirectoryPath(result.path);
    setDirectoryMessage(`已选择目录：${result.path}`);
    persist({
      selectedDirectory: "custom",
      customDirectoryPath: result.path,
    });
  };

  const runtimeSummary = modelRuntime?.local.installed
    ? "已检测到本地模型运行时"
    : modelRuntime?.cloud.ready
      ? "云端模型已准备就绪"
      : "当前以安全默认模式继续";

  const stepContent = {
    choose_mode: (
      <ChoiceGrid
        title="选择整理场景"
        subtitle="先决定这次整理是临时清理，还是长期关注目录。"
        selected={selectedMode}
        options={organizeModes}
        onSelect={(value) => setSelectedMode(value)}
      />
    ),
    configure_model: (
      <ChoiceGrid
        title="配置 AI 模型"
        subtitle="如果暂时不想配置 AI，可以直接选“不使用 AI”继续。"
        selected={selectedModelMode}
        options={modelModes}
        onSelect={(value) => setSelectedModelMode(value)}
        footer={<div className="rounded-2xl bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-800">{runtimeSummary}</div>}
      />
    ),
    select_directory: (
      <DirectoryQuickEntry
        selected={selectedDirectory}
        onSelect={setSelectedDirectory}
        selectedLabel={selectedDirectoryLabel}
        customDirectoryPath={customDirectoryPath}
        onCustomDirectoryPathChange={setCustomDirectoryPath}
        directoryMessage={directoryMessage}
        desktopShellReady={desktopShellReady}
        onPickDirectory={pickDirectory}
      />
    ),
    select_classification: (
      <ClassificationTemplateSelector
        selected={selectedClassification}
        onSelect={setSelectedClassification}
        selectedLabel={selectedClassificationLabel}
      />
    ),
    scan_preview: (
      <ScanPreviewPanel
        dashboard={dashboard}
        onPrimary={() => {
          persist({ hasScanResult: true });
          router.push("/scan");
          onOpenChange(false);
        }}
      />
    ),
    confirm_organize: (
      executionState.status === "completed" ? (
        <OrganizeCompleteSummary
          summary={organizeSummary}
          executionState={executionState}
          onEnterLibrary={handleEnterLibrary}
          onViewPendingFiles={handleViewPendingFiles}
          onViewOrganizeRecords={handleViewOrganizeRecords}
        />
      ) : executionState.status === "failed" ? (
        <OrganizeExecutionProgress
          summary={organizeSummary}
          executionState={executionState}
          onRetry={handleStartOrganize}
          onBackToPlan={() => setCurrentStep("scan_preview")}
          onViewLogs={() => setCurrentStep("confirm_organize")}
        />
      ) : executionState.status === "preparing" ||
        executionState.status === "indexing" ||
        executionState.status === "copying" ||
        executionState.status === "moving" ||
        executionState.status === "writing" ||
        executionState.status === "building_search_index" ? (
        <OrganizeExecutionProgress
          summary={organizeSummary}
          executionState={executionState}
          onRetry={handleStartOrganize}
          onBackToPlan={() => setCurrentStep("scan_preview")}
          onViewLogs={() => setCurrentStep("confirm_organize")}
        />
      ) : (
        <ConfirmPanel
          summary={organizeSummary}
          isExecuting={isExecuting}
          onPrimary={handleStartOrganize}
          onBackToPlan={() => setCurrentStep("scan_preview")}
          onLater={saveAndClose}
        />
      )
    ),
    completed: (
      <OrganizeCompleteSummary
        summary={organizeSummary}
        executionState={executionState}
        onEnterLibrary={handleEnterLibrary}
        onViewPendingFiles={handleViewPendingFiles}
        onViewOrganizeRecords={handleViewOrganizeRecords}
      />
    ),
  } satisfies Record<OnboardingStepId, ReactNode>;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-6xl overflow-hidden rounded-[28px] border-slate-200 bg-gradient-to-b from-white to-slate-50 p-0 shadow-2xl">
        <div className="grid max-h-[92vh] gap-0 overflow-hidden lg:grid-cols-[280px_minmax(0,1fr)]">
          <aside className="border-b border-slate-200 bg-slate-950 px-5 py-5 text-white lg:border-b-0 lg:border-r">
            <DialogHeader className="space-y-3 text-left">
              <DialogTitle className="text-xl font-semibold text-white">整理向导</DialogTitle>
              <DialogDescription className="text-sm leading-6 text-slate-300">
                这是一条安全、连续、可恢复的整理路线。确认前不会移动、删除或修改原文件。
              </DialogDescription>
            </DialogHeader>
            <div className="mt-4 rounded-2xl bg-white/10 px-4 py-3 text-xs leading-5 text-slate-200">
              {runtimeSummary}
            </div>
            <div className="mt-5 space-y-2">
              {wizardStepOrder.map((step) => {
                const active = currentStep === step;
                const done = stepToIndex(currentStep) > stepToIndex(step);
                const locked = step === "confirm_organize" && currentStepIndex < stepToIndex("scan_preview");
                return (
                  <button
                    key={step}
                    type="button"
                    disabled={locked}
                    onClick={() => {
                      if (!locked) {
                        setCurrentStep(step);
                      }
                    }}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition",
                      active
                        ? "border-indigo-300 bg-indigo-500/20 text-white"
                        : done
                          ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-100"
                          : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10",
                      locked ? "cursor-not-allowed opacity-60" : "",
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                        active ? "bg-white text-slate-950" : done ? "bg-emerald-400 text-slate-950" : "bg-white/10",
                      )}
                    >
                      {stepToIndex(step) + 1}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">
                        {onboardingStepMeta[step]?.title}
                      </span>
                      <span className="block text-xs leading-5 text-current/70">
                        {onboardingStepMeta[step]?.description}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </aside>

          <main className="flex max-h-[92vh] min-w-0 flex-col overflow-hidden">
            <div className="border-b border-slate-200 bg-white/90 px-6 py-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="flex items-center gap-2 text-sm font-medium text-indigo-600">
                    <Sparkles className="h-4 w-4" />
                    {formatStatusPill(state)}
                  </p>
                  <h3 className="mt-2 text-2xl font-semibold text-slate-950">
                    {currentStep === "completed" ? "整理已完成" : onboardingStepMeta[currentStep]?.title}
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    {currentStep === "completed"
                      ? "资料已经进入资料库和搜索链路。"
                      : onboardingStepMeta[currentStep]?.description}
                  </p>
                </div>
                <Badge className="rounded-full bg-slate-100 text-slate-600 hover:bg-slate-100">
                  {getOnboardingPrimaryButtonLabel(currentStep)}
                </Badge>
              </div>
            </div>

            <div className="grid min-h-0 flex-1 gap-0 lg:grid-cols-[minmax(0,1fr)_280px]">
              <div className="min-h-0 overflow-y-auto px-6 py-5">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentStep}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.18 }}
                  >
                    {stepContent[currentStep]}
                  </motion.div>
                </AnimatePresence>

                {currentStep === "confirm_organize" || currentStep === "completed" ? null : (
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
                    <div className="text-xs leading-5 text-slate-500">
                      安全模式：确认前不会移动、删除或修改原文件。
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        className="rounded-xl border-slate-200 bg-white"
                        onClick={goPrev}
                        disabled={currentStep === "choose_mode"}
                      >
                        上一步
                      </Button>
                      <Button variant="outline" className="rounded-xl border-slate-200 bg-white" onClick={saveAndClose}>
                        稍后再说
                      </Button>
                      <Button
                        className="rounded-xl bg-slate-950 text-white hover:bg-slate-900"
                        onClick={goNext}
                      >
                        {getOnboardingPrimaryButtonLabel(currentStep)}
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              <aside className="border-t border-slate-200 bg-slate-50 px-5 py-5 lg:border-t-0 lg:border-l">
                <p className="text-sm font-semibold text-slate-950">本次选择摘要</p>
                <div className="mt-4 space-y-3 text-sm">
                  <SummaryChip label="整理方式" value={getOnboardingModeLabel(selectedMode)} />
                  <SummaryChip label="AI 模式" value={getOnboardingStepByModelMode(selectedModelMode)} />
                  <SummaryChip label="资料目录" value={selectedDirectoryLabel} />
                  <SummaryChip label="分类方案" value={selectedClassificationLabel} />
                </div>

                <div className="mt-5 rounded-2xl border border-indigo-100 bg-indigo-50 px-4 py-4">
                  <p className="text-sm font-semibold text-indigo-900">执行提示</p>
                  <p className="mt-2 text-xs leading-5 text-indigo-700">
                    跟着主按钮完成当前步骤；整理完成后会先显示结果页，再进入资料库。
                  </p>
                </div>

                <div className="mt-4 rounded-2xl border border-slate-200 bg-white px-4 py-4">
                  <p className="text-sm font-semibold text-slate-950">确认提醒</p>
                  <p className="mt-2 text-xs leading-5 text-slate-500">
                    扫描只会生成建议。真正执行索引、复制、移动或归档前，系统会再次让你确认。
                  </p>
                </div>
              </aside>
            </div>
          </main>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ChoiceGrid<T extends string>({
  title,
  subtitle,
  selected,
  options,
  onSelect,
  footer,
}: {
  title: string;
  subtitle: string;
  selected: T | null;
  options: Array<{ id: T; title: string; description: string; icon: LucideIcon; tag?: string }>;
  onSelect: (value: T) => void;
  footer?: ReactNode;
}) {
  return (
    <div>
      <h4 className="text-lg font-semibold text-slate-950">{title}</h4>
      <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {options.map((option) => {
          const Icon = option.icon;
          const active = selected === option.id;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => onSelect(option.id)}
              className={cn(
                "rounded-3xl border px-4 py-4 text-left transition",
                active
                  ? "border-indigo-300 bg-gradient-to-br from-indigo-50 to-white ring-2 ring-indigo-100"
                  : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-sm",
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div className={cn("rounded-2xl p-2", active ? "bg-indigo-100 text-indigo-700" : "bg-slate-100 text-slate-500")}>
                  <Icon className="h-4 w-4" />
                </div>
                {option.tag ? (
                  <Badge className="rounded-full bg-slate-100 text-slate-600 hover:bg-slate-100">
                    {option.tag}
                  </Badge>
                ) : null}
              </div>
              <p className="mt-4 text-sm font-semibold text-slate-950">{option.title}</p>
              <p className="mt-1 text-xs leading-5 text-slate-500">{option.description}</p>
            </button>
          );
        })}
      </div>
      {footer ? <div className="mt-4">{footer}</div> : null}
    </div>
  );
}

function DirectoryQuickEntry({
  selected,
  selectedLabel,
  onSelect,
  customDirectoryPath,
  onCustomDirectoryPathChange,
  directoryMessage,
  desktopShellReady,
  onPickDirectory,
}: {
  selected: OnboardingDirectoryKey | null;
  selectedLabel: string;
  onSelect: (value: OnboardingDirectoryKey) => void;
  customDirectoryPath: string;
  onCustomDirectoryPathChange: (value: string) => void;
  directoryMessage: string;
  desktopShellReady: boolean;
  onPickDirectory: () => Promise<void>;
}) {
  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h4 className="text-lg font-semibold text-slate-950">选择资料目录</h4>
          <p className="mt-1 text-sm text-slate-500">先从常用入口开始，之后可扩展到长期目录或 NAS。</p>
        </div>
        <Button
          type="button"
          variant={desktopShellReady ? "default" : "outline"}
          className={cn(
            "rounded-xl",
            desktopShellReady ? "bg-slate-950 text-white hover:bg-slate-900" : "border-slate-200 bg-white",
          )}
          onClick={() => void onPickDirectory()}
        >
          {desktopShellReady ? "打开目录选择器" : "手动选择路径"}
        </Button>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {directoryChoices.map((option) => {
          const Icon = option.icon;
          const active = selected === option.id;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => onSelect(option.id)}
              className={cn(
                "rounded-3xl border px-4 py-4 text-left transition",
                active
                  ? "border-indigo-300 bg-indigo-50 ring-2 ring-indigo-100"
                  : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-sm",
              )}
            >
              <Icon className={cn("h-5 w-5", active ? "text-indigo-600" : "text-slate-400")} />
              <p className="mt-4 text-sm font-semibold text-slate-950">{option.title}</p>
              <p className="mt-1 text-xs leading-5 text-slate-500">{option.description}</p>
            </button>
          );
        })}
      </div>
      {directoryMessage ? (
        <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs leading-5 text-slate-600">
          {directoryMessage}
        </div>
      ) : null}
      {selected === "custom" ? (
        <div className="mt-4 rounded-2xl border border-slate-200 bg-white px-4 py-4">
          <p className="text-sm font-medium text-slate-950">自定义目录</p>
          <p className="mt-1 text-xs text-slate-500">
            {desktopShellReady ? "桌面端可直接打开系统目录选择器。" : "当前环境可先手动粘贴路径。"}
          </p>
          <div className="mt-3 flex flex-col gap-2 md:flex-row">
            <input
              value={customDirectoryPath}
              onChange={(event) => onCustomDirectoryPathChange(event.target.value)}
              placeholder="粘贴本机目录路径"
              className="min-w-0 flex-1 rounded-xl border border-slate-200 px-4 py-2 text-sm outline-none focus:border-indigo-400"
            />
            <Button
              type="button"
              variant="outline"
              className="rounded-xl border-slate-200 bg-white"
              onClick={() => void onPickDirectory()}
            >
              选择目录
            </Button>
          </div>
        </div>
      ) : null}
      <div className="mt-4 rounded-2xl border border-indigo-100 bg-indigo-50 px-4 py-4 text-sm text-indigo-800">
        当前选择：{selectedLabel}
      </div>
    </div>
  );
}

function ClassificationTemplateSelector({
  selected,
  selectedLabel,
  onSelect,
}: {
  selected: OnboardingClassificationKey | null;
  selectedLabel: string;
  onSelect: (value: OnboardingClassificationKey) => void;
}) {
  return (
    <div>
      <h4 className="text-lg font-semibold text-slate-950">设置归档位置与分类方案</h4>
      <p className="mt-1 text-sm text-slate-500">可以先选择移动到资料库、原目录新建分类文件夹或仅生成建议，再决定分类模板。</p>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {classificationChoices.map((option) => {
          const active = selected === option.id;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => onSelect(option.id)}
              className={cn(
                "rounded-3xl border px-4 py-4 text-left transition",
                active
                  ? "border-indigo-300 bg-indigo-50 ring-2 ring-indigo-100"
                  : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-sm",
              )}
            >
              <p className="text-sm font-semibold text-slate-950">{option.title}</p>
              <p className="mt-1 text-xs leading-5 text-slate-500">{option.description}</p>
            </button>
          );
        })}
      </div>
      <div className="mt-4 rounded-2xl border border-indigo-100 bg-indigo-50 px-4 py-4 text-sm text-indigo-800">
        当前选择：{selectedLabel}
      </div>
    </div>
  );
}

function ScanPreviewPanel({
  dashboard,
  onPrimary,
}: {
  dashboard: ReturnType<typeof useDashboardHomeData>["data"] | undefined;
  onPrimary: () => void;
}) {
  const pendingFiles = dashboard?.summary.pendingFiles ?? 0;
  const archivedFiles = dashboard?.summary.archivedFiles ?? 0;
  return (
    <div>
      <h4 className="text-lg font-semibold text-slate-950">扫描并预览建议</h4>
      <p className="mt-1 text-sm text-slate-500">扫描只生成建议，不会直接改动原文件。</p>
      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {[
          ["已扫描文件", String(dashboard?.summary.totalFiles ?? 0)],
          ["待整理数量", String(pendingFiles)],
          ["已归档数量", String(archivedFiles)],
          ["最近动态", dashboard?.activities?.length ? "有记录" : "暂无"],
        ].map(([label, value]) => (
          <div key={label} className="rounded-3xl border border-slate-200 bg-white px-4 py-4">
            <p className="text-xs text-slate-500">{label}</p>
            <p className="mt-2 text-2xl font-semibold text-slate-950">{value}</p>
          </div>
        ))}
      </div>
      <div className="mt-4 rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-4 text-sm leading-6 text-emerald-800">
        当前只是预览，不会移动文件。
      </div>
      <div className="mt-4 flex justify-end">
        <Button onClick={onPrimary} className="rounded-xl bg-slate-950 text-white hover:bg-slate-900">
          查看整理建议
        </Button>
      </div>
    </div>
  );
}

function ConfirmPanel({
  summary,
  isExecuting,
  onPrimary,
  onBackToPlan,
  onLater,
}: {
  summary: OrganizeSummaryCounts;
  isExecuting: boolean;
  onPrimary: () => void;
  onBackToPlan: () => void;
  onLater: () => void;
}) {
  const summaryItems = [
    ["本次待处理文件数量", summary.totalFiles],
    ["仅建立索引数量", summary.indexOnlyCount],
    ["复制到资料库数量", summary.copyCount],
    ["移动到资料库数量", summary.moveCount],
    ["原目录新建分类数量", summary.newCategoryCount],
    ["暂不处理数量", summary.skipCount],
    ["需要人工确认数量", summary.manualConfirmCount],
  ] as const;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h4 className="text-lg font-semibold text-slate-950">确认整理方案，开始归档入库</h4>
        <p className="mt-1 text-sm text-slate-500">
          系统将按照你确认的方案建立索引、复制、移动或归档文件。执行前不会删除原文件。
        </p>
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {summaryItems.map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
            <p className="text-xs text-slate-500">{label}</p>
            <p className="mt-2 text-2xl font-semibold text-slate-950">{value}</p>
          </div>
        ))}
      </div>
      <div className="rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-4 text-sm leading-6 text-emerald-800">
        确认前不会删除原文件；本次执行会根据方案进行索引、复制、移动或归档。
        {summary.sourceLabel === "mock" ? " 当前摘要为示例数据，可替换为真实计划统计。" : ""}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={onBackToPlan} className="rounded-xl border-slate-200 bg-white">
          上一步
        </Button>
        <Button variant="outline" onClick={onLater} className="rounded-xl border-slate-200 bg-white">
          稍后再说
        </Button>
        <Button variant="outline" onClick={onBackToPlan} className="rounded-xl border-slate-200 bg-white">
          返回修改方案
        </Button>
        <Button onClick={onPrimary} disabled={isExecuting} className="rounded-xl bg-slate-950 text-white hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-70">
          {isExecuting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
          {isExecuting ? "正在整理..." : "开始归档入库"}
        </Button>
      </div>
    </div>
  );
}

function OrganizeExecutionProgress({
  summary,
  executionState,
  onRetry,
  onBackToPlan,
  onViewLogs,
}: {
  summary: OrganizeSummaryCounts;
  executionState: OrganizeExecutionState;
  onRetry: () => void;
  onBackToPlan: () => void;
  onViewLogs: () => void;
}) {
  const stageIndex = ORGANIZE_STAGE_FLOW.findIndex((stage) => stage.status === executionState.status);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h4 className="text-lg font-semibold text-slate-950">正在归档入库，请稍候</h4>
        <p className="mt-1 text-sm text-slate-500">
          系统会先建立索引，再复制、移动、写入资料库并生成搜索索引。确认前不会删除原文件。
        </p>
        <p className="mt-2 text-xs text-slate-400">
          本次待处理 {summary.totalFiles} 个，人工确认 {summary.manualConfirmCount} 个，当前摘要为
          {summary.sourceLabel === "mock" ? " 示例数据" : " 当前计划统计"}。
        </p>
      </div>
      <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-xs text-slate-500">当前阶段</p>
            <p className="mt-1 text-base font-semibold text-slate-950">{executionState.currentStageText || "准备中"}</p>
          </div>
          <p className="text-2xl font-semibold text-slate-950">{Math.min(Math.max(executionState.progress, 0), 100)}%</p>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200">
          <div className="h-full rounded-full bg-indigo-500 transition-all" style={{ width: `${Math.min(Math.max(executionState.progress, 0), 100)}%` }} />
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4">
          <p className="text-sm font-semibold text-slate-950">执行阶段</p>
          <div className="mt-4 space-y-3">
            {ORGANIZE_STAGE_FLOW.map((stage, index) => {
              const active = stage.status === executionState.status;
              const done = index < stageIndex || executionState.status === "completed";
              return (
                <div
                  key={stage.status}
                  className={cn(
                    "flex items-center gap-3 rounded-2xl border px-3 py-3 text-sm",
                    active
                      ? "border-indigo-200 bg-indigo-50 text-indigo-800"
                      : done
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                        : "border-slate-200 bg-slate-50 text-slate-500",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold",
                      active ? "bg-indigo-600 text-white" : done ? "bg-emerald-600 text-white" : "bg-white text-slate-400",
                    )}
                  >
                    {done ? <CheckCircle2 className="h-4 w-4" /> : index + 1}
                  </span>
                  <span className="min-w-0 flex-1">{stage.stageText}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4">
            <p className="text-sm font-semibold text-slate-950">实时统计</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <MiniStat label="已处理" value={`${executionState.processedFiles} / ${executionState.totalFiles}`} />
              <MiniStat label="成功" value={executionState.successFiles} />
              <MiniStat label="跳过" value={executionState.skippedFiles} />
              <MiniStat label="失败" value={executionState.failedFiles} />
              <MiniStat label="当前文件" value={executionState.currentFileName || "—"} />
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-slate-950">最近日志</p>
              <span className="text-xs text-slate-500">最多 5 条</span>
            </div>
            <div className="mt-3 space-y-2">
              {executionState.logs.slice(-5).map((log) => (
                <div
                  key={log.id}
                  className={cn(
                    "rounded-xl px-3 py-2 text-xs leading-5",
                    log.tone === "success"
                      ? "bg-emerald-50 text-emerald-800"
                      : log.tone === "warning"
                        ? "bg-amber-50 text-amber-800"
                        : log.tone === "error"
                          ? "bg-rose-50 text-rose-700"
                          : "bg-slate-50 text-slate-600",
                  )}
                >
                  {log.text}
                </div>
              ))}
              {!executionState.logs.length ? (
                <div className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500">正在生成执行日志...</div>
              ) : null}
            </div>
          </div>
          {executionState.status === "failed" ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-4 text-sm text-rose-800">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <p>执行失败，请重试或返回整理方案继续调整。</p>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {executionState.status === "failed" ? (
          <Button onClick={onRetry} className="rounded-xl bg-slate-950 text-white hover:bg-slate-900">
            重试
          </Button>
        ) : null}
        <Button variant="outline" onClick={onBackToPlan} className="rounded-xl border-slate-200 bg-white">
          返回整理方案
        </Button>
        <Button variant="outline" onClick={onViewLogs} className="rounded-xl border-slate-200 bg-white">
          查看日志
        </Button>
      </div>
    </div>
  );
}

function OrganizeCompleteSummary({
  summary,
  executionState,
  onEnterLibrary,
  onViewPendingFiles,
  onViewOrganizeRecords,
}: {
  summary: OrganizeSummaryCounts;
  executionState: OrganizeExecutionState;
  onEnterLibrary: () => void;
  onViewPendingFiles: () => void;
  onViewOrganizeRecords: () => void;
}) {
  const stats = [
    ["本次扫描文件数", summary.totalFiles],
    ["已归档数量", executionState.successFiles],
    ["仅索引数量", summary.indexOnlyCount],
    ["已复制数量", summary.copyCount],
    ["已移动数量", summary.moveCount],
    ["需要人工确认数量", summary.manualConfirmCount],
    ["失败数量", executionState.failedFiles],
  ] as const;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start gap-3 rounded-3xl border border-emerald-200 bg-emerald-50 px-4 py-4">
        <div className="rounded-2xl bg-white p-3 text-emerald-700 shadow-sm">
          <CheckCircle2 className="h-5 w-5" />
        </div>
        <div>
          <h4 className="text-lg font-semibold text-slate-950">整理完成，资料已进入资料库</h4>
          <p className="mt-1 text-sm leading-6 text-emerald-800">
            整理任务已完成，相关文件、索引和记录已经准备好，可以继续进入资料库。
          </p>
        </div>
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {stats.map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
            <p className="text-xs text-slate-500">{label}</p>
            <p className="mt-2 text-2xl font-semibold text-slate-950">{value}</p>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button onClick={onEnterLibrary} className="rounded-xl bg-slate-950 text-white hover:bg-slate-900">
          进入资料库
        </Button>
        <Button variant="outline" onClick={onViewPendingFiles} className="rounded-xl border-slate-200 bg-white">
          处理待确认文件
        </Button>
        <Button variant="outline" onClick={onViewOrganizeRecords} className="rounded-xl border-slate-200 bg-white">
          查看整理记录
        </Button>
      </div>
    </div>
  );
}

function SummaryChip({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 text-sm font-medium text-slate-900">{value}</p>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-3">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-2 break-words text-lg font-semibold text-slate-950">{value}</p>
    </div>
  );
}

export {
  ClassificationTemplateSelector,
  ConfirmPanel,
  DirectoryQuickEntry,
  organizeModes,
  modelModes,
  getOnboardingPrimaryButtonLabel,
};
