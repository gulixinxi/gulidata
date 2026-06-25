"use client";

import { useEffect } from "react";
import { notifyDesktopBridgeReady } from "@/lib/runtime/local-shell";

export function DesktopBridgeBootstrap() {
  useEffect(() => {
    if (typeof window === "undefined" || window.__GULIDATA_DESKTOP__) {
      return;
    }

    const invoke = window.__GULIDATA_TAURI__?.invoke ?? window.__TAURI__?.core?.invoke;
    if (!invoke) {
      return;
    }

    window.__GULIDATA_TAURI__ = { invoke };
    window.__GULIDATA_DESKTOP__ = {
      openFile: async (path: string) => {
        await invoke("open_file", { path });
      },
      revealInFolder: async (path: string) => {
        await invoke("reveal_in_folder", { path });
      },
      moveToTrash: async (path: string) => {
        await invoke("move_to_trash", { path });
      },
      chooseDirectory: async () => {
        return (await invoke("choose_directory")) as string | null;
      },
      getRuntimeConfig: async () => {
        return (await invoke("get_runtime_config")) as { apiOrigin?: string } | null;
      },
      getDesktopEnvironment: async () => {
        return (await invoke("get_desktop_environment")) as {
          isPackaged?: boolean;
          appDataDir?: string | null;
          runtime?: { apiOrigin?: string; apiPort?: number; apiHost?: string; updatedAt?: string } | null;
          defaultScanCandidates?: Array<{ label: string; path: string; exists: boolean; recommended: boolean }>;
        } | null;
      },
      openExternalUrl: async (url: string) => {
        await invoke("open_external_url", { url });
      },
    };

    const desktopBridge = window.__GULIDATA_DESKTOP__;
    Promise.resolve(desktopBridge.getRuntimeConfig?.())
      .then((runtime: { apiOrigin?: string; apiPort?: number; apiHost?: string; updatedAt?: string } | null | undefined) => {
        const apiOrigin = runtime?.apiOrigin?.replace(/\/$/, "");
        if (!apiOrigin) return;
        const previous = window.localStorage.getItem("gulidata-runtime-api-origin");
        window.__GULIDATA_RUNTIME__ = { ...runtime, apiOrigin };
        window.localStorage.setItem("gulidata-runtime-api-origin", apiOrigin);
        const isDevStaticPreview =
          (window.location.hostname === "127.0.0.1" || window.location.hostname === "localhost") &&
          window.location.port === "3000";

        if (!isDevStaticPreview && previous !== apiOrigin) {
          window.location.reload();
          return;
        }

        notifyDesktopBridgeReady();
      })
      .catch(() => {
        // The web build can run without a desktop runtime file.
      });

    notifyDesktopBridgeReady();
  }, []);

  return null;
}
