/**
 * 统计分析相关 API hooks
 */
import { useQuery } from "@tanstack/react-query";
import { apiUrl } from "./url";

const API_BASE = apiUrl("/api/v1/analytics");

export interface StatsOverview {
  total_files: number;
  total_size: number;
  total_projects: number;
  total_clients: number;
  archived_files: number;
  pending_files: number;
}

export interface FileTypeStats {
  type: string;
  count: number;
  total_size: number;
}

export interface ActivityStats {
  date: string;
  files_archived: number;
  files_scanned: number;
  files_deleted: number;
}

export interface AnalyticsResponse {
  overview: StatsOverview;
  file_types: FileTypeStats[];
  recent_activity: ActivityStats[];
}

// 获取分析数据概览
export function useAnalytics() {
  return useQuery({
    queryKey: ["analytics"],
    queryFn: async () => {
      const res = await fetch(API_BASE);
      const data = await res.json();
      return data.data as AnalyticsResponse;
    },
  });
}
