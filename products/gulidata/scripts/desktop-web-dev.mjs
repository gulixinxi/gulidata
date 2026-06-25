import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const frontendOrigin = process.env.GULIDATA_FRONTEND_ORIGIN || "http://127.0.0.1:3000";
const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const projectDir = path.resolve(scriptDir, "../../..");
const runtimeFile = process.env.GULIDATA_RUNTIME_FILE || path.join(projectDir, "data", "runtime.json");

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function readHealthyRuntime() {
  try {
    if (!fs.existsSync(runtimeFile)) return null;
    const runtime = JSON.parse(fs.readFileSync(runtimeFile, "utf8"));
    if (!runtime?.apiOrigin) return null;
    const response = await fetch(`${runtime.apiOrigin}/api/v1/health`, {
      signal: AbortSignal.timeout(1200),
    });
    return response.ok ? runtime : null;
  } catch {
    return null;
  }
}

async function ensureBackend() {
  const existingRuntime = await readHealthyRuntime();
  if (existingRuntime) return existingRuntime;

  const launcher = spawn("node", ["scripts/backend-launcher.mjs"], {
    cwd: process.cwd(),
    env: { ...process.env, GULIDATA_RUNTIME_FILE: runtimeFile },
    shell: process.platform === "win32",
    detached: true,
    stdio: "ignore",
    windowsHide: true,
  });
  launcher.unref();

  for (let attempt = 0; attempt < 30; attempt += 1) {
    const runtime = await readHealthyRuntime();
    if (runtime) return runtime;
    await sleep(500);
  }

  throw new Error("后端服务启动超时，请查看 logs/backend.err.log。");
}

async function isFrontendReady() {
  try {
    const response = await fetch(frontendOrigin, {
      signal: AbortSignal.timeout(1200),
    });
    return response.ok;
  } catch {
    return false;
  }
}

const runtime = await ensureBackend();

if (await isFrontendReady()) {
  try {
    const response = await fetch(`${frontendOrigin}/api/v1/health`, {
      signal: AbortSignal.timeout(1200),
    });
    if (response.ok) {
      console.log(`GuliData frontend already running: ${frontendOrigin}`);
      console.log(`Backend ready: ${runtime.apiOrigin}`);
      process.exit(0);
    }
  } catch {
    // The frontend is alive, but its API proxy was started with a stale backend.
  }

  throw new Error(
    `前端已在 ${frontendOrigin} 运行，但 API 代理不可用。请关闭旧的本地测试窗口后重新启动。当前后端: ${runtime.apiOrigin}`,
  );
}

const env = {
  ...process.env,
  GULIDATA_RUNTIME_FILE: runtimeFile,
  GULIDATA_BACKEND_ORIGIN: runtime.apiOrigin,
  NEXT_PUBLIC_GULIDATA_API_ORIGIN: runtime.apiOrigin,
};
console.log(`Backend ready: ${runtime.apiOrigin}`);

const child = spawn("npx", ["next", "dev", "--port", "3000"], {
  stdio: "inherit",
  shell: process.platform === "win32",
  env,
});

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }

  process.exit(code ?? 1);
});
