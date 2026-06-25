import test from "node:test";
import assert from "node:assert/strict";

import {
  defaultStoredOnboardingState,
  getOnboardingStepIndex,
  onboardingStorageKey,
  readStoredOnboardingState,
  resolveOnboardingState,
} from "../lib/onboarding/state.ts";
import { buildSetupStatusSummary } from "../lib/setup-status.ts";

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      values.set(key, String(value));
    },
    removeItem(key) {
      values.delete(key);
    },
    clear() {
      values.clear();
    },
  };
}

function withWindowStorage(storage, run) {
  const previousWindow = globalThis.window;
  globalThis.window = { localStorage: storage };
  try {
    return run();
  } finally {
    if (previousWindow === undefined) {
      delete globalThis.window;
    } else {
      globalThis.window = previousWindow;
    }
  }
}

test("resolveOnboardingState returns first-step defaults for a new user", () => {
  const state = resolveOnboardingState({});

  assert.equal(state.completed, false);
  assert.equal(state.currentStep, "choose_mode");
  assert.equal(getOnboardingStepIndex(state.currentStep) + 1, 1);
  assert.equal(state.aiMode, "cloud");
  assert.equal(state.safetyMode?.previewBeforeMove, true);
  assert.equal(state.safetyMode?.neverDeleteOriginal, true);
  assert.equal(state.safetyMode?.rollbackEnabled, true);
  assert.equal(state.safetyMode?.requireHumanConfirm, true);
});

test("completed=true remains authoritative even when other fields are missing", () => {
  const state = resolveOnboardingState({ stored: { completed: true } });
  const setup = buildSetupStatusSummary({ onboarding: state });

  assert.equal(state.completed, true);
  assert.equal(state.currentStep, "completed");
  assert.equal(state.hasConfiguredModel, true);
  assert.equal(state.hasSelectedDirectory, true);
  assert.equal(setup.completed, true);
  assert.notEqual(setup.nextAction, "继续配置");
});

test("half-configured users keep their saved currentStep", () => {
  const state = resolveOnboardingState({
    stored: {
      completed: false,
      currentStep: 3,
      aiMode: "cloud",
      cloudProvider: "deepseek",
    },
  });
  const setup = buildSetupStatusSummary({ onboarding: state });

  assert.equal(state.completed, false);
  assert.equal(state.currentStep, "select_directory");
  assert.equal(getOnboardingStepIndex(state.currentStep) + 1, 3);
  assert.equal(setup.nextAction, "继续配置");
  assert.equal(setup.nextHref, "/?onboarding=1");
});

test("legacy partial state receives defaults without losing user choices", () => {
  const state = resolveOnboardingState({
    stored: {
      completed: false,
      selectedMode: "auto",
      aiMode: "none",
      sourceDirectories: [{ path: "D:/docs", type: "watch", label: "资料" }],
    },
  });

  assert.equal(state.completed, false);
  assert.equal(state.selectedMode, "auto");
  assert.equal(state.scenario, "auto");
  assert.equal(state.aiMode, "none");
  assert.equal(state.archiveMode, "preview_only");
  assert.equal(state.classificationScheme, "office");
  assert.equal(state.safetyMode?.rollbackEnabled, true);
  assert.equal(state.sourceDirectories?.[0]?.path, "D:/docs");
});

test("invalid or empty localStorage onboarding payload falls back safely", () => {
  const invalid = withWindowStorage(memoryStorage({ [onboardingStorageKey]: "{not-json" }), () =>
    readStoredOnboardingState(),
  );
  const empty = withWindowStorage(memoryStorage({ [onboardingStorageKey]: "" }), () => readStoredOnboardingState());

  assert.equal(invalid, null);
  assert.equal(empty, null);
  assert.deepEqual(resolveOnboardingState({ stored: invalid }).safetyMode, defaultStoredOnboardingState.safetyMode);
  assert.equal(resolveOnboardingState({ stored: empty }).currentStep, "choose_mode");
});

test("out-of-range currentStep values are clamped while completed users stay completed", () => {
  const low = resolveOnboardingState({ stored: { completed: false, currentStep: 0 } });
  const high = resolveOnboardingState({ stored: { completed: false, currentStep: 999 } });
  const completed = resolveOnboardingState({ stored: { completed: true, currentStep: 999 } });

  assert.equal(low.currentStep, "choose_mode");
  assert.equal(high.currentStep, "confirm_organize");
  assert.equal(completed.currentStep, "completed");
  assert.equal(completed.completed, true);
});
