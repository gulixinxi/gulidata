import test from "node:test";
import assert from "node:assert/strict";

import {
  detectDesktopBridge,
  formatDesktopActionError,
  getDesktopActionLabel,
  getDesktopShellHintText,
  pickDesktopShellHandler,
} from "../lib/runtime/local-shell-core.mjs";

test("detectDesktopBridge prefers explicit desktop bridge", () => {
  const explicitBridge = {
    openFile: () => "open",
    revealInFolder: () => "reveal",
    moveToTrash: () => "trash",
  };

  const bridge = detectDesktopBridge({
    __GULIDATA_DESKTOP__: explicitBridge,
    electronAPI: {
      openFile: () => "electron-open",
    },
  });

  assert.equal(bridge, explicitBridge);
});

test("detectDesktopBridge falls back to electron api shape", () => {
  const runtime = {
    electronAPI: {
      openFile: () => "open",
      revealInFolder: () => "reveal",
      moveToTrash: () => "trash",
      chooseDirectory: () => "D:/资料",
      getDesktopEnvironment: () => ({ isPackaged: false }),
    },
  };

  const bridge = detectDesktopBridge(runtime);

  assert.equal(typeof bridge.openFile, "function");
  assert.equal(typeof bridge.revealInFolder, "function");
  assert.equal(typeof bridge.moveToTrash, "function");
  assert.equal(typeof bridge.chooseDirectory, "function");
  assert.equal(typeof bridge.getDesktopEnvironment, "function");
});

test("pickDesktopShellHandler selects the action-specific bridge handler", () => {
  const bridge = {
    openFile: () => "open",
    revealInFolder: () => "reveal",
    moveToTrash: () => "trash",
  };

  assert.equal(pickDesktopShellHandler(bridge, "openFile"), bridge.openFile);
  assert.equal(pickDesktopShellHandler(bridge, "revealInFolder"), bridge.revealInFolder);
  assert.equal(pickDesktopShellHandler(bridge, "moveToTrash"), bridge.moveToTrash);
});

test("getDesktopShellHintText explains unavailable desktop actions honestly", () => {
  assert.match(getDesktopShellHintText("openFile"), /打开本地文件/);
  assert.match(getDesktopShellHintText("revealInFolder"), /打开所在位置/);
  assert.match(getDesktopShellHintText("moveToTrash"), /系统回收站/);
});

test("getDesktopActionLabel maps desktop actions to clear labels", () => {
  assert.equal(getDesktopActionLabel("openFile"), "打开本地文件");
  assert.equal(getDesktopActionLabel("revealInFolder"), "打开所在位置");
  assert.equal(getDesktopActionLabel("moveToTrash"), "移入回收站");
});

test("formatDesktopActionError includes action and path context", () => {
  const message = formatDesktopActionError("moveToTrash", "D:/demo/report.pdf", new Error("系统拒绝访问"));
  assert.match(message, /移入回收站失败/);
  assert.match(message, /D:\/demo\/report\.pdf/);
  assert.match(message, /系统拒绝访问/);
});
