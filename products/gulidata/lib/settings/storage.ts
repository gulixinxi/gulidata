import type { SettingsBundle, UserPreferences } from "@/lib/settings/schema";

export const preferenceStorageKeys = {
  userPreferences: "gulidata.user-preferences",
} as const;

export function readStoredUserPreferences(): Partial<UserPreferences> | null {
  if (typeof window === "undefined") {
    return null;
  }

  const raw = window.localStorage.getItem(preferenceStorageKeys.userPreferences);
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as Partial<UserPreferences>;
  } catch {
    return null;
  }
}

export function writeStoredUserPreferences(settings: SettingsBundle): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(
    preferenceStorageKeys.userPreferences,
    JSON.stringify(settings.user_preferences),
  );
}
