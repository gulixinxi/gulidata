"use client";

import { useMutation } from "@tanstack/react-query";
import { apiUrl } from "./url";

const API_BASE = apiUrl("/api/v1/ai");

export interface BatchAnalyzeResult {
  file_id: string;
  file_name: string;
  file_type: string;
  file_size?: number;
  tags: string[];
  status: string;
  confidence: number;
}

export interface BatchAnalyzeResponse {
  total: number;
  processed: number;
  results: BatchAnalyzeResult[];
}

export function useBatchAnalyzeFiles() {
  return useMutation({
    mutationFn: async (fileIds: string[]) => {
      const res = await fetch(`${API_BASE}/batch-analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ file_ids: fileIds }),
      });
      const data = await res.json();
      return data.data as BatchAnalyzeResponse;
    },
  });
}
