export function formatShortPath(path?: string | null, maxLength = 42) {
  const normalized = String(path || "").trim().replaceAll("\\", "/");
  if (!normalized) return "--";
  if (normalized.length <= maxLength) return normalized;

  const driveMatch = normalized.match(/^([A-Za-z]:)(\/.*)?$/);
  const prefix = driveMatch ? driveMatch[1] : "";
  const rest = driveMatch ? driveMatch[2] || "" : normalized;
  const segments = rest.split("/").filter(Boolean);

  if (segments.length <= 2) {
    return `${normalized.slice(0, Math.max(0, maxLength - 3))}...`;
  }

  const first = prefix || segments[0];
  const tailSegments = segments.slice(-2);
  let shortPath = `${first}/.../${tailSegments.join("/")}`;

  if (shortPath.length <= maxLength) return shortPath;

  const last = tailSegments[tailSegments.length - 1] || normalized;
  const availableLastLength = Math.max(10, maxLength - first.length - 8);
  shortPath = `${first}/.../${last.slice(0, availableLastLength)}...`;

  return shortPath.length <= maxLength
    ? shortPath
    : `${normalized.slice(0, Math.max(0, maxLength - 3))}...`;
}

