import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { rmSync } from "node:fs";
import { resolve, sep } from "node:path";

const require = createRequire(import.meta.url);
const nextCli = require.resolve("next/dist/bin/next");
const projectRoot = process.cwd();

function removeGeneratedDir(name) {
  const target = resolve(projectRoot, name);
  const rootWithSeparator = projectRoot.endsWith(sep) ? projectRoot : `${projectRoot}${sep}`;
  if (!target.startsWith(rootWithSeparator)) {
    throw new Error(`Refusing to remove path outside project: ${target}`);
  }
  try {
    rmSync(target, { recursive: true, force: true, maxRetries: 10, retryDelay: 250 });
  } catch (error) {
    if (process.platform !== "win32" || !["EPERM", "EACCES"].includes(error?.code)) {
      throw error;
    }

    const user = process.env.USERDOMAIN && process.env.USERNAME
      ? `${process.env.USERDOMAIN}\\${process.env.USERNAME}`
      : process.env.USERNAME;
    if (!user) {
      throw error;
    }

    spawnSync("icacls", [target, "/grant", `${user}:(OI)(CI)F`, "/T", "/C", "/Q"], {
      stdio: "ignore",
      shell: false,
    });
    rmSync(target, { recursive: true, force: true, maxRetries: 10, retryDelay: 250 });
  }
}

const env = {
  ...process.env,
  GULIDATA_DESKTOP_EXPORT: "1",
  NEXT_PUBLIC_GULIDATA_API_ORIGIN:
    process.env.NEXT_PUBLIC_GULIDATA_API_ORIGIN || "http://127.0.0.1:3001",
};

for (const dir of [".next", "out"]) {
  removeGeneratedDir(dir);
}

const result = spawnSync(process.execPath, [nextCli, "build"], {
  stdio: "inherit",
  shell: false,
  env,
});

if (result.error) {
  console.error(`[desktop:build:web] Failed to start Next build: ${result.error.message}`);
  process.exit(1);
}

process.exit(result.status ?? 1);
