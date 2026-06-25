import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const requiredModules = ["torch", "transformers", "sentence_transformers", "chromadb"];
const optionalModules = ["sklearn", "onnxruntime", "cv2", "paddleocr"];
const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, "../../..");
const heavyVenvPython = path.join(
  repoRoot,
  ".venv-heavy-ai",
  process.platform === "win32" ? "Scripts/python.exe" : "bin/python",
);
const pythonCommand = process.env.GULIDATA_BACKEND_PYTHON || (fs.existsSync(heavyVenvPython) ? heavyVenvPython : "python");

const probe = `
import importlib, json
import sys
modules = ${JSON.stringify([...requiredModules, ...optionalModules])}
results = {"__python__": {"executable": sys.executable, "version": sys.version}}
for name in modules:
    try:
        mod = importlib.import_module(name)
        results[name] = {"ok": True, "version": getattr(mod, "__version__", None)}
    except Exception as exc:
        results[name] = {"ok": False, "error": type(exc).__name__, "message": str(exc)}
print(json.dumps(results, ensure_ascii=False))
`;

function printResult(name, result, required) {
  const status = result.ok ? "OK" : required ? "FAIL" : "WARN";
  const version = result.version ? ` ${result.version}` : "";
  console.log(`[${status}] ${name}${version}`);
  if (!result.ok) {
    console.log(`      ${result.error}: ${result.message}`);
  }
}

const result = spawnSync(pythonCommand, ["-c", probe], {
  encoding: "utf8",
  shell: false,
});

if (result.error) {
  console.error(`Failed to run Python preflight: ${result.error.message}`);
  process.exit(1);
}

if (result.status !== 0) {
  process.stderr.write(result.stderr || "");
  process.exit(result.status ?? 1);
}

let parsed;
try {
  parsed = JSON.parse(result.stdout.trim());
} catch (error) {
  console.error("Failed to parse heavy AI preflight output.");
  process.stdout.write(result.stdout || "");
  process.stderr.write(result.stderr || "");
  process.exit(1);
}

console.log("== GuliData Heavy AI Preflight ==");
console.log(`Python: ${parsed.__python__?.executable || pythonCommand}`);
for (const name of requiredModules) {
  printResult(name, parsed[name], true);
}
for (const name of optionalModules) {
  printResult(name, parsed[name], false);
}

const failedRequired = requiredModules.filter((name) => !parsed[name]?.ok);
if (failedRequired.length) {
  console.error("");
  console.error(`Heavy AI bundle is not ready. Failed required modules: ${failedRequired.join(", ")}`);
  console.error("Suggested fixes:");
  console.error("- Install a compatible CPU torch build for this Python version and Windows runtime.");
  console.error("- Use a chromadb/numpy pair that can import together; current chromadb may not support NumPy 2.x.");
  console.error("- Re-run `npm run backend:doctor:heavy-ai` before attempting the heavy bundle.");
  process.exit(1);
}

console.log("Heavy AI bundle preflight passed.");
