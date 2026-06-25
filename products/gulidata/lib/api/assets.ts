"use client";

import { useQuery } from "@tanstack/react-query";
import type {
  AssetRelationEntity,
  KnowledgeItemEntity,
  SourceAssetEntity,
} from "@/lib/assets/types";
import {
  normalizeAssetsPayload,
  normalizeAssetSearchPayload,
  normalizeRelationsPayload,
} from "@/lib/assets/repository";
import { apiUrl } from "./url";

export function useAssets(query?: string) {
  return useQuery({
    queryKey: ["assets", query],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (query) params.set("q", query);
      const res = await fetch(`${apiUrl("/api/v1/assets")}?${params}`);
      const data = await res.json();
      return normalizeAssetsPayload(data);
    },
  });
}

export function useAssetDetail(assetId: string | null) {
  return useQuery({
    queryKey: ["assets", "detail", assetId],
    queryFn: async () => {
      if (!assetId) throw new Error("assetId required");
      const res = await fetch(apiUrl(`/api/v1/assets/${assetId}`));
      const data = await res.json();
      return data.data as {
        asset: SourceAssetEntity;
        knowledgeItems: KnowledgeItemEntity[];
        relations: AssetRelationEntity[];
      };
    },
    enabled: !!assetId,
  });
}

export function useAssetRelations(assetId?: string) {
  return useQuery({
    queryKey: ["assets", "relations", assetId || "all"],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (assetId) params.set("asset_id", assetId);
      const res = await fetch(`${apiUrl("/api/v1/assets/relations")}?${params}`);
      const data = await res.json();
      return normalizeRelationsPayload(data);
    },
  });
}

export function useAssetSearch(query: string) {
  return useQuery({
    queryKey: ["assets", "search", query],
    queryFn: async () => {
      const params = new URLSearchParams({ q: query });
      const res = await fetch(`${apiUrl("/api/v1/assets/search")}?${params}`);
      const data = await res.json();
      return normalizeAssetSearchPayload(data);
    },
    enabled: query.trim().length > 0,
  });
}
