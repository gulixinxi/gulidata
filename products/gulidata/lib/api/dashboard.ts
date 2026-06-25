"use client";

import { useMemo } from "react";
import { useQueries } from "@tanstack/react-query";

import type { AnalyticsResponse } from "./analytics";
import type { FilesListResponse } from "./files";
import type { ArchiveListResponse } from "./archive";
import { buildDashboardHomeModel } from "@/lib/dashboard-home.mjs";
import { apiUrl } from "./url";

async function fetchApiData(url: string, timeoutMs = 8000) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, { signal: controller.signal });
    const payload = await response.json();
    return payload?.data;
  } finally {
    clearTimeout(timeoutId);
  }
}

export function useDashboardHomeData() {
  const results = useQueries({
    queries: [
      {
        queryKey: ["analytics"],
        queryFn: async () =>
          (await fetchApiData(apiUrl("/api/v1/analytics"))) as AnalyticsResponse,
      },
      {
        queryKey: ["files", "dashboard"],
        queryFn: async () =>
          (await fetchApiData(`${apiUrl("/api/v1/files")}?page=1`)) as FilesListResponse,
      },
      {
        queryKey: ["archives", "dashboard"],
        queryFn: async () =>
          (await fetchApiData(apiUrl("/api/v1/archives"))) as ArchiveListResponse,
      },
    ],
  });

  const [analyticsQuery, filesQuery, archivesQuery] = results;

  const data = useMemo(
    () =>
      buildDashboardHomeModel({
        analytics: analyticsQuery.data,
        files: filesQuery.data,
        archives: archivesQuery.data,
      }),
    [analyticsQuery.data, filesQuery.data, archivesQuery.data],
  );

  return {
    data,
    isLoading: results.some((query) => query.isLoading),
    isFetching: results.some((query) => query.isFetching),
    isError: results.some((query) => query.isError),
    error:
      analyticsQuery.error || filesQuery.error || archivesQuery.error || null,
  };
}
