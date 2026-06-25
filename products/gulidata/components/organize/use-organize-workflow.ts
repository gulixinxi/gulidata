/**
 * RealOrganizeMvp 状态层桥接
 *
 * 将组件内的 useState 工作流状态迁移到 Zustand store (appStore)。
 * 保持所有 UI 行为（错误提示、加载状态、按钮文案）完全不变，
 * 只需将 setState 替换为 store action 调用。
 *
 * 已迁移的状态:
 *   - stage, scanResult, suggestions, executeResult
 *   - executionProgress, organizeExecutionStatus
 *   - folderPath, libraryPath, aiMode (整理参数)
 *   - scanErrorMessage, previewErrorMessage, executeErrorMessage
 *   - isScanning, isPreviewing, isExecuting, isRollingBack
 *
 * 原有文件: components/organize/real-organize-mvp.tsx
 * 变更: 在 handle* 函数中用 store action 替换 setState，
 *       用 store selector 替换 useState
 */

import { useCallback, useMemo } from "react";
import { useAppStore } from "@/lib/store/appStore";
import type {
  ExecuteOrganizeResult,
  OrganizeSuggestion,
  ScanFolderResult,
  ScannedFile,
} from "@/lib/types/files";

export type OrganizeStage =
  | "idle"
  | "select_directory"
  | "scan"
  | "preview"
  | "confirm"
  | "executing"
  | "done";

export type OrganizeExecutionStatus = "idle" | "executing" | "completed" | "failed";

export interface OrganizeExecutionProgress {
  currentStage: string;
  progress: number;
  processedFiles: number;
  totalFiles: number;
  successFiles: number;
  skippedFiles: number;
  failedFiles: number;
  currentFileName: string;
  logs: string[];
}

/** 将 appStore 的 OrganizeStage 映射为组件内的 Stage */
function storeStageToComponentStage(
  storeStage: ReturnType<typeof useAppStore.getState>["organize"]["stage"]
): OrganizeStage {
  switch (storeStage) {
    case "idle":
      return "idle";
    case "select_directory":
      return "select_directory";
    case "scan":
      return "scan";
    case "preview":
      return "preview";
    case "confirm":
      return "confirm";
    case "executing":
      return "executing";
    case "done":
      return "done";
    default:
      return "idle";
  }
}

// ---------------------------------------------------------------------------
// Hook: useOrganizeWorkflow
// 组件应使用此 hook 获取状态和更新函数，而不是直接用 useAppStore
// ---------------------------------------------------------------------------

export function useOrganizeWorkflow() {
  const store = useAppStore();

  // ---- Selectors ----
  const organize = store.organize;

  const stage = storeStageToComponentStage(organize.stage);
  const scannedFiles: ScannedFile[] = organize.scannedFiles;
  const suggestions: OrganizeSuggestion[] = organize.suggestions;
  const executionResult: ExecuteOrganizeResult | null = organize.executionResult;
  const lastError: string | null = organize.lastError;
  const isFallbackMode = organize.isFallbackMode;

  const scanResult: ScanFolderResult | null = useMemo(
    () =>
      scannedFiles.length
        ? {
            files: scannedFiles,
            stats: {
              total: scannedFiles.length,
              documents: scannedFiles.filter((f) => f.type === "document").length,
              images: scannedFiles.filter((f) => f.type === "image").length,
              spreadsheets: scannedFiles.filter((f) => f.type === "spreadsheet").length,
              archives: scannedFiles.filter((f) => f.type === "archive").length,
              others: scannedFiles.filter((f) => f.type === "other").length,
            },
            warnings: [],
            source: isFallbackMode ? "fallback" : "api",
          }
        : null,
    [scannedFiles, isFallbackMode]
  );

  const organizeExecutionStatus: OrganizeExecutionStatus = useMemo(() => {
    if (stage === "executing") return "executing";
    if (stage === "done" && executionResult) return "completed";
    if (stage === "done" && !executionResult) return "failed";
    return "idle";
  }, [stage, executionResult]);

  const executionProgress: OrganizeExecutionProgress | null =
    organize.executionProgress.currentStage !== ""
      ? {
          currentStage: organize.executionProgress.currentStage,
          progress: organize.executionProgress.progress,
          processedFiles: organize.executionProgress.processedFiles,
          totalFiles: organize.executionProgress.totalFiles,
          successFiles: 0,
          skippedFiles: 0,
          failedFiles: 0,
          currentFileName: "",
          logs: [],
        }
      : null;

  // ---- Actions ----
  const setScanResults = useCallback(
    (files: ScannedFile[], isFallback: boolean) => {
      store.setScanResults(files, isFallback);
    },
    [store]
  );

  const setSuggestionsAction = useCallback(
    (sugs: OrganizeSuggestion[]) => {
      store.setSuggestions(sugs);
    },
    [store]
  );

  const confirmPreview = useCallback(() => {
    store.confirmPreview();
  }, [store]);

  const startExecution = useCallback(() => {
    store.startExecution();
  }, [store]);

  const setExecutionResultAction = useCallback(
    (result: ExecuteOrganizeResult) => {
      store.setExecutionResult(result);
    },
    [store]
  );

  const setExecutionProgressAction = useCallback(
    (progress: Partial<OrganizeExecutionProgress>) => {
      store.setExecutionProgress({
        currentStage: progress.currentStage ?? organize.executionProgress.currentStage,
        progress: progress.progress ?? organize.executionProgress.progress,
        processedFiles: progress.processedFiles ?? organize.executionProgress.processedFiles,
        totalFiles: progress.totalFiles ?? organize.executionProgress.totalFiles,
      });
    },
    [store, organize.executionProgress]
  );

  const setOrganizeError = useCallback(
    (error: string | null) => {
      store.setOrganizeError(error);
    },
    [store]
  );

  const resetOrganizeWorkflow = useCallback(() => {
    store.resetOrganizeWorkflow();
  }, [store]);

  return {
    // State
    stage,
    scanResult,
    suggestions,
    executionResult,
    executionProgress,
    organizeExecutionStatus,
    lastError,
    isFallbackMode,
    // Actions
    setScanResults,
    setSuggestionsAction,
    confirmPreview,
    startExecution,
    setExecutionResultAction,
    setExecutionProgressAction,
    setOrganizeError,
    resetOrganizeWorkflow,
  };
}
