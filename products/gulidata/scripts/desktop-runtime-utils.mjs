import fs from "node:fs";
import path from "node:path";

export function getWindowsCargoBin() {
  if (process.platform !== "win32") return null;
  const profile = process.env.USERPROFILE || process.env.HOME;
  if (!profile) return null;
  const cargoBin = path.join(profile, ".cargo", "bin");
  return fs.existsSync(cargoBin) ? cargoBin : null;
}

export function getWindowsMsvcToolBin() {
  if (process.platform !== "win32") return null;
  const roots = [
    "C:\\Program Files (x86)\\Microsoft Visual Studio\\2022\\BuildTools\\VC\\Tools\\MSVC",
    "C:\\Program Files\\Microsoft Visual Studio\\2022\\BuildTools\\VC\\Tools\\MSVC",
  ];

  for (const root of roots) {
    if (!fs.existsSync(root)) continue;
    const versions = fs.readdirSync(root, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort()
      .reverse();

    for (const version of versions) {
      const candidate = path.join(root, version, "bin", "Hostx64", "x64");
      if (fs.existsSync(path.join(candidate, "link.exe"))) {
        return candidate;
      }
    }
  }

  return null;
}

export function withRustPath(env = process.env) {
  const nextEnv = { ...env };
  const cargoBin = getWindowsCargoBin();
  if (!cargoBin) return nextEnv;

  const currentPath = nextEnv.Path || nextEnv.PATH || "";
  const segments = currentPath.split(path.delimiter).filter(Boolean);
  if (!segments.includes(cargoBin)) {
    const merged = [cargoBin, ...segments].join(path.delimiter);
    nextEnv.Path = merged;
    nextEnv.PATH = merged;
  }

  if (process.platform === "win32") {
    const msvcBin = getWindowsMsvcToolBin();
    if (msvcBin) {
      const currentPath = nextEnv.Path || nextEnv.PATH || "";
      const segments = currentPath.split(path.delimiter).filter(Boolean);
      if (!segments.includes(msvcBin)) {
        const merged = [msvcBin, ...segments].join(path.delimiter);
        nextEnv.Path = merged;
        nextEnv.PATH = merged;
      }
    }
  }
  return nextEnv;
}
