export type AssetType = "image" | "video" | "audio" | "document" | "webpage" | "note";
export type KnowledgeType = "summary" | "ocr_text" | "caption" | "embedding" | "tag" | "entity" | "relation";

export interface SourceAssetEntity {
  id: string;
  workspaceId: string;
  type: AssetType;
  title: string;
  description?: string | null;
  mimeType?: string | null;
  extension?: string | null;
  size?: number | null;
  hash?: string | null;
  fingerprint?: string | null;
  origin: "upload" | "crawler" | "manual" | "ocr" | "import";
  storagePath?: string | null;
  sourceUrl?: string | null;
  previewUrl?: string | null;
  thumbnailUrl?: string | null;
  metadata: Record<string, unknown>;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface KnowledgeItemEntity {
  id: string;
  assetId: string;
  type: KnowledgeType;
  content: string;
  vectorId?: string | null;
  confidence?: number | null;
  metadata: Record<string, unknown>;
  createdAt?: string | null;
}

export interface AssetRelationEntity {
  id: string;
  sourceAssetId: string;
  targetAssetId?: string | null;
  type: string;
  metadata: Record<string, unknown>;
  createdAt?: string | null;
}

export interface AssetSearchResult {
  kind: "asset" | "knowledge" | "file";
  id: string;
  title: string;
  snippet: string;
  asset_type?: string;
  asset_id?: string;
  score: number;
}
