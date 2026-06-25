"use client";

import { useQuery } from "@tanstack/react-query";
import { apiUrl } from "./url";

const API_BASE = apiUrl("/api/v1/actions");

export interface ActionHistoryItem {
  action_id: string;
  action_type: string;
  file_id?: string | null;
  archive_id?: string | null;
  source_path?: string | null;
  target_path?: string | null;
  status: string;
  error_message?: string | null;
  created_at?: string | null;
  rollback_data?: string | null;
}

export interface ActionHistoryResponse {
  actions: ActionHistoryItem[];
  total: number;
  limit: number;
  offset: number;
}

export function useActionHistory(params?: { limit?: number; offset?: number }) {
  return useQuery({
    queryKey: ["actions", "history", params],
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (params?.limit) searchParams.set("limit", String(params.limit));
      if (params?.offset) searchParams.set("offset", String(params.offset));

      const res = await fetch(`${API_BASE}/history?${searchParams}`);
      const data = await res.json();
      return data.data as ActionHistoryResponse;
    },
  });
}
