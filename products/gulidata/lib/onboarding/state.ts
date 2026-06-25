import type { ArchiveListResponse } from "@/lib/api/archive";
import type { FilesListResponse } from "@/lib/api/files";
import type { ModelRuntimeStatus } from "@/lib/api/settings";
import type { SettingsBundle } from "@/lib/settings/schema";

export type OnboardingStepId =
  | "choose_mode"
  | "configure_model"
  | "select_directory"
  | "select_classification"
  | "scan_preview"
  | "confirm_organize"
  | "completed";

export type OnboardingMode = "temporary" | "longterm" | "scheduled" | "auto";
export type OnboardingModelMode = "none" | "local" | "cloud";
export type OnboardingScenario = "temporary" | "watch" | "scheduled" | "auto";
export type OnboardingArchiveMode = "library" | "in_place" | "preview_only";
export type OnboardingClassificationScheme = "office" | "accounting" | "safety" | "media" | "custom";
export type OnboardingDirectoryKey =
  | "desktop"
  | "downloads"
  | "documents"
  | "wechat"
  | "custom"
  | "nas";
export type OnboardingClassificationKey =
  | "general"
  | "office"
  | "accounting"
  | "safety"
  | "media"
  | "custom";

export interface StoredOnboardingState {
  completed?: boolean;
  currentStep?: OnboardingStepId | number | null;
  scenario?: OnboardingScenario | null;
  aiMode?: OnboardingModelMode | null;
  cloudProvider?: "deepseek" | "openai" | "gemini" | "tongyi" | null;
  localProvider?: "ollama" | null;
  localModel?: string | null;
  sourceDirectories?: Array<{
    path: string;
    type: "temporary" | "watch";
    label?: string | null;
  }> | null;
  archiveMode?: OnboardingArchiveMode | null;
  libraryPath?: string | null;
  classificationScheme?: OnboardingClassificationScheme | null;
  safetyMode?: {
    previewBeforeMove?: boolean;
    neverDeleteOriginal?: boolean;
    rollbackEnabled?: boolean;
    requireHumanConfirm?: boolean;
  } | null;
  selectedMode?: OnboardingMode | null;
  selectedModelMode?: OnboardingModelMode | null;
  selectedDirectory?: OnboardingDirectoryKey | null;
  customDirectoryPath?: string | null;
  selectedClassification?: OnboardingClassificationKey | null;
  hasScanResult?: boolean;
  hasConfirmedPlan?: boolean;
  hasArchiveIndex?: boolean;
  lastUpdatedAt?: string | null;
}

export interface OnboardingState extends StoredOnboardingState {
  completed: boolean;
  hasSelectedMode: boolean;
  hasConfiguredModel: boolean;
  hasSelectedDirectory: boolean;
  hasSelectedClassification: boolean;
  hasScanResult: boolean;
  hasConfirmedPlan: boolean;
  hasArchiveIndex: boolean;
  currentStep: OnboardingStepId;
}

export interface OnboardingStateInputs {
  stored?: StoredOnboardingState | null;
  settings?: SettingsBundle | null;
  rules?: Array<{ enabled?: boolean } | null> | null;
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
}

export const onboardingStorageKey = "gulidata:onboarding-state:v2";
export const onboardingOpenRequestKey = "gulidata:onboarding-open-request:v1";

export const defaultOnboardingSafetyMode = {
  previewBeforeMove: true,
  neverDeleteOriginal: true,
  rollbackEnabled: true,
  requireHumanConfirm: true,
} as const;

export const defaultStoredOnboardingState: StoredOnboardingState = {
  completed: false,
  currentStep: "choose_mode",
  scenario: "temporary",
  aiMode: "cloud",
  cloudProvider: "deepseek",
  localProvider: "ollama",
  localModel: "",
  sourceDirectories: [],
  archiveMode: "preview_only",
  libraryPath: "",
  classificationScheme: "office",
  safetyMode: defaultOnboardingSafetyMode,
  selectedMode: null,
  selectedModelMode: null,
  selectedDirectory: null,
  customDirectoryPath: null,
  selectedClassification: null,
  hasScanResult: false,
  hasConfirmedPlan: false,
  hasArchiveIndex: false,
  lastUpdatedAt: null,
};

export const onboardingStepOrder: OnboardingStepId[] = [
  "choose_mode",
  "configure_model",
  "select_directory",
  "select_classification",
  "scan_preview",
  "confirm_organize",
  "completed",
];

const onboardingWizardStepOrder: Exclude<OnboardingStepId, "completed">[] = [
  "choose_mode",
  "configure_model",
  "select_directory",
  "select_classification",
  "scan_preview",
  "confirm_organize",
];

export const onboardingStepMeta: Record<
  Exclude<OnboardingStepId, "completed">,
  { title: string; description: string; buttonLabel: string }
> = {
  choose_mode: {
    title: "选择整理场景",
    description: "临时整理、长期目录、定期整理或自动整理",
    buttonLabel: "开始整理向导",
  },
  configure_model: {
    title: "配置 AI 模型",
    description: "云端 DeepSeek、本地 Ollama 或暂不使用 AI",
    buttonLabel: "配置 AI 模型",
  },
  select_directory: {
    title: "选择资料目录",
    description: "桌面、下载、文档、微信文件、自定义目录和长期关注目录",
    buttonLabel: "选择资料目录",
  },
  select_classification: {
    title: "设置归档位置与分类方案",
    description: "移动到资料库、原目录新建分类文件夹或仅生成建议",
    buttonLabel: "设置归档方案",
  },
  scan_preview: {
    title: "扫描并预览建议",
    description: "只扫描并生成建议，不改动原文件",
    buttonLabel: "开始扫描并预览",
  },
  confirm_organize: {
    title: "确认整理方案，开始归档入库",
    description: "系统将按照你确认的方案建立索引、复制、移动或归档文件",
    buttonLabel: "开始归档入库",
  },
};

function countActivity(activities: Array<{ action?: string }> | undefined, action: string) {
  return activities?.some((item) => item.action === action) ?? false;
}

function normalizeScenario(mode?: OnboardingMode | null, current?: OnboardingScenario | null): OnboardingScenario {
  if (current) return current;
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

function normalizeCurrentStep(step: StoredOnboardingState["currentStep"], completed?: boolean): OnboardingStepId {
  if (completed) return "completed";
  if (typeof step === "number") {
    const index = Math.min(Math.max(Math.trunc(step), 1), onboardingWizardStepOrder.length) - 1;
    return onboardingWizardStepOrder[index] || "choose_mode";
  }
  if (typeof step === "string") {
    if (step === "completed") return "completed";
    if (/^\d+$/.test(step)) {
      return normalizeCurrentStep(Number(step), false);
    }
    if (onboardingStepOrder.includes(step as OnboardingStepId)) {
      return step as OnboardingStepId;
    }
  }
  return "choose_mode";
}

function normalizeStoredState(input?: StoredOnboardingState | null): StoredOnboardingState {
  const next: StoredOnboardingState = {
    ...defaultStoredOnboardingState,
    ...(input || {}),
  };

  next.completed = input?.completed ?? Boolean(input?.currentStep === "completed");
  next.currentStep = normalizeCurrentStep(input?.currentStep ?? null, next.completed);
  next.scenario = normalizeScenario(input?.selectedMode, input?.scenario ?? null);
  next.aiMode = input?.aiMode || input?.selectedModelMode || "cloud";
  next.cloudProvider = input?.cloudProvider || "deepseek";
  next.localProvider = input?.localProvider || "ollama";
  next.localModel = input?.localModel || "";
  next.sourceDirectories = input?.sourceDirectories || [];
  next.archiveMode = input?.archiveMode || "preview_only";
  next.libraryPath = input?.libraryPath || "";
  next.classificationScheme = input?.classificationScheme || "office";
  next.safetyMode = {
    ...defaultOnboardingSafetyMode,
    ...(input?.safetyMode || {}),
  };
  next.selectedMode = input?.selectedMode ?? null;
  next.selectedModelMode = input?.selectedModelMode ?? null;
  next.selectedDirectory = input?.selectedDirectory ?? null;
  next.customDirectoryPath = input?.customDirectoryPath ?? null;
  next.selectedClassification = input?.selectedClassification ?? null;
  next.hasScanResult = input?.hasScanResult ?? false;
  next.hasConfirmedPlan = input?.hasConfirmedPlan ?? false;
  next.hasArchiveIndex = input?.hasArchiveIndex ?? false;
  next.lastUpdatedAt = input?.lastUpdatedAt ?? null;
  return next;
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

export function resolveOnboardingState({
  stored,
  settings,
  rules,
  dashboard,
  files,
  archives,
  modelRuntime,
}: OnboardingStateInputs): OnboardingState {
  const rawState = settings?.onboarding_state ?? stored ?? null;
  const persistedState = normalizeStoredState(rawState);
  const enabledRulesCount = rules?.filter((rule) => rule?.enabled).length ?? 0;
  const next: StoredOnboardingState = normalizeStoredState(persistedState);
  if (next.completed) {
    return {
      ...next,
      completed: true,
      hasSelectedMode: true,
      hasConfiguredModel: true,
      hasSelectedDirectory: true,
      hasSelectedClassification: true,
      hasScanResult: true,
      hasConfirmedPlan: true,
      hasArchiveIndex: true,
      currentStep: "completed",
    };
  }

  const hasExplicitScenario = Boolean(rawState?.scenario);
  const hasSelectedMode = Boolean(next.selectedMode || hasExplicitScenario);
  const hasSelectedDirectory =
    Boolean(next.sourceDirectories?.length) || Boolean(next.selectedDirectory) || Boolean(settings?.scan_paths?.length);
  const hasSelectedClassification = Boolean(next.classificationScheme) || Boolean(next.selectedClassification) || enabledRulesCount > 0;
  const scanResultFromData =
    Boolean(dashboard?.summary?.pendingFiles && dashboard.summary.pendingFiles > 0) ||
    Boolean(files?.files?.length) ||
    countActivity(dashboard?.activities, "scan");
  const hasScanResult = next.hasScanResult || scanResultFromData;
  const confirmedPlanFromData =
    Boolean(dashboard?.summary?.archivedFiles && dashboard.summary.archivedFiles > 0) ||
    Boolean(archives?.files?.length) ||
    countActivity(dashboard?.activities, "archive");
  const hasConfirmedPlan = next.hasConfirmedPlan || confirmedPlanFromData;
  const hasArchiveIndex = next.hasArchiveIndex || Boolean(dashboard?.summary?.archivedFiles && dashboard.summary.archivedFiles > 0);

  const selectedModelMode = next.aiMode ?? next.selectedModelMode ?? null;
  let hasConfiguredModel = false;
  if (selectedModelMode === "none") {
    hasConfiguredModel = true;
  } else if (selectedModelMode === "local") {
    hasConfiguredModel = hasEnabledLocalProvider(settings, modelRuntime);
  } else if (selectedModelMode === "cloud") {
    hasConfiguredModel = hasEnabledCloudProvider(settings);
  } else {
    hasConfiguredModel = Boolean(
      modelRuntime?.local.installed ||
        modelRuntime?.cloud.ready ||
        settings?.has_ai_api_key ||
        settings?.ai_api_key ||
        settings?.ai_providers?.some((provider) => provider.enabled),
    );
  }

  let computedStep: OnboardingStepId = "choose_mode";
  if (!hasSelectedMode) {
    computedStep = "choose_mode";
  } else if (!hasConfiguredModel) {
    computedStep = "configure_model";
  } else if (!hasSelectedDirectory) {
    computedStep = "select_directory";
  } else if (!hasSelectedClassification) {
    computedStep = "select_classification";
  } else if (!hasScanResult) {
    computedStep = "scan_preview";
  } else if (!hasConfirmedPlan) {
    computedStep = "confirm_organize";
  } else if (!hasArchiveIndex) {
    computedStep = "confirm_organize";
  } else {
    computedStep = "completed";
  }
  const savedStep = normalizeCurrentStep(rawState?.currentStep ?? null, false);
  const hasSavedStep = rawState?.currentStep !== undefined && rawState.currentStep !== null;
  const currentStep =
    hasSavedStep && savedStep !== "completed" && computedStep !== "completed"
      ? onboardingStepOrder[Math.max(getOnboardingStepIndex(computedStep), getOnboardingStepIndex(savedStep))]
      : computedStep;

  return {
    ...next,
    completed: next.completed || currentStep === "completed",
    hasSelectedMode,
    hasConfiguredModel,
    hasSelectedDirectory,
    hasSelectedClassification,
    hasScanResult,
    hasConfirmedPlan,
    hasArchiveIndex,
    currentStep,
  };
}

// ---------------------------------------------------------------------------
// Bridge: Zustand store as primary storage
// Onboarding state is now stored in the unified appStore (localStorage key
// "gulidata:app-store:v1"). The legacy key is kept for migration only.
// ---------------------------------------------------------------------------
// eslint-disable-next-line import/order -- avoid circular dependency
import { useAppStore } from "@/lib/store/appStore";

export function readStoredOnboardingState(): StoredOnboardingState | null {
  if (typeof window === "undefined") return null;
  try {
    // Try Zustand store first (primary) — safe in browser, called after window check
    const storeState = useAppStore.getState();
    if (storeState) {
      const o = storeState.onboarding;
      if (o && (o.completed || o.currentStep !== undefined)) {
        return normalizeStoredState({
          completed: o.completed,
          currentStep: o.currentStep,
          selectedMode: o.selectedMode,
          selectedModelMode: o.selectedModelMode,
          selectedDirectory: o.selectedDirectory,
          customDirectoryPath: o.customDirectoryPath,
          selectedClassification: o.selectedClassification,
          aiMode: o.aiMode,
          cloudProvider: o.cloudProvider,
          localProvider: o.localProvider,
          localModel: o.localModel,
          sourceDirectories: o.sourceDirectories,
          archiveMode: o.archiveMode,
          libraryPath: o.libraryPath,
          classificationScheme: o.classificationScheme as StoredOnboardingState["classificationScheme"],
          safetyMode: o.safetyMode,
          hasScanResult: o.hasScanResult,
          hasConfirmedPlan: o.hasConfirmedPlan,
          hasArchiveIndex: o.hasArchiveIndex,
          lastUpdatedAt: o.lastUpdatedAt,
          scenario: (o.selectedMode ?? null) as StoredOnboardingState["scenario"],
        });
      }
    }
  } catch {
    // Fall through to legacy key
  }

  // Fallback to legacy key (migration)
  const raw = window.localStorage.getItem(onboardingStorageKey);
  if (!raw) return null;
  try {
    return normalizeStoredState(JSON.parse(raw) as StoredOnboardingState);
  } catch {
    return null;
  }
}

export function writeStoredOnboardingState(state: StoredOnboardingState): void {
  if (typeof window === "undefined") return;
  try {
    // Write to Zustand store (primary) — safe in browser, called after window check
    const store = useAppStore.getState();
    if (state.completed) {
      store.completeOnboarding();
    }
    if (state.currentStep && typeof state.currentStep === "string") store.setOnboardingStep(state.currentStep);
    if (state.selectedMode) store.setOnboardingMode(state.selectedMode);
    if (state.selectedModelMode) store.setOnboardingModelMode(state.selectedModelMode);
    if (state.selectedDirectory) store.setOnboardingDirectory(state.selectedDirectory, state.customDirectoryPath);
    if (state.selectedClassification) store.setOnboardingClassification(state.selectedClassification);
    if (state.aiMode) store.setOnboardingModelMode(state.aiMode);
    if (state.sourceDirectories) store.setOnboardingSourceDirectory(state.sourceDirectories);
    if (state.libraryPath) store.setOnboardingLibraryPath(state.libraryPath);
    if (state.safetyMode) store.setOnboardingSafetyMode(state.safetyMode);
  } catch {
    // Store write failed, continue to legacy key
  }
  // Also persist to legacy key for backward compatibility during migration
  window.localStorage.setItem(onboardingStorageKey, JSON.stringify(normalizeStoredState(state)));
}

export function requestOnboardingOpen(step: OnboardingStepId | "current" = "current"): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(onboardingOpenRequestKey, step);
}

export function consumeOnboardingOpenRequest(): OnboardingStepId | "current" | null {
  if (typeof window === "undefined") return null;
  const value = window.localStorage.getItem(onboardingOpenRequestKey) as OnboardingStepId | "current" | null;
  if (!value) return null;
  window.localStorage.removeItem(onboardingOpenRequestKey);
  return value;
}

export function clearOnboardingOpenRequest(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(onboardingOpenRequestKey);
}

export function getOnboardingPrimaryButtonLabel(step: OnboardingStepId): string {
  return step === "completed" ? "进入资料库" : onboardingStepMeta[step].buttonLabel;
}

export function getOnboardingStepIndex(step: OnboardingStepId): number {
  return onboardingStepOrder.indexOf(step);
}

export function getOnboardingStepByModelMode(mode: OnboardingModelMode | null | undefined): string {
  if (mode === "none") return "不使用 AI";
  if (mode === "local") return "本地 Ollama";
  if (mode === "cloud") return "云端模型";
  return "待选择";
}

export function getOnboardingModeLabel(mode: OnboardingMode | null | undefined): string {
  switch (mode) {
    case "temporary":
      return "临时整理";
    case "longterm":
      return "长期目录";
    case "scheduled":
      return "定期整理";
    case "auto":
      return "自动整理";
    default:
      return "待选择";
  }
}

export function getOnboardingDirectoryLabel(directory: OnboardingDirectoryKey | null | undefined): string {
  switch (directory) {
    case "desktop":
      return "桌面";
    case "downloads":
      return "下载";
    case "documents":
      return "文档";
    case "wechat":
      return "微信文件";
    case "custom":
      return "自定义目录";
    case "nas":
      return "NAS 目录";
    default:
      return "待选择";
  }
}

export function getOnboardingDirectoryDisplayLabel(
  directory: OnboardingDirectoryKey | null | undefined,
  customDirectoryPath?: string | null,
): string {
  if (directory === "custom" && customDirectoryPath?.trim()) {
    return `自定义目录 · ${customDirectoryPath.trim()}`;
  }
  return getOnboardingDirectoryLabel(directory);
}

export function getOnboardingClassificationLabel(classification: OnboardingClassificationKey | null | undefined): string {
  switch (classification) {
    case "general":
      return "默认通用分类";
    case "office":
      return "办公资料分类";
    case "accounting":
      return "会计行业分类";
    case "safety":
      return "安环行业分类";
    case "media":
      return "自媒体资料分类";
    case "custom":
      return "自定义分类";
    default:
      return "待选择";
  }
}

export function getOnboardingNextStep(step: OnboardingStepId): OnboardingStepId {
  const index = getOnboardingStepIndex(step);
  return onboardingStepOrder[Math.min(index + 1, onboardingStepOrder.length - 1)];
}

export function toLegacyOnboardingState(state: StoredOnboardingState): StoredOnboardingState {
  return normalizeStoredState(state);
}
