export function detectDesktopBridge(runtime) {
  if (!runtime) return null;
  if (runtime.__GULIDATA_DESKTOP__) return runtime.__GULIDATA_DESKTOP__;
  if (runtime.electronAPI) {
    return {
      openFile: runtime.electronAPI.openFile,
      revealInFolder: runtime.electronAPI.revealInFolder,
      moveToTrash: runtime.electronAPI.moveToTrash,
      chooseDirectory: runtime.electronAPI.chooseDirectory,
      getRuntimeConfig: runtime.electronAPI.getRuntimeConfig,
      getDesktopEnvironment: runtime.electronAPI.getDesktopEnvironment,
      openExternalUrl: runtime.electronAPI.openExternalUrl,
    };
  }
  return null;
}

export function pickDesktopShellHandler(bridge, action) {
  if (!bridge) return undefined;
  if (action === "openFile") return bridge.openFile;
  if (action === "moveToTrash") return bridge.moveToTrash;
  return bridge.revealInFolder;
}

export function getDesktopShellHintText(action) {
  if (action === "openFile") {
    return "当前运行在浏览器环境，打开本地文件需要 Electron/Tauri 或本地桥接能力。";
  }
  if (action === "moveToTrash") {
    return "当前运行在浏览器环境，移入系统回收站需要 Electron/Tauri 或本地桥接能力。";
  }
  return "当前运行在浏览器环境，打开所在位置需要 Electron/Tauri 或本地桥接能力。";
}

export function getDesktopActionLabel(action) {
  if (action === "openFile") return "打开本地文件";
  if (action === "moveToTrash") return "移入回收站";
  return "打开所在位置";
}

export function formatDesktopActionError(action, path, cause) {
  const label = getDesktopActionLabel(action);
  const targetPath = (path || "").trim() || "当前路径";
  const reason = cause instanceof Error && cause.message ? cause.message : "桌面动作执行失败。";
  return `${label}失败：${targetPath}。${reason}`;
}
