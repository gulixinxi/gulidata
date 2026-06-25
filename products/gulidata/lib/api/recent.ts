/**
 * 最近访问相关 API hooks
 */
import { useQuery } from "@tanstack/react-query";
import { apiUrl } from "./url";

const API_BASE = apiUrl("/api/v1/recent-accesses");

export interface RecentAccess {
  id: string;
  category: string;
  label: string;
  folder_path: string;
  last_accessed: string;
  file_count: number;
}

export function useRecentAccesses() {
  return useQuery({
    queryKey: ["recent-accesses"],
    queryFn: async () => {
      const res = await fetch(API_BASE);
      const data = await res.json();
      return data.data.recent_accesses as RecentAccess[];
    },
  });
}
