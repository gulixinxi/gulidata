/**
 * 归档相关 API hooks
 */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiUrl } from "./url";

const API_BASE = apiUrl("/api/v1/archives");

export interface ArchiveItem {
  id: string;
  name: string;
  path: string;
  size: number;
  file_type?: string;
  project_id?: string;
  client_id?: string;
  archived_at: string;
}

export interface ArchiveListResponse {
  files: ArchiveItem[];
  total: number;
  page: number;
}

// 获取归档列表
export function useArchives(params?: {
  project_id?: string;
  client_id?: string;
}) {
  return useQuery({
    queryKey: ["archives", params],
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (params?.project_id) searchParams.set("project_id", params.project_id);
      if (params?.client_id) searchParams.set("client_id", params.client_id);

      const res = await fetch(`${API_BASE}?${searchParams}`);
      const data = await res.json();
      // Backend returns {success, data: {files: [...], total, page, page_size}}
      // The page expects archivesData.files to be the array directly
      return data.data.files as ArchiveItem[];
    },
  });
}

// 获取项目列表
export function useProjects() {
  return useQuery({
    queryKey: ["projects"],
    queryFn: async () => {
      const res = await fetch(apiUrl("/api/v1/projects"));
      const data = await res.json();
      return data.data.projects as Array<{ id: string; name: string }>;
    },
  });
}

// 获取客户列表
export function useClients() {
  return useQuery({
    queryKey: ["clients"],
    queryFn: async () => {
      const res = await fetch(apiUrl("/api/v1/clients"));
      const data = await res.json();
      return data.data.clients as Array<{ id: string; name: string }>;
    },
  });
}

// 归档文件
export function useArchiveFile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (fileId: string) => {
      const res = await fetch(API_BASE, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ file_id: fileId }),
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["archives"] });
      queryClient.invalidateQueries({ queryKey: ["files"] });
    },
  });
}
