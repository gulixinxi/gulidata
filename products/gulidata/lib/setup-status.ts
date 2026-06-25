import type { ArchiveListResponse } from "@/lib/api/archive";
import type { FilesListResponse } from "@/lib/api/files";
import type { ModelRuntimeStatus } from "@/lib/api/settings";
import type { SettingsBundle } from "@/lib/settings/schema";
import type { OnboardingState } from "@/lib/onboarding-storage";

export interface SetupStatusSummary {
  workspaceName: string;
  directoryCount: number;
  aiLabel: string;
  libraryLabel: string;
  pendingCount: number;
  archivedCount: number;
  searchableCount: number;
  completed: boolean;
  currentStep: OnboardingState["currentStep"];
  nextAction: string;
  nextHref?: string;
  health: {
    aiReady: boolean;
    libraryReady: boolean;
    rollbackReady: boolean;
    hasDirectories: boolean;
  };
}

function hasEnabledCloudProvider(settings?: SettingsBundle | null) {
  return Boolean(
    settings?.has_ai_api_key ||
      settings?.ai_api_key ||
      settings?.ai_providers?.some((provider) => provider.enabled && provider.provider !== "local" && provider.has_api_key),
  );
}

function hasEnabledLocalProvider(settings?: SettingsBundle | null, modelRuntime?: ModelRuntimeStatus | null) {
  return Boolean(
    modelRuntime?.local.installed ||
      modelRuntime?.local.reachable ||
      settings?.ai_providers?.some((provider) => provider.enabled && provider.provider === "local"),
  );
}

export function buildSetupStatusSummary({
  onboarding,
  settings,
  dashboard,
  files,
  archives,
  modelRuntime,
}: {
  onboarding: OnboardingState;
  settings?: SettingsBundle | null;
  dashboard?: {
    summary?: {
      pendingFiles?: number;
      archivedFiles?: number;
    };
    activities?: Array<{ action?: string }>;
  } | null;
  files?: FilesListResponse | null;
  archives?: ArchiveListResponse | null;
  modelRuntime?: ModelRuntimeStatus | null;
}): SetupStatusSummary {
  const directoryCount = settings?.scan_paths?.length || onboarding.sourceDirectories?.length || 0;
  const pendingCount = dashboard?.summary?.pendingFiles ?? files?.files?.length ?? 0;
  const archivedCount = dashboard?.summary?.archivedFiles ?? archives?.files?.length ?? 0;
  const searchableCount = archivedCount || (dashboard?.activities || []).filter((item) => item.action === "archive").length || 0;
  const cloudReady = hasEnabledCloudProvider(settings);
  const localReady = hasEnabledLocalProvider(settings, modelRuntime);
  const aiLabel =
    onboarding.aiMode === "none"
      ? "未启用"
      : onboarding.aiMode === "local"
        ? localReady
          ? "本地 Ollama"
          : "本地 Ollama / 未就绪"
        : cloudReady
          ? `云端模型 · ${onboarding.cloudProvider || "DeepSeek"}`
          : "云端模型 / 未配置";
  const libraryLabel = onboarding.libraryPath || settings?.workspace_name || "未设置";
  const completed = Boolean(onboarding.completed || onboarding.currentStep === "completed");
  const hasDirectories = directoryCount > 0;
  const nextAction = !completed
    ? "继续配置"
    : pendingCount > 0
      ? "进入待整理工作台"
      : archivedCount > 0
        ? "开始 AI 搜索"
        : hasDirectories
          ? "添加长期目录"
          : "添加资料目录";

  const nextHref = !completed
    ? "/?onboarding=1"
    : pendingCount > 0
      ? "/organize?tab=workbench"
      : archivedCount > 0
        ? "/search"
        : hasDirectories
          ? "/organize?tab=temp"
          : "/settings";

  return {
    workspaceName: settings?.workspace_name || "默认空间",
    directoryCount,
    aiLabel,
    libraryLabel,
    pendingCount,
    archivedCount,
    searchableCount,
    completed,
    currentStep: onboarding.currentStep,
    nextAction,
    nextHref,
    health: {
      aiReady: onboarding.aiMode === "none" || cloudReady || localReady,
      libraryReady: Boolean(onboarding.libraryPath || settings?.workspace_settings?.scan_paths?.length || settings?.home_page === "/assets"),
      rollbackReady: Boolean(onboarding.safetyMode?.rollbackEnabled),
      hasDirectories,
    },
  };
}
