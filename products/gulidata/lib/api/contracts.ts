"use client";

import { useQuery } from "@tanstack/react-query";
import { apiUrl } from "./url";

export interface SourceAsset {
  asset_id: string;
  id?: string;
  title: string;
  asset_type: string;
  status: string;
  tenant_id: string;
  created_at?: string | null;
  updated_at?: string | null;
  summary?: string | null;
  tags: string[];
  file_type?: string;
  workspace_id?: string;
  mime_type?: string | null;
  origin?: string;
  storage_path?: string | null;
  preview_url?: string | null;
  thumbnail_url?: string | null;
  metadata?: Record<string, unknown>;
}

export interface KnowledgeItem {
  knowledge_id: string;
  id?: string;
  title: string;
  summary: string;
  tenant_id: string;
  source_asset_id: string;
  asset_id?: string;
  tags: string[];
  created_at?: string | null;
  confidence?: number | null;
  type?: string;
  metadata?: Record<string, unknown>;
}

export function useSourceAssets() {
  return useQuery({
    queryKey: ["source-assets"],
    queryFn: async () => {
      const res = await fetch(apiUrl("/api/v1/source-assets"));
      const data = await res.json();
      return (data.data?.items || data.data?.source_assets || []) as SourceAsset[];
    },
  });
}

export function useKnowledgeItems() {
  return useQuery({
    queryKey: ["knowledge-items"],
    queryFn: async () => {
      const res = await fetch(apiUrl("/api/v1/knowledge-items"));
      const data = await res.json();
      return (data.data?.items || data.data?.knowledge_items || []) as KnowledgeItem[];
    },
  });
}
