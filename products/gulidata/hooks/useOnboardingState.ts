"use client";

import { useEffect, useMemo, useState } from "react";
import { useSettings, useUpdateSettings, useModelRuntimeStatus } from "@/lib/api/settings";
import { useRules } from "@/lib/api/rules";
import { useDashboardHomeData } from "@/lib/api/dashboard";
import {
  readStoredOnboardingState,
  resolveOnboardingState,
  toLegacyOnboardingState,
  writeStoredOnboardingState,
  type OnboardingState,
  type StoredOnboardingState,
} from "@/lib/onboarding-storage";

export function useOnboardingState() {
  const { data: settings } = useSettings();
  const { data: rules = [] } = useRules();
  const { data: dashboard } = useDashboardHomeData();
  const { data: modelRuntime } = useModelRuntimeStatus();
  const updateSettings = useUpdateSettings();
  const [storedState, setStoredState] = useState<StoredOnboardingState | null>(null);
  const [storageReady, setStorageReady] = useState(false);

  useEffect(() => {
    setStoredState(readStoredOnboardingState());
    setStorageReady(true);
  }, []);

  const state: OnboardingState = useMemo(
    () =>
      resolveOnboardingState({
        stored: storedState,
        settings: settings || undefined,
        rules,
        dashboard: dashboard
          ? {
              summary: {
                pendingFiles: dashboard.summary.pendingFiles,
                archivedFiles: dashboard.summary.archivedFiles,
              },
              activities: dashboard.activities,
            }
          : undefined,
        modelRuntime: modelRuntime || undefined,
      }),
    [dashboard, modelRuntime, rules, settings, storedState],
  );

  const persist = (patch: Partial<StoredOnboardingState>) => {
    const next = toLegacyOnboardingState({
      ...state,
      ...patch,
      completed:
        patch.completed ??
        state.completed ??
        Boolean(patch.currentStep === "completed" || state.currentStep === "completed"),
      currentStep: patch.currentStep ?? state.currentStep,
      lastUpdatedAt: new Date().toISOString(),
    });
    setStoredState(next);
    writeStoredOnboardingState(next);
    updateSettings.mutate({ onboarding_state: next });
  };

  return {
    state,
    storedState,
    setStoredState,
    persist,
    reload: () => {
      setStoredState(readStoredOnboardingState());
      setStorageReady(true);
    },
    isReady: storageReady && Boolean(settings),
  };
}
