import { access } from "node:fs/promises";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { getWindowsCargoBin, getWindowsMsvcToolBin, withRustPath } from "./desktop-runtime-utils.mjs";

const cwd = process.cwd();
const tauriDir = path.join(cwd, "src-tauri");
const tauriConfigPath = path.join(tauriDir, "tauri.conf.json");
const tauriMainPath = path.join(tauriDir, "src", "main.rs");
const tauriCapabilityPath = path.join(tauriDir, "capabilities", "default.json");
const envWithRustPath = withRustPath();
const require = createRequire(import.meta.url);
const requiredDesktopCommands = [
  "choose_directory",
  "get_desktop_environment",
  "get_runtime_config",
  "reveal_in_folder",
  "open_file",
  "open_external_url",
  "move_to_trash",
];

function checkCommand(command, args = ["--version"]) {
  const result = spawnSync(command, args, {
    encoding: "utf8",
    shell: process.platform === "win32",
    env: envWithRustPath,
  });

  if (result.error) {
    return {
      ok: false,
      detail: result.error.message,
    };
  }

  if (result.status !== 0) {
    return {
      ok: false,
      detail: (result.stderr || result.stdout || "").trim() || `退出码 ${result.status}`,
    };
  }

  return {
    ok: true,
    detail: (result.stdout || result.stderr || "").trim(),
  };
}

function checkLocalTauriCli() {
  try {
    const packageJsonPath = require.resolve("@tauri-apps/cli/package.json");
    const binDir = path.join(path.dirname(packageJsonPath), "..", "..", ".bin");
    const localCommand = process.platform === "win32" ? path.join(binDir, "tauri.cmd") : path.join(binDir, "tauri");

    if (!fs.existsSync(localCommand)) {
      return {
        ok: false,
        detail: "本地已安装 @tauri-apps/cli，但未找到可执行入口。",
      };
    }

    return checkCommand(localCommand);
  } catch {
    return {
      ok: false,
      detail: "本地未安装 @tauri-apps/cli。",
    };
  }
}

function checkWindowsLinker() {
  if (process.platform !== "win32") {
    return {
      ok: true,
      detail: "非 Windows 平台，不需要单独检查 link.exe。",
    };
  }

  const msvcBin = getWindowsMsvcToolBin();
  if (msvcBin && fs.existsSync(path.join(msvcBin, "link.exe"))) {
    return {
      ok: true,
      detail: `link.exe 可用：${path.join(msvcBin, "link.exe")}`,
    };
  }

  return {
    ok: false,
    detail: "未找到 MSVC linker link.exe。",
  };
}

async function checkPathExists(targetPath) {
  try {
    await access(targetPath);
    return true;
  } catch {
    return false;
  }
}

function readJsonFile(targetPath) {
  try {
    return {
      ok: true,
      value: JSON.parse(fs.readFileSync(targetPath, "utf8")),
    };
  } catch (error) {
    return {
      ok: false,
      detail: error.message,
    };
  }
}

function checkTauriConfig() {
  const parsed = readJsonFile(tauriConfigPath);
  if (!parsed.ok) {
    return {
      ok: false,
      detail: `配置无法解析：${parsed.detail}`,
    };
  }

  const config = parsed.value;
  const resourceMap = config.bundle?.resources ?? {};
  const backendResource = resourceMap["bin/gulidata-backend.exe"];
  const frontendDist = config.build?.frontendDist;
  const windowMode = Array.isArray(config.app?.windows) && config.app.windows.length === 0
    ? "由 Rust 创建 main 窗口"
    : "tauri.conf.json 静态窗口";

  if (config.productName !== "谷粒资料宝") {
    return {
      ok: false,
      detail: "productName 不是“谷粒资料宝”。",
    };
  }

  if (frontendDist !== "../out") {
    return {
      ok: false,
      detail: `frontendDist 当前为 ${frontendDist || "未配置"}，桌面静态包应输出到 ../out。`,
    };
  }

  if (backendResource !== "bin/gulidata-backend.exe") {
    return {
      ok: false,
      detail: "未把本地后端程序配置为 Tauri 打包资源。",
    };
  }

  return {
    ok: true,
    detail: `${config.productName} ${config.version}，${windowMode}，资源配置完整`,
  };
}

function checkPackagedBackendResource() {
  const backendPath = path.join(tauriDir, "bin", "gulidata-backend.exe");
  if (!fs.existsSync(backendPath)) {
    return {
      ok: false,
      detail: "未找到 src-tauri/bin/gulidata-backend.exe",
    };
  }

  const size = fs.statSync(backendPath).size;
  return {
    ok: size > 0,
    detail: size > 0 ? `${backendPath} (${Math.round(size / 1024 / 1024)} MB)` : "后端程序文件为空",
  };
}

function checkDesktopCommands() {
  if (!fs.existsSync(tauriMainPath)) {
    return {
      ok: false,
      detail: "未找到 src-tauri/src/main.rs",
    };
  }

  const source = fs.readFileSync(tauriMainPath, "utf8");
  const handlerBlock = source.match(/generate_handler!\[\s*([\s\S]*?)\s*\]/)?.[1] ?? "";
  const missing = requiredDesktopCommands.filter((command) => {
    const functionDefined = source.includes(`fn ${command}`);
    const handlerRegistered = handlerBlock.includes(command);
    return !functionDefined || !handlerRegistered;
  });

  if (missing.length > 0) {
    return {
      ok: false,
      detail: `缺少桌面桥接命令：${missing.join(", ")}`,
    };
  }

  return {
    ok: true,
    detail: `已注册 ${requiredDesktopCommands.length} 个桌面能力命令`,
  };
}

function checkDesktopCapability() {
  const parsed = readJsonFile(tauriCapabilityPath);
  if (!parsed.ok) {
    return {
      ok: false,
      detail: `能力配置无法解析：${parsed.detail}`,
    };
  }

  const capability = parsed.value;
  const windows = capability.windows ?? [];
  const permissions = capability.permissions ?? [];
  const hasMainWindow = windows.includes("main");
  const hasResourceAccess = permissions.includes("core:resources:default");
  const remoteUrls = capability.remote?.urls ?? [];
  const hasDevUrl = remoteUrls.some((url) => url.includes("127.0.0.1:3000"));

  if (!hasMainWindow || !hasResourceAccess || !hasDevUrl) {
    return {
      ok: false,
      detail: "能力配置缺少 main 窗口、资源权限或本地开发地址。",
    };
  }

  return {
    ok: true,
    detail: "main 窗口、资源权限和本地开发地址已配置",
  };
}

function checkDesktopFrontendDist() {
  const indexPath = path.join(cwd, "out", "index.html");
  if (!fs.existsSync(indexPath)) {
    return {
      ok: true,
      detail: "尚未生成 out/index.html；打包前运行 npm run desktop:build:web 会生成。",
    };
  }

  return {
    ok: true,
    detail: `已存在桌面静态首页：${indexPath}`,
  };
}

function checkDesktopIcons() {
  const icons = [path.join(tauriDir, "icons", "icon.ico"), path.join(tauriDir, "icons", "icon.png")];
  const missing = icons.filter((icon) => !fs.existsSync(icon));
  if (missing.length > 0) {
    return {
      ok: false,
      detail: `缺少图标：${missing.map((icon) => path.relative(cwd, icon)).join(", ")}`,
    };
  }

  return {
    ok: true,
    detail: "Windows 安装包图标和应用图标已就绪",
  };
}

function printResult(label, result, fixHint) {
  if (result.ok) {
    console.log(`✓ ${label}: ${result.detail}`);
    return true;
  }

  console.log(`✗ ${label}: ${result.detail}`);
  if (fixHint) {
    console.log(`  -> 建议：${fixHint}`);
  }
  return false;
}

async function main() {
  console.log("== Gulidata Desktop Doctor ==");
  console.log(`工作目录：${cwd}`);

  const checks = [];

  const nodeResult = checkCommand("node");
  checks.push(printResult("Node.js", nodeResult, "先安装 Node.js 20+，再执行 npm install。"));

  const npmResult = checkCommand("npm");
  checks.push(printResult("npm", npmResult, "确保 npm 可用，或改用与你环境一致的包管理器。"));

  const rustcResult = checkCommand("rustc");
  checks.push(
    printResult(
      "Rust 编译器",
      rustcResult,
      "访问 https://www.rust-lang.org/tools/install 安装 Rust，并重启终端。",
    ),
  );

  const cargoResult = checkCommand("cargo");
  checks.push(
    printResult(
      "Cargo",
      cargoResult,
      "安装 Rust 后确认 cargo 已加入 PATH，再执行 cargo --version 验证。",
    ),
  );

  const tauriCliResult = checkLocalTauriCli();
  checks.push(
    printResult(
      "Tauri CLI",
      tauriCliResult,
      "先执行 npm install，确认 package.json 里的 @tauri-apps/cli 已安装到本地。",
    ),
  );

  const linkerResult = checkWindowsLinker();
  checks.push(
    printResult(
      "MSVC linker",
      linkerResult,
      "安装 Visual Studio Build Tools，并勾选“使用 C++ 的桌面开发”组件，确保 link.exe 在 PATH 中。",
    ),
  );

  const tauriConfigExists = await checkPathExists(tauriConfigPath);
  checks.push(
    printResult(
      "Tauri 配置",
      {
        ok: tauriConfigExists,
        detail: tauriConfigExists ? tauriConfigPath : "未找到 src-tauri/tauri.conf.json",
      },
      "确认项目包含 src-tauri 目录和 tauri.conf.json。",
    ),
  );

  if (tauriConfigExists) {
    checks.push(
      printResult(
        "Tauri 主端配置",
        checkTauriConfig(),
        "检查 src-tauri/tauri.conf.json 的 productName、frontendDist 和 bundle.resources。",
      ),
    );
  }

  checks.push(
    printResult(
      "桌面后端资源",
      checkPackagedBackendResource(),
      "先执行 npm run backend:build:exe，生成供桌面安装包内置的后端程序。",
    ),
  );

  checks.push(
    printResult(
      "桌面桥接命令",
      checkDesktopCommands(),
      "检查 src-tauri/src/main.rs 是否定义并注册目录选择、运行时配置、文件操作等命令。",
    ),
  );

  checks.push(
    printResult(
      "桌面权限能力",
      checkDesktopCapability(),
      "检查 src-tauri/capabilities/default.json 是否绑定 main 窗口与资源权限。",
    ),
  );

  checks.push(
    printResult(
      "桌面静态前端",
      checkDesktopFrontendDist(),
      "打包前运行 npm run desktop:build:web，生成 out/index.html。",
    ),
  );

  checks.push(
    printResult(
      "桌面图标资源",
      checkDesktopIcons(),
      "补齐 src-tauri/icons/icon.ico 和 icon.png。",
    ),
  );

  const allPassed = checks.every(Boolean);

  const cargoBin = getWindowsCargoBin();
  if (process.platform === "win32" && cargoBin) {
    console.log(`提示：已检测到 Rust 安装目录 ${cargoBin}`);
  }

  console.log("");
  if (allPassed) {
    console.log("结论：PC 主端基础、桥接能力与交付资源已齐，可以继续尝试 `npm run desktop:dev` 或 `npm run desktop:build`。");
    return;
  }

  console.log("结论：PC 主端交付前置未完全就绪。建议先修复上面的缺项，再运行 `npm run desktop:dev` 或 `npm run desktop:build`。");
  process.exitCode = 1;
}

await main();
