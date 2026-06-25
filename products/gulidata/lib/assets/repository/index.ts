import type {
  AssetRelationEntity,
  AssetSearchResult,
  KnowledgeItemEntity,
  SourceAssetEntity,
} from "@/lib/assets/types";

export function normalizeAssetsPayload(payload: unknown): SourceAssetEntity[] {
  const data = payload as { data?: { items?: SourceAssetEntity[]; assets?: SourceAssetEntity[] } };
  return data.data?.items || data.data?.assets || [];
}

export function normalizeRelationsPayload(payload: unknown): AssetRelationEntity[] {
  const data = payload as { data?: { items?: AssetRelationEntity[]; relations?: AssetRelationEntity[] } };
  return data.data?.items || data.data?.relations || [];
}

export function normalizeKnowledgePayload(payload: unknown): KnowledgeItemEntity[] {
  const data = payload as { data?: { items?: KnowledgeItemEntity[]; knowledgeItems?: KnowledgeItemEntity[] } };
  return data.data?.items || data.data?.knowledgeItems || [];
}

export function normalizeAssetSearchPayload(payload: unknown): { results: AssetSearchResult[]; total: number; query: string } {
  const data = payload as { data?: { results?: AssetSearchResult[]; total?: number; query?: string } };
  return {
    results: data.data?.results || [],
    total: data.data?.total || 0,
    query: data.data?.query || "",
  };
}
