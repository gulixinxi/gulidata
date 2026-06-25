import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { AiProviderConfig, SettingsBundle } from "@/lib/settings";
import { defaultSettingsBundle, writeStoredUserPreferences } from "@/lib/settings";
import { apiUrl } from "./url";

const API_BASE = apiUrl("/api/v1/settings");
const SETTINGS_REQUEST_TIMEOUT_MS = 6_000;

interface ApiEnvelope<T> {
  success?: boolean;
  data: T;
  message?: string;
  detail?: string;
  error?: string;
}

async function parseApiResponse<T>(res: Response): Promise<ApiEnvelope<T>> {
  const payload = (await res.json().catch(() => null)) as ApiEnvelope<T> | null;

  if (!res.ok || payload?.success === false) {
    throw new Error(
      payload?.message ||
        payload?.detail ||
        payload?.error ||
        `Request failed (${res.status})`,
    );
  }

  if (!payload) {
    throw new Error("服务端未返回有效响应。");
  }

  return payload;
}

function requestSignal(timeoutMs = SETTINGS_REQUEST_TIMEOUT_MS): AbortSignal | undefined {
  if (typeof AbortController === "undefined") return undefined;

  const controller = new AbortController();
  setTimeout(() => controller.abort(), timeoutMs);
  return controller.signal;
}
function normalizeSettingsBundle(payload: Partial<SettingsBundle> | undefined): SettingsBundle {
  const base = defaultSettingsBundle;
  const next = payload || {};
  const normalizeProvider = (provider: Partial<AiProviderConfig> | undefined): AiProviderConfig => ({
    id: provider?.id || "primary",
    name: provider?.name || provider?.display_name || "未命名模型",
    display_name: provider?.display_name || provider?.name || "未命名模型",
    provider: provider?.provider || "openai",
    base_url: provider?.base_url || "",
    model: provider?.model || "gpt-4o",
    api_key: provider?.api_key ?? null,
    has_api_key: provider?.has_api_key ?? Boolean(provider?.api_key),
    enabled: provider?.enabled ?? true,
    capabilities: provider?.capabilities?.length ? provider.capabilities : ["text"],
    weight: provider?.weight ?? 1,
  });

  return {
    ...base,
    ...next,
    search_preferences: {
      ...base.search_preferences,
      ...next.search_preferences,
    },
    ocr_preferences: {
      ...base.ocr_preferences,
      ...next.ocr_preferences,
    },
    duplicate_preferences: {
      ...base.duplicate_preferences,
      ...next.duplicate_preferences,
    },
    extraction_preferences: {
      ...base.extraction_preferences,
      ...next.extraction_preferences,
    },
    embedding_preferences: {
      ...base.embedding_preferences,
      ...next.embedding_preferences,
    },
    ai_providers: next.ai_providers?.length
      ? next.ai_providers.map(normalizeProvider)
      : base.ai_providers,
    ai_routing: {
      ...base.ai_routing,
      ...next.ai_routing,
    },
    user_preferences: {
      ...base.user_preferences,
      ...next.user_preferences,
      search: {
        ...base.user_preferences.search,
        ...next.user_preferences?.search,
      },
      ocr: {
        ...base.user_preferences.ocr,
        ...next.user_preferences?.ocr,
      },
      duplicates: {
        ...base.user_preferences.duplicates,
        ...next.user_preferences?.duplicates,
      },
    },
    workspace_settings: {
      ...base.workspace_settings,
      ...next.workspace_settings,
    },
    system_config: {
      ...base.system_config,
      ...next.system_config,
      extraction: {
        ...base.system_config.extraction,
        ...next.system_config?.extraction,
      },
      embedding: {
        ...base.system_config.embedding,
        ...next.system_config?.embedding,
      },
      ai_providers: next.system_config?.ai_providers?.length
        ? next.system_config.ai_providers.map(normalizeProvider)
        : next.ai_providers?.length
          ? next.ai_providers.map(normalizeProvider)
          : base.system_config.ai_providers,
      ai_routing: {
        ...base.system_config.ai_routing,
        ...next.system_config?.ai_routing,
        ...next.ai_routing,
      },
    },
  };
}

export function useSettings() {
  return useQuery({
    queryKey: ["settings"],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/preferences`, { signal: requestSignal() });
      const data = await parseApiResponse<Partial<SettingsBundle>>(res);
      const bundle = normalizeSettingsBundle(data.data as Partial<SettingsBundle>);
      writeStoredUserPreferences(bundle);
      return bundle;
    },
    retry: 1,
  });
}

export function useUpdateSettings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (settings: Partial<SettingsBundle>) => {
      const res = await fetch(`${API_BASE}/preferences`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = await parseApiResponse<Partial<SettingsBundle>>(res);
      return normalizeSettingsBundle(data.data as Partial<SettingsBundle>);
    },
    onSuccess: (bundle) => {
      writeStoredUserPreferences(bundle);
      queryClient.setQueryData(["settings"], bundle);
      queryClient.invalidateQueries({ queryKey: ["settings"] });
    },
  });
}

export interface ResourceProfile {
  gpu: { present: boolean; name: string | null; memoryGB: number; type: string | null };
  cpu: { cores: number; physicalCores: number; loadPercent: number; model: string };
  memory: { totalGB: number; availableGB: number; usedGB: number; percentUsed: number };
  disk: { totalGB: number; freeGB: number; usedPercent: number };
  network: { pingMs: number; downMbps: number; connected: boolean };
}

type RawResourceProfile = {
  gpu?: Partial<ResourceProfile["gpu"]> | null;
  cpu?: Partial<ResourceProfile["cpu"]> | null;
  memory?: Partial<ResourceProfile["memory"]> | null;
  disk?: Partial<ResourceProfile["disk"]> | null;
  network?: Partial<ResourceProfile["network"]> | null;
};

function finiteNumber(value: unknown, fallback = 0) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function normalizeResourceProfile(profile: RawResourceProfile | undefined): ResourceProfile {
  const totalMemory = finiteNumber(profile?.memory?.totalGB);
  const availableMemory = finiteNumber(profile?.memory?.availableGB);
  const usedMemory = finiteNumber(profile?.memory?.usedGB, Math.max(0, totalMemory - availableMemory));
  const percentUsed = finiteNumber(
    profile?.memory?.percentUsed,
    totalMemory > 0 ? Math.round((usedMemory / totalMemory) * 100) : 0,
  );

  return {
    gpu: {
      present: profile?.gpu?.present ?? false,
      name: profile?.gpu?.name || null,
      memoryGB: finiteNumber(profile?.gpu?.memoryGB),
      type: profile?.gpu?.type || null,
    },
    cpu: {
      cores: finiteNumber(profile?.cpu?.cores),
      physicalCores: finiteNumber(profile?.cpu?.physicalCores),
      loadPercent: finiteNumber(profile?.cpu?.loadPercent),
      model: profile?.cpu?.model || "未获取型号",
    },
    memory: {
      totalGB: totalMemory,
      availableGB: availableMemory,
      usedGB: usedMemory,
      percentUsed,
    },
    disk: {
      totalGB: finiteNumber(profile?.disk?.totalGB),
      freeGB: finiteNumber(profile?.disk?.freeGB),
      usedPercent: finiteNumber(profile?.disk?.usedPercent),
    },
    network: {
      pingMs: finiteNumber(profile?.network?.pingMs),
      downMbps: finiteNumber(profile?.network?.downMbps),
      connected: profile?.network?.connected ?? false,
    },
  };
}

export interface ModelRecommendation {
  // 新结构 (from model_recommender.py)
  deviceLevel?: string;
  recommendedMode?: string;
  localModels?: string[];
  cloudModels?: string[];
  reason?: string;
// 旧结构 (model-workspace.tsx, model-recommend-card.tsx uses these)
  local_models?: string[];
  cloud_models?: string[];
  primary_local?: string | null;
  primary_cloud?: string | null;
  strategy?: "local" | "cloud" | "hybrid";
  reasoning?: string;
  gpu_info?: { type: string; memory_gb: number; has_gpu: boolean };
  system_info?: { memory_gb: number; disk_free_gb: number; network_connected: boolean };
}

function normalizeModelRecommendation(recommendation: ModelRecommendation | undefined): ModelRecommendation {
  const localModels = recommendation?.localModels || recommendation?.local_models || [];
  const cloudModels = recommendation?.cloudModels || recommendation?.cloud_models || [];
  const recommendedMode = recommendation?.recommendedMode || recommendation?.strategy || "local_first";
  const strategy =
    recommendedMode === "cloud_first"
      ? "cloud"
      : recommendedMode === "local_only"
        ? "local"
        : "hybrid";

  return {
    ...recommendation,
    localModels,
    cloudModels,
    local_models: localModels,
    cloud_models: cloudModels,
    primary_local: recommendation?.primary_local || localModels[0] || null,
    primary_cloud: recommendation?.primary_cloud || cloudModels[0] || null,
    strategy: recommendation?.strategy || strategy,
    reasoning: recommendation?.reasoning || recommendation?.reason || "",
  };
}

export interface ModelRuntimeStatus {
  local: {
    runtime: string;
    installed: boolean;
    reachable: boolean;
    base_url: string;
    detected_models: string[];
    download_url: string;
    serve_command: string;
    executable_path?: string | null;
    error?: string | null;
  };
  cloud: {
    ready: boolean;
    configured_providers: Array<{
      id: string;
      name: string;
      provider: string;
      model: string;
      base_url: string;
      has_api_key: boolean;
      enabled: boolean;
    }>;
  };
}

export interface ModelSetupStepState {
  status: "idle" | "active" | "done" | "error";
  message?: string | null;
  updated_at?: string | null;
}

export interface ModelSetupState {
  strategy: "local" | "cloud" | "hybrid";
  current_step: "detect" | "runtime" | "download" | "verify" | "apply" | "trial";
  steps: Record<string, ModelSetupStepState>;
  last_verification?: Record<string, unknown> | null;
  active_download?: LocalModelDownloadTask | null;
  candidate_provider_id?: string | null;
  candidate_model?: string | null;
  candidate_source?: "local" | "cloud" | null;
  preferred_local_model?: string | null;
  preferred_cloud_model?: string | null;
}

export interface VerifyModelPayload {
  source: "local" | "cloud";
  provider: string;
  model: string;
  base_url?: string;
  api_key?: string | null;
}

export interface VerifyModelResult {
  success: boolean;
  source: "local" | "cloud";
  stage: string;
  message: string;
  detail?: string;
  base_url?: string;
}

export interface DownloadLocalModelResult {
  success: boolean;
  stage: string;
  status?: "queued" | "running" | "done" | "error";
  message: string;
  detail?: string;
  task?: LocalModelDownloadTask;
}

export interface LocalModelDownloadTask {
  task_id: string;
  model: string;
  status: "queued" | "running" | "done" | "error";
  stage: string;
  progress: number;
  message: string;
  detail?: string;
  logs: string[];
  created_at: string;
  updated_at: string;
  started_at?: string | null;
  finished_at?: string | null;
  process_id?: number | null;
  downloaded_bytes?: number;
  total_bytes?: number;
  speed_bytes_per_second?: number;
  eta?: string | null;
  current_phase?: string | null;
}

export interface OllamaInstallerDownloadTask {
  task_id: string;
  status: "queued" | "running" | "done" | "error";
  stage: string;
  progress: number;
  message: string;
  detail?: string;
  download_url: string;
  installer_path?: string | null;
  downloaded_bytes?: number;
  total_bytes?: number;
  logs: string[];
  current_phase?: string | null;
  created_at: string;
  updated_at: string;
  started_at?: string | null;
  finished_at?: string | null;
}

export interface DownloadOllamaInstallerResult {
  success: boolean;
  stage: string;
  status?: "queued" | "running" | "done" | "error";
  message: string;
  detail?: string;
  task?: OllamaInstallerDownloadTask;
}

export interface IndustryTemplate {
  id: string;
  name: string;
  description: string;
  icon: string;
  categories: string[];
}

export interface CustomCategory {
  id: string;
  name: string;
  description?: string;
  color?: string;
  icon?: string;
  created_at: string;
  updated_at: string;
}

export interface CategoryPreview {
  category: string;
  sample_files: string[];
  match_count: number;
}

export function useResourceProfile() {
  return useQuery({
    queryKey: ["settings", "resource-profile"],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/resource-profile`);
      const data = await parseApiResponse<RawResourceProfile>(res);
      return normalizeResourceProfile(data.data);
    },
  });
}

export function useModelRecommendation(industry?: string, privacyMode?: string) {
  return useQuery({
    queryKey: ["settings", "model-recommendation", industry, privacyMode],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (industry) params.set("industry", industry);
      if (privacyMode) params.set("privacy_mode", privacyMode);
      const res = await fetch(`${API_BASE}/model-recommendation?${params}`);
      const data = await parseApiResponse<ModelRecommendation>(res);
      return normalizeModelRecommendation(data.data);
    },
  });
}

export function useModelRuntimeStatus() {
  return useQuery({
    queryKey: ["settings", "model-runtime"],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/model-runtime`);
      const data = await parseApiResponse<ModelRuntimeStatus>(res);
      return data.data;
    },
    retry: 1,
    staleTime: 5_000,
    refetchOnMount: "always",
    refetchOnReconnect: true,
    refetchOnWindowFocus: true,
  });
}

export function useModelSetupState() {
  return useQuery({
    queryKey: ["settings", "model-setup"],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/model-setup`);
      const data = await parseApiResponse<ModelSetupState>(res);
      return data.data;
    },
  });
}

export function useLocalModelDownloadTask(taskId?: string | null) {
  return useQuery({
    queryKey: ["settings", "model-download", taskId],
    enabled: Boolean(taskId),
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/model-download/${taskId}`);
      const data = await parseApiResponse<LocalModelDownloadTask>(res);
      return data.data;
    },
    refetchInterval: (query) => {
      const task = query.state.data;
      if (!task) return 2_000;
      return task.status === "queued" || task.status === "running" ? 2_000 : false;
    },
  });
}

export function useUpdateModelSetupState() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (patch: Partial<ModelSetupState>) => {
      const res = await fetch(`${API_BASE}/model-setup`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await parseApiResponse<ModelSetupState>(res);
      return data.data;
    },
    onSuccess: (state) => {
      queryClient.setQueryData(["settings", "model-setup"], state);
      queryClient.invalidateQueries({ queryKey: ["settings", "model-setup"] });
    },
  });
}

export function useVerifyModelSetup() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: VerifyModelPayload) => {
      const res = await fetch(`${API_BASE}/model-verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await parseApiResponse<VerifyModelResult>(res);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings", "model-setup"] });
      queryClient.invalidateQueries({ queryKey: ["settings", "model-runtime"] });
    },
  });
}

export function useDownloadLocalModel() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ model }: { model: string }) => {
      const res = await fetch(`${API_BASE}/model-download`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model }),
      });
      const data = await parseApiResponse<DownloadLocalModelResult>(res);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings", "model-setup"] });
      queryClient.invalidateQueries({ queryKey: ["settings", "model-runtime"] });
      queryClient.invalidateQueries({ queryKey: ["settings", "model-download"] });
    },
  });
}

export function useRetryLocalModelDownload() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ taskId }: { taskId: string }) => {
      const res = await fetch(`${API_BASE}/model-download/${taskId}/retry`, {
        method: "POST",
      });
      const data = await parseApiResponse<DownloadLocalModelResult>(res);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings", "model-setup"] });
      queryClient.invalidateQueries({ queryKey: ["settings", "model-runtime"] });
      queryClient.invalidateQueries({ queryKey: ["settings", "model-download"] });
    },
  });
}

export function useOllamaInstallerDownloadTask(taskId?: string | null) {
  return useQuery({
    queryKey: ["settings", "ollama-installer-download", taskId],
    enabled: Boolean(taskId),
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/ollama-installer-download/${taskId}`);
      const data = await parseApiResponse<OllamaInstallerDownloadTask>(res);
      return data.data;
    },
    refetchInterval: (query) => {
      const task = query.state.data;
      if (!task) return 2_000;
      return task.status === "queued" || task.status === "running" ? 1_000 : false;
    },
  });
}

export function useDownloadOllamaInstaller() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ downloadUrl }: { downloadUrl?: string }) => {
      const res = await fetch(`${API_BASE}/ollama-installer-download`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ download_url: downloadUrl }),
      });
      const data = await parseApiResponse<DownloadOllamaInstallerResult>(res);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings", "model-runtime"] });
      queryClient.invalidateQueries({ queryKey: ["settings", "ollama-installer-download"] });
    },
  });
}

export function useRetryOllamaInstallerDownload() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ taskId }: { taskId: string }) => {
      const res = await fetch(`${API_BASE}/ollama-installer-download/${taskId}/retry`, {
        method: "POST",
      });
      const data = await parseApiResponse<DownloadOllamaInstallerResult>(res);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings", "model-runtime"] });
      queryClient.invalidateQueries({ queryKey: ["settings", "ollama-installer-download"] });
    },
  });
}

export function useIndustryTemplates() {
  return useQuery({
    queryKey: ["settings", "industry-templates"],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/industry-templates`);
      const data = await parseApiResponse<IndustryTemplate[]>(res);
      return data.data;
    },
  });
}

export function useCustomCategories() {
  return useQuery({
    queryKey: ["settings", "custom-categories"],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/custom-categories`);
      const data = await parseApiResponse<CustomCategory[]>(res);
      return data.data;
    },
  });
}

export function useUpdateCustomCategory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...updates }: Partial<CustomCategory> & { id: string }) => {
      const res = await fetch(`${API_BASE}/custom-categories`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...updates }),
      });
      const data = await parseApiResponse<CustomCategory>(res);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings", "custom-categories"] });
    },
  });
}

export function useDeleteCustomCategory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`${API_BASE}/custom-categories?id=${id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await parseApiResponse<null>(res);
        throw new Error(data.message || "删除失败");
      }
      return { success: true };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings", "custom-categories"] });
    },
  });
}

export async function downloadDiagnosticsArchive(): Promise<void> {
  const res = await fetch(`${API_BASE}/diagnostics/export`);
  if (!res.ok) {
    throw new Error(`诊断日志导出失败 (${res.status})`);
  }

  const blob = await res.blob();
  const disposition = res.headers.get("Content-Disposition") || "";
  const match = disposition.match(/filename="([^"]+)"/);
  const filename = match?.[1] || `gulidata-diagnostics-${Date.now()}.zip`;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
