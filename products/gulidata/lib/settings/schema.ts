import type { StoredOnboardingState } from "@/lib/onboarding/state";

export type ThemeMode = "light" | "dark" | "system";
export type LayoutDensity = "comfortable" | "compact";
export type ViewMode = "grid" | "list";
export type SearchMode = "global" | "semantic";
export type VectorDb = "chroma" | "pgvector";
export type EmbeddingProvider = "local" | "openai" | "deepseek";
export type AiCapability = "text" | "vision" | "video" | "embedding";

export interface SearchPreferences {
  default_mode: SearchMode;
  show_history: boolean;
  recent_queries: string[];
}

export interface OCRPreferences {
  auto_extract_after_archive: boolean;
  language: string;
  batch_size: number;
}

export interface DuplicatePreferences {
  threshold: number;
  auto_group: boolean;
}

export interface ExtractionPreferences {
  include_summary: boolean;
  include_tags: boolean;
  include_entities: boolean;
  include_relations: boolean;
}

export interface EmbeddingPreferences {
  provider: EmbeddingProvider;
  model: string;
  enabled: boolean;
}

export interface AiProviderConfig {
  id: string;
  name: string;
  display_name?: string;
  provider: string;
  base_url: string;
  model: string;
  api_key?: string | null;
  has_api_key?: boolean;
  enabled: boolean;
  capabilities: AiCapability[];
  weight: number;
}

export interface AiRoutingConfig {
  text_model_id: string;
  vision_model_id: string;
  video_model_id: string;
  embedding_model_id: string;
  rotation_enabled: boolean;
}

export interface UserPreferences {
  theme: ThemeMode;
  language: string;
  sidebar_collapsed: boolean;
  layout_density: LayoutDensity;
  default_view_mode: ViewMode;
  search: SearchPreferences;
  ocr: OCRPreferences;
  duplicates: DuplicatePreferences;
}

export interface WorkspaceSettings {
  workspace_id: string;
  auto_scan: boolean;
  scan_paths: string[];
  excluded_paths: string[];
  file_type_filters: string[];
  workspace_name: string;
  home_page: string;
}

export interface SystemConfig {
  ai_confidence_threshold: number;
  auto_archive: boolean;
  ai_api_key?: string | null;
  has_ai_api_key?: boolean;
  ai_model: string;
  ai_temperature: number;
  ai_providers: AiProviderConfig[];
  ai_routing: AiRoutingConfig;
  vector_db: VectorDb;
  chroma_host: string;
  chroma_port: string;
  extraction: ExtractionPreferences;
  embedding: EmbeddingPreferences;
}

export interface SettingsBundle {
  workspace_id: string;
  workspace_name: string;
  home_page: string;
  theme: ThemeMode;
  language: string;
  sidebar_collapsed: boolean;
  layout_density: LayoutDensity;
  default_view_mode: ViewMode;
  auto_scan: boolean;
  scan_paths: string[];
  excluded_paths: string[];
  file_type_filters: string[];
  ai_confidence_threshold: number;
  auto_archive: boolean;
  ai_api_key?: string | null;
  has_ai_api_key?: boolean;
  ai_model: string;
  ai_temperature: number;
  ai_providers: AiProviderConfig[];
  ai_routing: AiRoutingConfig;
  vector_db: VectorDb;
  chroma_host: string;
  chroma_port: string;
  search_preferences: SearchPreferences;
  ocr_preferences: OCRPreferences;
  duplicate_preferences: DuplicatePreferences;
  extraction_preferences: ExtractionPreferences;
  embedding_preferences: EmbeddingPreferences;
  user_preferences: UserPreferences;
  workspace_settings: WorkspaceSettings;
  system_config: SystemConfig;
  onboarding_state?: StoredOnboardingState | null;
}

export const defaultSettingsBundle: SettingsBundle = {
  workspace_id: "default",
  workspace_name: "默认空间",
  home_page: "/assets",
  theme: "light",
  language: "zh-CN",
  sidebar_collapsed: false,
  layout_density: "comfortable",
  default_view_mode: "grid",
  auto_scan: true,
  scan_paths: [],
  excluded_paths: [],
  file_type_filters: [],
  ai_confidence_threshold: 0.7,
  auto_archive: false,
  ai_api_key: null,
  has_ai_api_key: false,
  ai_model: "gpt-4o",
  ai_temperature: 0.7,
  ai_providers: [],
  ai_routing: {
    text_model_id: "",
    vision_model_id: "",
    video_model_id: "",
    embedding_model_id: "",
    rotation_enabled: false,
  },
  vector_db: "chroma",
  chroma_host: "localhost",
  chroma_port: "8000",
  search_preferences: {
    default_mode: "global",
    show_history: true,
    recent_queries: [],
  },
  ocr_preferences: {
    auto_extract_after_archive: false,
    language: "zh-CN",
    batch_size: 10,
  },
  duplicate_preferences: {
    threshold: 0.92,
    auto_group: true,
  },
  extraction_preferences: {
    include_summary: true,
    include_tags: true,
    include_entities: true,
    include_relations: true,
  },
  embedding_preferences: {
    provider: "local",
    model: "hash-fallback",
    enabled: false,
  },
  user_preferences: {
    theme: "light",
    language: "zh-CN",
    sidebar_collapsed: false,
    layout_density: "comfortable",
    default_view_mode: "grid",
    search: {
      default_mode: "global",
      show_history: true,
      recent_queries: [],
    },
    ocr: {
      auto_extract_after_archive: false,
      language: "zh-CN",
      batch_size: 10,
    },
    duplicates: {
      threshold: 0.92,
      auto_group: true,
    },
  },
  workspace_settings: {
    workspace_id: "default",
    auto_scan: true,
    scan_paths: [],
    excluded_paths: [],
    file_type_filters: [],
    workspace_name: "默认空间",
    home_page: "/assets",
  },
  system_config: {
    ai_confidence_threshold: 0.7,
    auto_archive: false,
    ai_api_key: null,
    has_ai_api_key: false,
    ai_model: "gpt-4o",
    ai_temperature: 0.7,
    ai_providers: [],
    ai_routing: {
      text_model_id: "",
      vision_model_id: "",
      video_model_id: "",
      embedding_model_id: "",
      rotation_enabled: false,
    },
    vector_db: "chroma",
    chroma_host: "localhost",
    chroma_port: "8000",
    extraction: {
      include_summary: true,
      include_tags: true,
      include_entities: true,
      include_relations: true,
    },
    embedding: {
      provider: "local",
      model: "hash-fallback",
      enabled: false,
    },
  },
  onboarding_state: null,
};

// Resource Profile - hardware detection
export interface ResourceProfile {
  gpu: { present: boolean; name: string | null; memoryGB: number };
  cpu: { cores: number; loadPercent?: number };
  memory: { totalGB?: number; availableGB?: number };
  disk: { freeGB: number };
  network: { pingMs?: number; downMbps?: number };
}

// Local Model Preset
export interface LocalModelPreset {
  id: string;
  name: string;
  sizeGB: number;
  minVramGB: number;
  diskRequiredGB: number;
  recommended: string[];
  tags: string[];
  description: string;
}

// Cloud Model Preset
export interface CloudModelPreset {
  id: string;
  provider: string;
  priceLevel: string;
  speed: string;
  quality: string;
  scenarios: string;
}

// Industry Template
export interface IndustryTemplate {
  id: string;
  name: string;
  categories: string[];
}

// Custom Category
export interface CustomCategory {
  id: string;
  name: string;
  description: string;
  keywords: string[];
  fileSuffix: string[];
  pathContains: string[];
  icon: string;
  color: string;
  enabled: boolean;
}

// Model Recommendation Result
export interface ModelRecommendationResult {
  deviceLevel: string;
  recommendedMode: string;
  localModels: string[];
  cloudModels: string[];
  reason: string;
}
