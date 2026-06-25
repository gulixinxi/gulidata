import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const projectDir = path.resolve(scriptDir, "../../..");
const backendDir = path.join(projectDir, "backend");
const runtimeFile = process.env.GULIDATA_RUNTIME_FILE || path.join(projectDir, "data", "runtime.json");
const logsDir = path.join(projectDir, "logs");
const sqlitePath = path.join(projectDir, "data", "gulidata.db").replaceAll("\\", "/");
const preferredPort = Number(process.env.GULIDATA_API_PORT || process.env.API_PORT || 3001);
const host = process.env.GULIDATA_API_HOST || process.env.API_HOST || "127.0.0.1";

function canListen(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once("error", () => resolve(false));
    server.once("listening", () => {
      server.close(() => resolve(true));
    });
    server.listen(port, host);
  });
}

async function findPort(startPort) {
  for (let port = startPort; port < startPort + 40; port += 1) {
    if (await canListen(port)) return port;
  }
  throw new Error(`无法从 ${startPort} 起找到可用后端端口。`);
}

function writeRuntime(port) {
  const payload = {
    apiHost: host,
    apiPort: port,
    apiOrigin: `http://${host}:${port}`,
    updatedAt: new Date().toISOString(),
  };
  fs.mkdirSync(path.dirname(runtimeFile), { recursive: true });
  fs.writeFileSync(runtimeFile, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
  return payload;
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

const healthyRuntime = await readHealthyRuntime();
if (healthyRuntime) {
  console.log(`GuliData backend already running: ${healthyRuntime.apiOrigin}`);
  console.log(`Runtime file: ${runtimeFile}`);
  process.exit(0);
}

const port = await findPort(preferredPort);
const runtime = writeRuntime(port);
fs.mkdirSync(logsDir, { recursive: true });

const env = {
  ...process.env,
  API_HOST: host,
  API_PORT: String(port),
  DATABASE_URL: process.env.GULIDATA_DATABASE_URL || `sqlite:///${sqlitePath}`,
  GULIDATA_API_ORIGIN: runtime.apiOrigin,
  GULIDATA_RUNTIME_FILE: runtimeFile,
};

const stdout = fs.openSync(path.join(logsDir, "backend.out.log"), "a");
const stderr = fs.openSync(path.join(logsDir, "backend.err.log"), "a");
const child = spawn("python", ["-m", "uvicorn", "main:app", "--host", host, "--port", String(port)], {
  cwd: backendDir,
  env,
  detached: false,
  stdio: ["ignore", stdout, stderr],
  windowsHide: true,
});

fs.writeFileSync(path.join(projectDir, "backend-server.pid"), String(child.pid), "utf8");
console.log(`GuliData backend started: ${runtime.apiOrigin}`);
console.log(`Runtime file: ${runtimeFile}`);

child.on("exit", (code) => {
  console.log(`GuliData backend exited with code ${code ?? "unknown"}`);
});
