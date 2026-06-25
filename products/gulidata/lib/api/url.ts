function getRuntimeApiOrigin(): string {
  const envOrigin = process.env.NEXT_PUBLIC_GULIDATA_API_ORIGIN?.replace(/\/$/, "");

  if (typeof window === "undefined") return envOrigin || "";

  const runtimeOrigin = window.__GULIDATA_RUNTIME__?.apiOrigin?.replace(/\/$/, "");
  if (runtimeOrigin) return runtimeOrigin;

  const storedRuntimeOrigin = window.localStorage.getItem("gulidata-runtime-api-origin")?.replace(/\/$/, "");
  if (storedRuntimeOrigin) return storedRuntimeOrigin;

  if (envOrigin) return envOrigin;

  const isLocalWebTest =
    (window.location.hostname === "127.0.0.1" || window.location.hostname === "localhost") &&
    window.location.port === "3000";

  if (isLocalWebTest) {
    return "";
  }

  return "";
}

export function apiUrl(path: `/api/${string}`): string {
  return `${getRuntimeApiOrigin()}${path}`;
}
