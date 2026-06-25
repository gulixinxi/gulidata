import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, "../../..");
const backendDir = path.join(repoRoot, "backend");
const packagesDir = path.join(repoRoot, "packages");
const tauriBinDir = path.join(scriptDir, "..", "src-tauri", "bin");
const distExe = path.join(backendDir, "dist", "gulidata-backend.exe");
const targetExe = path.join(tauriBinDir, "gulidata-backend.exe");
const includeHeavyAi = process.env.GULIDATA_BACKEND_BUNDLE_HEAVY_AI === "1";
const heavyVenvPython = path.join(
  repoRoot,
  ".venv-heavy-ai",
  process.platform === "win32" ? "Scripts/python.exe" : "bin/python",
);
const pythonCommand =
  process.env.GULIDATA_BACKEND_PYTHON || (includeHeavyAi && fs.existsSync(heavyVenvPython) ? heavyVenvPython : "python");
const pyinstallerTimeoutMs = Number(
  process.env.GULIDATA_PYINSTALLER_TIMEOUT_MS || (includeHeavyAi ? 900000 : 300000),
);
const shouldCleanPyinstaller =
  process.env.GULIDATA_PYINSTALLER_CLEAN ?? (includeHeavyAi ? "0" : "1");

const hiddenImports = [
  "api.v1.actions",
  "api.v1.ai",
  "api.v1.analytics",
  "api.v1.archive",
  "api.v1.assets",
  "api.v1.clients",
  "api.v1.duplicates",
  "api.v1.favorites",
  "api.v1.files",
  "api.v1.knowledge_items",
  "api.v1.projects",
  "api.v1.recent",
  "api.v1.rules",
  "api.v1.search",
  "api.v1.settings",
  "api.v1.source_assets",
  "api.v1.tags",
  "core.config",
  "core.database",
  "core.runtime",
  "models.models",
  "repositories",
  "schemas.schemas",
  "services.archive_service",
  "services.asset_search",
  "services.asset_service",
  "services.model_recommender",
  "services.model_setup",
  "services.resource_detector",
  "services.rule_learner",
  "services.scanner",
  "services.watcher",
  "packages.ai_core.embeddings",
  "packages.ai_core.file_processor",
  "packages.ai_core.pipeline",
  "packages.ai_core.vector_store",
  "ai_core.embeddings",
  "ai_core.file_processor",
  "ai_core.pipeline",
  "ai_core.vector_store",
];

const optionalHeavyExcludes = [
  "chromadb",
  "cv2",
  "dask",
  "easyocr",
  "fitz",
  "matplotlib",
  "onnxruntime",
  "openpyxl",
  "paddle",
  "paddleocr",
  "pandas",
  "scipy",
  "sentence_transformers",
  "sklearn",
  "tensorflow",
  "torch",
  "torchvision",
  "transformers",
  "yt_dlp",
];

const heavyAiHiddenImports = [
  "chromadb",
  "chromadb.config",
  "sentence_transformers",
  "sentence_transformers.SentenceTransformer",
  "sklearn",
  "torch",
  "transformers",
];

function copyWithRetry(source, destination, attempts = 8) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      fs.copyFileSync(source, destination);
      return;
    } catch (error) {
      lastError = error;
      if (!["EBUSY", "EPERM", "EACCES"].includes(error?.code) || attempt === attempts) {
        break;
      }
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, attempt * 500);
    }
  }
  throw lastError;
}

const args = [
  "-m",
  "PyInstaller",
  "--noconfirm",
  "--onefile",
  "--log-level",
  process.env.PYINSTALLER_LOG_LEVEL || "INFO",
  "--name",
  "gulidata-backend",
  "--paths",
  backendDir,
  "--paths",
  repoRoot,
  "--paths",
  packagesDir,
  ...hiddenImports.flatMap((moduleName) => ["--hidden-import", moduleName]),
  ...(includeHeavyAi ? heavyAiHiddenImports.flatMap((moduleName) => ["--hidden-import", moduleName]) : []),
  ...(includeHeavyAi ? [] : optionalHeavyExcludes.flatMap((moduleName) => ["--exclude-module", moduleName])),
  "main.py",
];

if (shouldCleanPyinstaller !== "0") {
  args.splice(2, 0, "--clean");
}

console.log(
  `Building backend executable (${includeHeavyAi ? "heavy AI bundle" : "slim desktop bundle"}).`,
);
console.log(`Python: ${pythonCommand}`);
console.log(`PyInstaller clean: ${shouldCleanPyinstaller !== "0" ? "on" : "off"}`);
if (!includeHeavyAi) {
  console.log("Optional local AI/vector dependencies are excluded; runtime falls back to lightweight search/embeddings.");
}

const result = spawnSync(pythonCommand, args, {
  cwd: backendDir,
  stdio: "inherit",
  shell: false,
  timeout: pyinstallerTimeoutMs,
  env: {
    ...process.env,
    GULIDATA_ENABLE_SENTENCE_TRANSFORMERS: includeHeavyAi ? process.env.GULIDATA_ENABLE_SENTENCE_TRANSFORMERS || "1" : "0",
    GULIDATA_DISABLE_VECTOR_SEARCH: includeHeavyAi ? process.env.GULIDATA_DISABLE_VECTOR_SEARCH || "0" : "1",
    TRANSFORMERS_OFFLINE: process.env.TRANSFORMERS_OFFLINE || "1",
    HF_HUB_DISABLE_TELEMETRY: process.env.HF_HUB_DISABLE_TELEMETRY || "1",
  },
});

if (result.error) {
  if (result.error.code === "ETIMEDOUT") {
    console.error(`PyInstaller timed out after ${pyinstallerTimeoutMs}ms.`);
  } else {
    console.error(result.error.message);
  }
  process.exit(1);
}

if (result.status !== 0) {
  process.exit(result.status ?? 1);
}

fs.mkdirSync(tauriBinDir, { recursive: true });
copyWithRetry(distExe, targetExe);
console.log(`Backend executable copied to ${targetExe}`);
