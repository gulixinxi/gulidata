"use client";

import { useMemo } from "react";
import { useDashboardHomeData } from "@/lib/api/dashboard";
import { useModelRuntimeStatus, useSettings } from "@/lib/api/settings";
import { useOnboardingState } from "@/hooks/useOnboardingState";
import { buildSetupStatusSummary } from "@/lib/setup-status";
import type { OnboardingState } from "@/lib/onboarding-storage";

export function useSetupStatus(onboardingOverride?: OnboardingState) {
  const { data: settings } = useSettings();
  const { data: dashboard } = useDashboardHomeData();
  const { data: modelRuntime } = useModelRuntimeStatus();
  const { state: onboarding } = useOnboardingState();
  const resolvedOnboarding = onboardingOverride || onboarding;

  return useMemo(
    () =>
      buildSetupStatusSummary({
        onboarding: resolvedOnboarding,
        settings: settings || undefined,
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
    [dashboard, modelRuntime, resolvedOnboarding, settings],
  );
}
