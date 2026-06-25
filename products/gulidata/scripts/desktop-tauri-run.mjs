import fs from "node:fs";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { withRustPath } from "./desktop-runtime-utils.mjs";

const mode = process.argv[2];
if (!mode || !["dev", "build", "cargo-check"].includes(mode)) {
  console.error("Usage: node scripts/desktop-tauri-run.mjs <dev|build|cargo-check>");
  process.exit(1);
}

const env = withRustPath();

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const projectDir = path.resolve(scriptDir, "../../..");
const runtimeFile = process.env.GULIDATA_RUNTIME_FILE || path.join(projectDir, "data", "runtime.json");

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForBackend() {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    try {
      if (fs.existsSync(runtimeFile)) {
        const runtime = JSON.parse(fs.readFileSync(runtimeFile, "utf8"));
        const origin = runtime.apiOrigin;
        if (origin) {
          const response = await fetch(`${origin}/api/v1/health`);
          if (response.ok) {
            return runtime;
          }
        }
      }
    } catch {
      // Keep waiting while the launcher creates runtime.json and uvicorn starts.
    }
    await sleep(500);
  }
  throw new Error("后端服务启动超时，请查看 logs/backend.err.log。");
}

async function ensureBackendForDev() {
  const launcher = spawn("node", ["scripts/backend-launcher.mjs"], {
    cwd: process.cwd(),
    env: { ...env, GULIDATA_RUNTIME_FILE: runtimeFile },
    shell: process.platform === "win32",
    detached: true,
    stdio: "ignore",
    windowsHide: true,
  });
  launcher.unref();
  const runtime = await waitForBackend();
  env.GULIDATA_RUNTIME_FILE = runtimeFile;
  env.NEXT_PUBLIC_GULIDATA_API_ORIGIN = runtime.apiOrigin;
  env.GULIDATA_BACKEND_ORIGIN = runtime.apiOrigin;
  console.log(`Backend ready: ${runtime.apiOrigin}`);
}

const command =
  mode === "cargo-check"
    ? ["cargo", ["check", "--manifest-path", "src-tauri/Cargo.toml"]]
    : mode === "build"
      ? ["npx", ["@tauri-apps/cli", "build", "--bundles", "nsis"]]
    : ["npx", ["@tauri-apps/cli", mode]];

if (mode === "dev") {
  try {
    await ensureBackendForDev();
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}

const result = spawnSync(command[0], command[1], {
  stdio: "inherit",
  shell: process.platform === "win32",
  env,
});

process.exit(result.status ?? 1);
