"use client";

import { useEffect, useState } from "react";
import {
  detectDesktopBridge,
  formatDesktopActionError,
  getDesktopShellHintText,
  pickDesktopShellHandler,
} from "./local-shell-core.mjs";

export type LocalShellAction = "openFile" | "revealInFolder" | "moveToTrash";
export const DESKTOP_BRIDGE_READY_EVENT = "gulidata:desktop-bridge-ready";

export interface LocalShellActionResult {
  ok: boolean;
  message?: string;
  code?: "unavailable" | "failed";
}

interface DesktopBridge {
  openFile?: (path: string) => Promise<void> | void;
  revealInFolder?: (path: string) => Promise<void> | void;
  moveToTrash?: (path: string) => Promise<void> | void;
  chooseDirectory?: () => Promise<string | null> | string | null;
  getRuntimeConfig?: () => Promise<GuliDataRuntimeConfig | null> | GuliDataRuntimeConfig | null;
  getDesktopEnvironment?: () => Promise<DesktopEnvironment | null> | DesktopEnvironment | null;
  openExternalUrl?: (url: string) => Promise<void> | void;
}

interface GuliDataRuntimeConfig {
  apiOrigin?: string;
  apiPort?: number;
  apiHost?: string;
  updatedAt?: string;
}

export interface DesktopScanCandidate {
  label: string;
  path: string;
  exists: boolean;
  recommended: boolean;
}

export interface DesktopEnvironment {
  isPackaged?: boolean;
  appDataDir?: string | null;
  runtime?: GuliDataRuntimeConfig | null;
  defaultScanCandidates?: DesktopScanCandidate[];
}

declare global {
  interface Window {
    __GULIDATA_DESKTOP__?: DesktopBridge;
    __GULIDATA_RUNTIME__?: GuliDataRuntimeConfig;
    __GULIDATA_TAURI__?: {
      invoke?: (command: string, args?: Record<string, unknown>) => Promise<unknown>;
    };
    __TAURI__?: {
      core?: {
        invoke?: (command: string, args?: Record<string, unknown>) => Promise<unknown>;
      };
    };
    electronAPI?: {
      openFile?: (path: string) => Promise<void> | void;
      revealInFolder?: (path: string) => Promise<void> | void;
      moveToTrash?: (path: string) => Promise<void> | void;
      chooseDirectory?: () => Promise<string | null> | string | null;
      getDesktopEnvironment?: () => Promise<DesktopEnvironment | null> | DesktopEnvironment | null;
      openExternalUrl?: (url: string) => Promise<void> | void;
    };
  }
}

function getDesktopBridge(): DesktopBridge | null {
  if (typeof window === "undefined") return null;
  return detectDesktopBridge(window) as DesktopBridge | null;
}

export function hasDesktopShellBridge(): boolean {
  return Boolean(getDesktopBridge());
}

export function notifyDesktopBridgeReady() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(DESKTOP_BRIDGE_READY_EVENT));
}

export function useDesktopShellAvailability(): boolean {
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    const sync = () => setAvailable(hasDesktopShellBridge());
    sync();

    window.addEventListener(DESKTOP_BRIDGE_READY_EVENT, sync);
    return () => {
      window.removeEventListener(DESKTOP_BRIDGE_READY_EVENT, sync);
    };
  }, []);

  return available;
}

export function useDesktopEnvironment(): {
  available: boolean;
  environment: DesktopEnvironment | null;
  loading: boolean;
} {
  const [environment, setEnvironment] = useState<DesktopEnvironment | null>(null);
  const [available, setAvailable] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let disposed = false;

    const sync = async () => {
      const bridge = getDesktopBridge();
      setAvailable(Boolean(bridge));

      if (!bridge?.getDesktopEnvironment) {
        if (!disposed) {
          setEnvironment(null);
          setLoading(false);
        }
        return;
      }

      setLoading(true);
      try {
        const next = await bridge.getDesktopEnvironment();
        if (!disposed) setEnvironment(next || null);
      } catch {
        if (!disposed) setEnvironment(null);
      } finally {
        if (!disposed) setLoading(false);
      }
    };

    void sync();
    window.addEventListener(DESKTOP_BRIDGE_READY_EVENT, sync);

    return () => {
      disposed = true;
      window.removeEventListener(DESKTOP_BRIDGE_READY_EVENT, sync);
    };
  }, []);

  return { available, environment, loading };
}

export function getDesktopShellHint(action: LocalShellAction): string {
  return getDesktopShellHintText(action);
}

export async function runLocalShellAction(
  action: LocalShellAction,
  path: string,
): Promise<LocalShellActionResult> {
  const bridge = getDesktopBridge();
  if (!bridge) {
    return {
      ok: false,
      code: "unavailable",
      message: getDesktopShellHint(action),
    };
  }

  const handler = pickDesktopShellHandler(bridge, action);

  if (!handler) {
    return {
      ok: false,
      code: "unavailable",
      message: getDesktopShellHint(action),
    };
  }

  try {
    await handler(path);
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      code: "failed",
      message: formatDesktopActionError(action, path, error),
    };
  }
}

export async function chooseLocalDirectory(): Promise<LocalShellActionResult & { path?: string }> {
  const bridge = getDesktopBridge();
  if (!bridge?.chooseDirectory) {
    return {
      ok: false,
      code: "unavailable",
      message: "当前是 Web 降级模式，请手动粘贴本机目录路径。",
    };
  }

  try {
    const path = await bridge.chooseDirectory();
    return path ? { ok: true, path } : { ok: false, code: "failed", message: "未选择目录。" };
  } catch (error) {
    return {
      ok: false,
      code: "failed",
      message: error instanceof Error && error.message ? error.message : "目录选择失败。",
    };
  }
}

export async function openExternalUrl(url: string): Promise<LocalShellActionResult> {
  const bridge = getDesktopBridge();

  try {
    if (bridge?.openExternalUrl) {
      await bridge.openExternalUrl(url);
      return { ok: true };
    }

    if (typeof window !== "undefined") {
      window.open(url, "_blank", "noopener,noreferrer");
      return { ok: true };
    }

    return { ok: false, code: "unavailable", message: "当前环境无法打开外部链接。" };
  } catch (error) {
    return {
      ok: false,
      code: "failed",
      message: error instanceof Error && error.message ? error.message : "外部链接打开失败。",
    };
  }
}
