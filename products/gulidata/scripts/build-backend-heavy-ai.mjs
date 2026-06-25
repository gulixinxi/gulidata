import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, "../../..");
const heavyVenvPython = path.join(
  repoRoot,
  ".venv-heavy-ai",
  process.platform === "win32" ? "Scripts/python.exe" : "bin/python",
);
const heavyEnv = {
  ...process.env,
  ...(process.env.GULIDATA_BACKEND_PYTHON || !fs.existsSync(heavyVenvPython)
    ? {}
    : { GULIDATA_BACKEND_PYTHON: heavyVenvPython }),
  GULIDATA_BACKEND_BUNDLE_HEAVY_AI: "1",
  GULIDATA_ENABLE_SENTENCE_TRANSFORMERS: "1",
  GULIDATA_DISABLE_VECTOR_SEARCH: "0",
};

const preflight = spawnSync("node", ["scripts/heavy-ai-preflight.mjs"], {
  stdio: "inherit",
  shell: false,
  env: heavyEnv,
});

if (preflight.status !== 0) {
  process.exit(preflight.status ?? 1);
}

const build = spawnSync("node", ["scripts/build-backend-exe.mjs"], {
  stdio: "inherit",
  shell: false,
  env: heavyEnv,
});

process.exit(build.status ?? 1);
