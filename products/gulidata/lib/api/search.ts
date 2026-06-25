/**
 * 搜索相关 API hooks
 */
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiUrl } from "./url";

const API_BASE = apiUrl("/api/v1/search");

export interface SearchResult {
  file_id: string;
  file_name: string;
  content_preview: string;
  distance: number;
  relevance: number;
}

export interface SearchResponse {
  results: SearchResult[];
  total: number;
  query: string;
}

// 自然语言搜索
export function useSearch() {
  return useMutation({
    mutationFn: async ({
      query,
    }: {
      query: string;
    }) => {
      const params = new URLSearchParams({ q: query });
      const res = await fetch(`${API_BASE}?${params}`, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      });
      const data = await res.json();
      return data.data as SearchResponse;
    },
  });
}

// 搜索历史
export function useSearchHistory() {
  return useQuery({
    queryKey: ["search", "history"],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/history`);
      const data = await res.json();
      return data.data.history as string[];
    },
  });
}
