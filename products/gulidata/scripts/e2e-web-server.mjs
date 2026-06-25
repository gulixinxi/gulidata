import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const frontendOrigin = process.env.GULIDATA_FRONTEND_ORIGIN || "http://127.0.0.1:3000";
const frontendPort = new URL(frontendOrigin).port || "3000";
const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const projectDir = path.resolve(scriptDir, "..");
const workspaceDir = path.resolve(projectDir, "../..");
const runtimeFile = process.env.GULIDATA_RUNTIME_FILE || path.join(workspaceDir, "data", "runtime.json");
const buildIdFile = path.join(projectDir, ".next", "BUILD_ID");

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchOk(url, timeout = 1200) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(timeout) });
    return response.ok;
  } catch {
    return false;
  }
}

async function readHealthyRuntime() {
  try {
    if (!fs.existsSync(runtimeFile)) return null;
    const runtime = JSON.parse(fs.readFileSync(runtimeFile, "utf8"));
    if (!runtime?.apiOrigin) return null;
    return (await fetchOk(`${runtime.apiOrigin}/api/v1/health`)) ? runtime : null;
  } catch {
    return null;
  }
}

async function ensureBackend() {
  const existingRuntime = await readHealthyRuntime();
  if (existingRuntime) return existingRuntime;

  const launcher = spawn("node", ["scripts/backend-launcher.mjs"], {
    cwd: projectDir,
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

async function ensureFrontendBuild(env) {
  if (fs.existsSync(buildIdFile)) return;

  await new Promise((resolve, reject) => {
    const child = spawn("npm", ["run", "build"], {
      cwd: projectDir,
      env,
      shell: process.platform === "win32",
      stdio: "inherit",
      windowsHide: true,
    });
    child.on("exit", (code) => {
      if (code === 0) {
        resolve();
        return;
      }
      reject(new Error(`前端构建失败，退出码 ${code ?? 1}`));
    });
  });
}

const runtime = await ensureBackend();
const env = {
  ...process.env,
  GULIDATA_RUNTIME_FILE: runtimeFile,
  GULIDATA_BACKEND_ORIGIN: runtime.apiOrigin,
  NEXT_PUBLIC_GULIDATA_API_ORIGIN: runtime.apiOrigin,
};

if (await fetchOk(`${frontendOrigin}/api/v1/health`)) {
  console.log(`GuliData frontend already running: ${frontendOrigin}`);
  console.log(`Backend ready: ${runtime.apiOrigin}`);
  process.exit(0);
}

await ensureFrontendBuild(env);

const child = spawn("npx", ["next", "start", "--port", frontendPort], {
  cwd: projectDir,
  env,
  shell: process.platform === "win32",
  stdio: "inherit",
  windowsHide: true,
});

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }

  process.exit(code ?? 1);
});
