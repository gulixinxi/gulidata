/**
 * GuliData unified application state store.
 *
 * Architecture:
 * - Zustand is the single source of truth for client-side state.
 * - The `persist` middleware syncs onboarding + organize state to localStorage.
 * - React Query continues to handle server state; Zustand handles client UI state.
 * - Components should read from this store, not from localStorage directly.
 *
 * Previous state scattered across:
 *   - lib/onboarding/state.ts (localStorage direct I/O)
 *   - lib/organize-history.ts (localStorage direct I/O)
 *   - component-level useState in organize/, home/, etc.
 */

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type {
  FileAsset,
  OrganizeRecord,
  OrganizeSuggestion,
  ScannedFile,
} from "@/lib/types/files";
import type { OnboardingStepId } from "@/lib/onboarding/state";

// ---------------------------------------------------------------------------
// Onboarding slice types
// ---------------------------------------------------------------------------

export type OnboardingMode = "temporary" | "longterm" | "scheduled" | "auto";
export type OnboardingModelMode = "none" | "local" | "cloud";
export type OnboardingClassificationKey =
  | "general"
  | "office"
  | "accounting"
  | "safety"
  | "media"
  | "custom";
export type OnboardingDirectoryKey =
  | "desktop"
  | "downloads"
  | "documents"
  | "wechat"
  | "custom"
  | "nas";

export interface OnboardingPersistState {
  completed: boolean;
  currentStep: OnboardingStepId;
  selectedMode: OnboardingMode | null;
  selectedModelMode: OnboardingModelMode | null;
  selectedDirectory: OnboardingDirectoryKey | null;
  customDirectoryPath: string | null;
  selectedClassification: OnboardingClassificationKey | null;
  aiMode: OnboardingModelMode;
  cloudProvider: "deepseek" | "openai" | "gemini" | "tongyi";
  localProvider: "ollama";
  localModel: string;
  sourceDirectories: Array<{
    path: string;
    type: "temporary" | "watch";
    label?: string | null;
  }>;
  archiveMode: "library" | "in_place" | "preview_only";
  libraryPath: string;
  classificationScheme: string;
  safetyMode: {
    previewBeforeMove: boolean;
    neverDeleteOriginal: boolean;
    rollbackEnabled: boolean;
    requireHumanConfirm: boolean;
  };
  hasScanResult: boolean;
  hasConfirmedPlan: boolean;
  hasArchiveIndex: boolean;
  lastUpdatedAt: string | null;
}

// ---------------------------------------------------------------------------
// Organize workflow slice types
// ---------------------------------------------------------------------------

export type OrganizeStage =
  | "idle"
  | "select_directory"
  | "scan"
  | "preview"
  | "confirm"
  | "executing"
  | "done";

export interface OrganizeWorkflowState {
  /** Current stage in the scan→preview→confirm→execute flow */
  stage: OrganizeStage;
  /** Directory the user selected to scan */
  selectedDirectory: string | null;
  /** Raw scan results */
  scannedFiles: ScannedFile[];
  /** AI-generated categorize suggestions */
  suggestions: OrganizeSuggestion[];
  /** The execution result after confirmation */
  executionResult: import("@/lib/types/files").ExecuteOrganizeResult | null;
  /** Error from the most recent step */
  lastError: string | null;
  /** Was the last scan/run a fallback/mock run? */
  isFallbackMode: boolean;
  /** Progress during execution */
  executionProgress: {
    currentStage: string;
    progress: number;
    processedFiles: number;
    totalFiles: number;
  };
}

// ---------------------------------------------------------------------------
// App-level slice types
// ---------------------------------------------------------------------------

export interface AppPersistState {
  /** Onboarding state (persisted) */
  onboarding: OnboardingPersistState;
  /** Organize history records (persisted) */
  organizeHistory: OrganizeRecord[];
  /** Local file assets derived from organize history (persisted) */
  localAssets: FileAsset[];
}

export interface AppEphemeralState {
  /** Organize workflow (not persisted separately — stage drives visibility) */
  organize: OrganizeWorkflowState;
  /** Whether onboarding wizard is currently open */
  wizardOpen: boolean;
  /** The step to open the wizard at */
  wizardInitialStep: OnboardingStepId;
}

// ---------------------------------------------------------------------------
// Default values
// ---------------------------------------------------------------------------

const defaultOnboarding: OnboardingPersistState = {
  completed: false,
  currentStep: "choose_mode",
  selectedMode: null,
  selectedModelMode: "cloud",
  selectedDirectory: null,
  customDirectoryPath: null,
  selectedClassification: null,
  aiMode: "cloud",
  cloudProvider: "deepseek",
  localProvider: "ollama",
  localModel: "",
  sourceDirectories: [],
  archiveMode: "preview_only",
  libraryPath: "",
  classificationScheme: "office",
  safetyMode: {
    previewBeforeMove: true,
    neverDeleteOriginal: true,
    rollbackEnabled: true,
    requireHumanConfirm: true,
  },
  hasScanResult: false,
  hasConfirmedPlan: false,
  hasArchiveIndex: false,
  lastUpdatedAt: null,
};

const defaultOrganizeWorkflow: OrganizeWorkflowState = {
  stage: "idle",
  selectedDirectory: null,
  scannedFiles: [],
  suggestions: [],
  executionResult: null,
  lastError: null,
  isFallbackMode: false,
  executionProgress: {
    currentStage: "",
    progress: 0,
    processedFiles: 0,
    totalFiles: 0,
  },
};

// ---------------------------------------------------------------------------
// Combined store type
// ---------------------------------------------------------------------------

export type AppStore = AppPersistState & AppEphemeralState;

export type AppStoreActions = {
  // ---- Onboarding actions ----
  setOnboardingStep: (step: OnboardingStepId) => void;
  setOnboardingMode: (mode: OnboardingMode) => void;
  setOnboardingDirectory: (
    dir: OnboardingDirectoryKey,
    customPath?: string | null
  ) => void;
  setOnboardingClassification: (c: OnboardingClassificationKey) => void;
  setOnboardingModelMode: (mode: OnboardingModelMode) => void;
  setOnboardingCloudProvider: (
    p: "deepseek" | "openai" | "gemini" | "tongyi"
  ) => void;
  setOnboardingLocalModel: (model: string) => void;
  setOnboardingLibraryPath: (path: string) => void;
  setOnboardingSourceDirectory: (
    dirs: OnboardingPersistState["sourceDirectories"]
  ) => void;
  setOnboardingSafetyMode: (
    mode: Partial<OnboardingPersistState["safetyMode"]>
  ) => void;
  completeOnboarding: () => void;
  resetOnboarding: () => void;

  // ---- Organize workflow actions ----
  startOrganizeWorkflow: (directory: string) => void;
  setScanResults: (
    files: ScannedFile[],
    isFallback: boolean
  ) => void;
  setSuggestions: (suggestions: OrganizeSuggestion[]) => void;
  confirmPreview: () => void;
  startExecution: () => void;
  setExecutionResult: (
    result: import("@/lib/types/files").ExecuteOrganizeResult
  ) => void;
  setExecutionProgress: (
    progress: OrganizeWorkflowState["executionProgress"]
  ) => void;
  setOrganizeError: (error: string | null) => void;
  resetOrganizeWorkflow: () => void;

  // ---- Organize history actions ----
  appendOrganizeRecords: (
    records: OrganizeRecord[]
  ) => void;
  clearOrganizeHistory: () => void;

  // ---- Wizard actions ----
  openWizard: (step?: OnboardingStepId) => void;
  closeWizard: () => void;
};

export type AppStoreFull = AppStore & AppStoreActions;

// ---------------------------------------------------------------------------
// Store implementation
// ---------------------------------------------------------------------------

const STORAGE_KEY = "gulidata:app-store:v1";

export const useAppStore = create<AppStoreFull>()(
  persist(
    (set, get) => ({
      // ---- Default state ----
      onboarding: { ...defaultOnboarding },
      organizeHistory: [],
      localAssets: [],
      organize: { ...defaultOrganizeWorkflow },
      wizardOpen: false,
      wizardInitialStep: "choose_mode",

      // ========================
      // ONBOARDING ACTIONS
      // ========================

      setOnboardingStep: (step) =>
        set((s) => ({
          onboarding: {
            ...s.onboarding,
            currentStep: step,
            lastUpdatedAt: new Date().toISOString(),
          },
        })),

      setOnboardingMode: (mode) =>
        set((s) => ({
          onboarding: {
            ...s.onboarding,
            selectedMode: mode,
            lastUpdatedAt: new Date().toISOString(),
          },
        })),

      setOnboardingDirectory: (dir, customPath = null) =>
        set((s) => ({
          onboarding: {
            ...s.onboarding,
            selectedDirectory: dir,
            customDirectoryPath: customPath,
            lastUpdatedAt: new Date().toISOString(),
          },
        })),

      setOnboardingClassification: (c) =>
        set((s) => ({
          onboarding: {
            ...s.onboarding,
            selectedClassification: c,
            lastUpdatedAt: new Date().toISOString(),
          },
        })),

      setOnboardingModelMode: (mode) =>
        set((s) => ({
          onboarding: {
            ...s.onboarding,
            selectedModelMode: mode,
            aiMode: mode,
            lastUpdatedAt: new Date().toISOString(),
          },
        })),

      setOnboardingCloudProvider: (p) =>
        set((s) => ({
          onboarding: {
            ...s.onboarding,
            cloudProvider: p,
            lastUpdatedAt: new Date().toISOString(),
          },
        })),

      setOnboardingLocalModel: (model) =>
        set((s) => ({
          onboarding: {
            ...s.onboarding,
            localModel: model,
            lastUpdatedAt: new Date().toISOString(),
          },
        })),

      setOnboardingLibraryPath: (path) =>
        set((s) => ({
          onboarding: {
            ...s.onboarding,
            libraryPath: path,
            lastUpdatedAt: new Date().toISOString(),
          },
        })),

      setOnboardingSourceDirectory: (dirs) =>
        set((s) => ({
          onboarding: {
            ...s.onboarding,
            sourceDirectories: dirs,
            lastUpdatedAt: new Date().toISOString(),
          },
        })),

      setOnboardingSafetyMode: (mode) =>
        set((s) => ({
          onboarding: {
            ...s.onboarding,
            safetyMode: { ...s.onboarding.safetyMode, ...mode },
            lastUpdatedAt: new Date().toISOString(),
          },
        })),

      completeOnboarding: () =>
        set((s) => ({
          onboarding: {
            ...s.onboarding,
            completed: true,
            currentStep: "completed" as OnboardingStepId,
            lastUpdatedAt: new Date().toISOString(),
          },
        })),

      resetOnboarding: () =>
        set({
          onboarding: { ...defaultOnboarding },
          wizardOpen: false,
        }),

      // ========================
      // ORGANIZE WORKFLOW ACTIONS
      // ========================

      startOrganizeWorkflow: (directory) =>
        set({
          organize: {
            ...defaultOrganizeWorkflow,
            stage: "select_directory",
            selectedDirectory: directory,
          },
        }),

      setScanResults: (files, isFallback) =>
        set((s) => ({
          organize: {
            ...s.organize,
            stage: "scan",
            scannedFiles: files,
            isFallbackMode: isFallback,
            lastError: null,
          },
        })),

      setSuggestions: (suggestions) =>
        set((s) => ({
          organize: {
            ...s.organize,
            stage: "preview",
            suggestions,
            lastError: null,
          },
        })),

      confirmPreview: () =>
        set((s) => ({
          organize: { ...s.organize, stage: "confirm" },
        })),

      startExecution: () =>
        set((s) => ({
          organize: {
            ...s.organize,
            stage: "executing",
            executionProgress: {
              currentStage: "preparing",
              progress: 0,
              processedFiles: 0,
              totalFiles: s.organize.suggestions.length,
            },
          },
        })),

      setExecutionResult: (result) => {
        const { appendOrganizeRecords } = get();
        // Auto-append records to history
        if (result.records.length > 0) {
          appendOrganizeRecords(result.records);
        }
        set({
          organize: {
            ...get().organize,
            stage: "done",
            executionResult: result,
            lastError: null,
          },
        });
      },

      setExecutionProgress: (progress) =>
        set((s) => ({
          organize: {
            ...s.organize,
            executionProgress: progress,
          },
        })),

      setOrganizeError: (error) =>
        set((s) => ({
          organize: { ...s.organize, lastError: error },
        })),

      resetOrganizeWorkflow: () =>
        set({
          organize: { ...defaultOrganizeWorkflow },
        }),

      // ========================
      // ORGANIZE HISTORY ACTIONS
      // ========================

      appendOrganizeRecords: (records) => {
        const existingHistory = get().organizeHistory;
        const existingAssets = get().localAssets;

        const newHistory = [...records, ...existingHistory].slice(0, 200);

        // Rebuild assets from success records
        const newAssetsByPath = new Map(
          existingAssets.map((a) => [a.archivePath || a.sourcePath, a])
        );
        for (const record of records) {
          if (
            record.status === "success" &&
            record.action !== "skip" &&
            record.action !== "keep"
          ) {
            newAssetsByPath.set(record.sourcePath, {
              id: `asset-${record.id}`,
              name: record.fileName,
              category: record.category,
              tags: record.tags,
              sourcePath: record.sourcePath,
              archivePath: record.targetPath,
              summary:
                record.summary ||
                `${record.fileName} 已按 ${record.category} 归入资料库。`,
              ocrStatus: "pending",
              createdAt: record.createdAt,
              updatedAt: record.createdAt,
              riskFlags: record.riskFlags,
              rollbackId: record.rollbackId,
            });
          }
        }

        set({
          organizeHistory: newHistory,
          localAssets: Array.from(newAssetsByPath.values()).slice(0, 200),
        });
      },

      clearOrganizeHistory: () =>
        set({ organizeHistory: [], localAssets: [] }),

      // ========================
      // WIZARD ACTIONS
      // ========================

      openWizard: (step = "choose_mode") =>
        set({ wizardOpen: true, wizardInitialStep: step }),

      closeWizard: () => set({ wizardOpen: false }),
    }),
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      // Only persist these slices — ephemeral UI state lives in the store directly
      partialize: (state): Partial<AppPersistState> => ({
        onboarding: state.onboarding,
        organizeHistory: state.organizeHistory,
        localAssets: state.localAssets,
      }),
    }
  )
);

// ---------------------------------------------------------------------------
// Convenience selectors
// ---------------------------------------------------------------------------

/** Current organize workflow stage */
export const selectOrganizeStage = (s: AppStore) => s.organize.stage;

/** Whether any organize workflow is in progress */
export const selectIsOrganizing = (s: AppStore) =>
  s.organize.stage !== "idle" && s.organize.stage !== "done";

/** Onboarding completed */
export const selectOnboardingCompleted = (s: AppStore) =>
  s.onboarding.completed;

/** Count of pending organize records (not yet executed) */
export const selectPendingCount = (s: AppStore) =>
  s.organize.suggestions.filter((sg) => sg.selected).length;
