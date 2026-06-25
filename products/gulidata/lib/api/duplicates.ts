/**
 * 重复文件相关 API hooks
 */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiUrl } from "./url";

const API_BASE = apiUrl("/api/v1/duplicates");

export interface DuplicateGroup {
  id: string;
  files: {
    id: string;
    name: string;
    path: string;
    size: number;
    hash: string;
    created_at: string;
  }[];
  total_size: number;
  file_count: number;
}

export interface DuplicatesResponse {
  groups: DuplicateGroup[];
  total_groups: number;
  total_wasted_space: number;
}

// 获取重复文件列表
export function useDuplicates() {
  return useQuery({
    queryKey: ["duplicates"],
    queryFn: async () => {
      const res = await fetch(API_BASE);
      const data = await res.json();
      return data.data as DuplicatesResponse;
    },
  });
}

// 触发重复文件分析
export function useAnalyzeDuplicates() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const res = await fetch(`${API_BASE}/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["duplicates"] });
    },
  });
}

// 删除重复文件（保留一个）
export function useDeleteDuplicate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      group_id,
      file_ids,
    }: {
      group_id: string;
      file_ids: string[];
    }) => {
      const res = await fetch(`${API_BASE}/delete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ group_id, file_ids }),
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["duplicates"] });
    },
  });
}
