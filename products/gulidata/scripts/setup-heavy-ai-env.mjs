import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, "../../..");
const venvDir = process.env.GULIDATA_HEAVY_AI_VENV || path.join(repoRoot, ".venv-heavy-ai");
const basePython = process.env.GULIDATA_BASE_PYTHON || "python";
const venvPython = path.join(venvDir, process.platform === "win32" ? "Scripts/python.exe" : "bin/python");

function run(command, args, options = {}) {
  console.log(`\n> ${[command, ...args].join(" ")}`);
  const result = spawnSync(command, args, {
    stdio: "inherit",
    shell: false,
    ...options,
  });

  if (result.error) {
    console.error(result.error.message);
    process.exit(1);
  }

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

if (!fs.existsSync(venvPython)) {
  fs.mkdirSync(path.dirname(venvDir), { recursive: true });
  run(basePython, ["-m", "venv", venvDir]);
} else {
  console.log(`Using existing heavy AI venv: ${venvDir}`);
}

run(venvPython, ["-m", "pip", "install", "--upgrade", "pip", "setuptools", "wheel"]);

run(venvPython, [
  "-m",
  "pip",
  "install",
  "--index-url",
  "https://download.pytorch.org/whl/cpu",
  "torch==2.3.1+cpu",
]);

run(venvPython, [
  "-m",
  "pip",
  "install",
  "--index-url",
  "https://pypi.org/simple",
  "numpy==1.26.4",
  "fastapi>=0.115.0,<1",
  "uvicorn[standard]>=0.30.0,<1",
  "pydantic>=2.8.0,<3",
  "pydantic-settings>=2.3.0,<3",
  "sqlalchemy>=2.0.0,<3",
  "psycopg2-binary>=2.9.0,<3",
  "aiofiles>=24.1.0,<25",
  "requests>=2.32.0,<3",
  "watchdog>=4.0.0,<7",
  "apscheduler>=3.10.0,<4",
  "pyinstaller==6.11.1",
  "transformers==4.44.2",
  "sentence-transformers==3.0.1",
  "chromadb==0.5.5",
  "scikit-learn==1.5.2",
  "onnxruntime==1.18.1",
]);

console.log("\nHeavy AI Python environment is ready.");
console.log(`Set GULIDATA_BACKEND_PYTHON=${venvPython} or let heavy scripts auto-detect it.`);
