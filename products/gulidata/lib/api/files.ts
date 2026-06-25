/**
 * 文件相关 API hooks
 */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type {
  ExecuteOrganizeInput,
  ExecuteOrganizeResult,
  FileRiskFlag,
  GenerateOrganizePreviewInput,
  GenerateOrganizePreviewResult,
  OrganizeAction,
  OrganizeRecord,
  OrganizeSuggestion,
  RollbackOrganizeInput,
  ScanFolderInput,
  ScanFolderResult,
  ScannedFile,
} from "../types/files";
import { apiUrl } from "./url";

const API_BASE = apiUrl("/api/v1/files");

interface ApiEnvelope<T> {
  success?: boolean;
  data: T;
  message?: string;
  detail?: string;
  error?: string;
}

async function parseApiResponse<T>(res: Response): Promise<ApiEnvelope<T>> {
  const payload = await res.json().catch(() => null) as ApiEnvelope<T> | null;

  if (!res.ok || payload?.success === false) {
    throw new Error(
      payload?.message
      || payload?.detail
      || payload?.error
      || `Request failed (${res.status})`,
    );
  }

  if (!payload) {
    throw new Error("服务端未返回有效响应。");
  }

  return payload;
}

function pathDirectory(path: string) {
  return path.replace(/[/\\][^/\\]+$/, "") || path;
}

function fileNameFromPath(path: string) {
  return path.split(/[\\/]/).filter(Boolean).pop() || path;
}

function extensionFromName(name: string) {
  const match = /\.([^.]+)$/.exec(name);
  return match?.[1]?.toLowerCase() || "";
}

function classifyFileType(extension: string): ScannedFile["type"] {
  if (["doc", "docx", "pdf", "txt", "ppt", "pptx"].includes(extension)) return "document";
  if (["jpg", "jpeg", "png", "webp", "gif"].includes(extension)) return "image";
  if (["xls", "xlsx", "csv"].includes(extension)) return "spreadsheet";
  if (["zip", "rar", "7z"].includes(extension)) return "archive";
  if (["mp4", "mov", "avi"].includes(extension)) return "video";
  return "other";
}

function detectRiskFlags(path: string, name = fileNameFromPath(path)): FileRiskFlag[] {
  const text = `${path} ${name}`.toLowerCase();
  const flags: FileRiskFlag[] = [];
  if (/(node_modules|\.git|venv|dist|build)/i.test(text)) flags.push("project_directory");
  if (/\.(exe|dll|bat|cmd|msi)$/i.test(name)) flags.push("executable_file");
  if (/(身份证|银行卡|密码|secret|key)/i.test(text)) flags.push("privacy");
  if (/(软件|program files|appdata)/i.test(text)) flags.push("software_directory");
  return flags;
}

function mergeUniqueFlags(...groups: FileRiskFlag[][]) {
  return Array.from(new Set(groups.flat()));
}

function normalizeScannedFile(item: Record<string, unknown>, index: number, fallbackBasePath: string): ScannedFile {
  const path = String(item.path || item.sourcePath || item.source_path || `${fallbackBasePath}/文件_${index + 1}.txt`);
  const name = String(item.name || item.file_name || fileNameFromPath(path));
  const extension = String(item.extension || extensionFromName(name)).toLowerCase();
  return {
    id: String(item.id || item.file_id || `scan-${index + 1}`),
    name,
    path,
    directory: String(item.directory || pathDirectory(path)),
    extension,
    size: Number(item.size || 0),
    modifiedAt: String(item.modifiedAt || item.modified_at || item.updated_at || new Date().toISOString()),
    type: classifyFileType(extension),
    riskFlags: Array.isArray(item.riskFlags) ? (item.riskFlags as FileRiskFlag[]) : detectRiskFlags(path, name),
  };
}

function buildScanStats(files: ScannedFile[]): ScanFolderResult["stats"] {
  return {
    total: files.length,
    documents: files.filter((file) => file.type === "document").length,
    images: files.filter((file) => file.type === "image").length,
    spreadsheets: files.filter((file) => file.type === "spreadsheet").length,
    archives: files.filter((file) => file.type === "archive").length,
    others: files.filter((file) => !["document", "image", "spreadsheet", "archive"].includes(file.type)).length,
  };
}

function fallbackScannedFiles(basePath: string): ScannedFile[] {
  const now = new Date().toISOString();
  return [
    `${basePath}/客户A_合同协议.pdf`,
    `${basePath}/2026年发票票据.xlsx`,
    `${basePath}/报价单_项目A.xlsx`,
    `${basePath}/方案_proposal.docx`,
    `${basePath}/素材图片.png`,
    `${basePath}/node_modules/secret-key.txt`,
  ].map((path, index) => normalizeScannedFile({ path, modifiedAt: now, size: (index + 1) * 128000 }, index, basePath));
}

function categoryForFile(file: ScannedFile) {
  const text = `${file.name} ${file.extension}`.toLowerCase();
  if (/(合同|协议|contract)/i.test(text)) return ["合同资料", "匹配合同 / 协议 / contract 规则"] as const;
  if (/(发票|invoice|票据)/i.test(text)) return ["发票票据", "匹配发票 / invoice / 票据规则"] as const;
  if (/(报价|报价单|quotation)/i.test(text)) return ["报价资料", "匹配报价 / quotation 规则"] as const;
  if (/(方案|plan|proposal)/i.test(text)) return ["方案文档", "匹配方案 / proposal 规则"] as const;
  if (/(报表|report|xlsx|csv)/i.test(text)) return ["数据报表", "匹配报表或表格规则"] as const;
  if (/(图片|jpg|png|jpeg|webp)/i.test(text)) return ["图片素材", "匹配图片文件规则"] as const;
  if (/(视频|mp4|mov)/i.test(text)) return ["视频素材", "匹配视频文件规则"] as const;
  if (/(压缩包|zip|rar|7z)/i.test(text)) return ["压缩归档", "匹配压缩包规则"] as const;
  if (/(简历|resume)/i.test(text)) return ["人事资料", "匹配简历 / resume 规则"] as const;
  return ["待人工确认", "未命中稳定规则，需要人工确认"] as const;
}

function tagsForCategory(category: string) {
  return category === "待人工确认" ? ["待确认"] : [category.replace(/资料|票据|文档|素材|归档/g, ""), "本地整理"].filter(Boolean);
}

function actionForFile(file: ScannedFile): OrganizeAction {
  if (file.riskFlags.length) return "skip";
  return file.type === "archive" ? "copy" : "copy";
}

function buildSuggestion(file: ScannedFile, input: GenerateOrganizePreviewInput, index: number): OrganizeSuggestion {
  const [category, reason] = categoryForFile(file);
  const action = actionForFile(file);
  const libraryPath = input.libraryPath || "资料库";
  return {
    id: `suggestion-${index + 1}`,
    fileId: file.id,
    fileName: file.name,
    sourcePath: file.path,
    currentDirectory: file.directory,
    suggestedCategory: category,
    suggestedAction: action,
    targetPath: action === "skip" ? file.path : `${libraryPath}/${category}/${file.name}`,
    confidence: category === "待人工确认" ? 52 : file.riskFlags.length ? 40 : 88,
    riskFlags: file.riskFlags,
    reason,
    selected: action !== "skip" && !file.riskFlags.includes("privacy"),
  };
}

function markDuplicateRisk(suggestions: OrganizeSuggestion[]) {
  const nameCounts = new Map<string, number>();
  const targetCounts = new Map<string, number>();

  for (const suggestion of suggestions) {
    const nameKey = suggestion.fileName.trim().toLowerCase();
    const targetKey = suggestion.targetPath.trim().toLowerCase();
    nameCounts.set(nameKey, (nameCounts.get(nameKey) || 0) + 1);
    targetCounts.set(targetKey, (targetCounts.get(targetKey) || 0) + 1);
  }

  return suggestions.map((suggestion) => {
    const duplicateName = (nameCounts.get(suggestion.fileName.trim().toLowerCase()) || 0) > 1;
    const duplicateTarget = suggestion.suggestedAction !== "skip" && (targetCounts.get(suggestion.targetPath.trim().toLowerCase()) || 0) > 1;
    const extraFlags: FileRiskFlag[] = [];
    if (duplicateName || duplicateTarget) extraFlags.push("duplicate_name");
    return {
      ...suggestion,
      riskFlags: mergeUniqueFlags(suggestion.riskFlags, extraFlags),
    };
  });
}

function normalizeSuggestion(item: Record<string, unknown>, file: ScannedFile | undefined, index: number, input: GenerateOrganizePreviewInput): OrganizeSuggestion {
  const fallback = file ? buildSuggestion(file, input, index) : buildSuggestion(fallbackScannedFiles(input.libraryPath || "资料库")[0], input, index);
  return {
    ...fallback,
    id: String(item.id || item.suggestion_id || fallback.id),
    fileId: String(item.fileId || item.file_id || fallback.fileId),
    fileName: String(item.fileName || item.file_name || item.name || fallback.fileName),
    sourcePath: String(item.sourcePath || item.source_path || fallback.sourcePath),
    currentDirectory: String(item.currentDirectory || item.current_directory || fallback.currentDirectory),
    suggestedCategory: String(item.suggestedCategory || item.suggested_category || item.category || fallback.suggestedCategory),
    suggestedAction: (item.suggestedAction || item.suggested_action || item.action || fallback.suggestedAction) as OrganizeAction,
    targetPath: String(item.targetPath || item.target_path || fallback.targetPath),
    confidence: Number(item.confidence || fallback.confidence),
    riskFlags: Array.isArray(item.riskFlags) ? (item.riskFlags as FileRiskFlag[]) : fallback.riskFlags,
    reason: String(item.reason || fallback.reason),
    selected: item.selected === undefined ? fallback.selected : Boolean(item.selected),
  };
}

function buildPreviewSummary(suggestions: OrganizeSuggestion[], libraryPath = "资料库", fallback = false): GenerateOrganizePreviewResult["summary"] {
  return {
    scanned: suggestions.length,
    selected: suggestions.filter((item) => item.selected).length,
    keepOriginal: suggestions.filter((item) => item.suggestedAction === "keep" || item.suggestedAction === "skip").length,
    riskCount: suggestions.filter((item) => item.riskFlags.length > 0).length,
    targetLibraryPath: libraryPath,
    rollbackEnabled: true,
    fallback,
  };
}

function recordsFromSuggestions(suggestions: OrganizeSuggestion[], rollbackId: string, fallback = false): OrganizeRecord[] {
  const now = new Date().toISOString();
  return suggestions.map((suggestion, index) => ({
    id: `record-${Date.now()}-${index + 1}`,
    fileName: suggestion.fileName,
    sourcePath: suggestion.sourcePath,
    targetPath: suggestion.targetPath,
    action: suggestion.suggestedAction,
    category: suggestion.suggestedCategory,
    status: suggestion.selected && suggestion.suggestedAction !== "skip" ? "success" : "skipped",
    rollbackId,
    createdAt: now,
    riskFlags: suggestion.riskFlags,
    summary: `${suggestion.fileName} 建议归入 ${suggestion.suggestedCategory}，命中原因：${suggestion.reason}`,
    tags: tagsForCategory(suggestion.suggestedCategory),
    fallback,
  }));
}

export async function scanFolder(input: ScanFolderInput): Promise<ScanFolderResult> {
  try {
    const res = await fetch(`${API_BASE}/scan-folder`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        folder_path: input.path,
        path: input.path,
        recursive: true,
        max_depth: input.maxDepth ?? 3,
        include_hidden: input.includeHidden ?? false,
        file_types: input.fileTypes,
      }),
    });
    const envelope = await parseApiResponse<Record<string, unknown>>(res);
    const rawFiles = (envelope.data.files || envelope.data.items || []) as Record<string, unknown>[];
    const files = rawFiles.map((item, index) => normalizeScannedFile(item, index, input.path));
    return {
      files,
      stats: buildScanStats(files),
      warnings: Array.isArray(envelope.data.warnings) ? (envelope.data.warnings as string[]) : [],
      source: "api",
    };
  } catch (error) {
    const files = fallbackScannedFiles(input.path || "演示目录");
    return {
      files,
      stats: buildScanStats(files),
      warnings: [`当前为本地演示扫描，真实扫描接口暂不可用：${error instanceof Error ? error.message : "未知错误"}`],
      source: "fallback",
    };
  }
}

export async function generateOrganizePreview(input: GenerateOrganizePreviewInput): Promise<GenerateOrganizePreviewResult> {
  if (input.aiMode === "none") {
    const suggestions = markDuplicateRisk(input.files.map((file, index) => buildSuggestion(file, input, index)));
    return {
      suggestions,
      summary: buildPreviewSummary(suggestions, input.libraryPath || "资料库", true),
      warnings: ["当前为基础规则预览，未连接 AI 预览接口。"],
      source: "fallback",
    };
  }

  try {
    const res = await fetch(`${API_BASE}/organize-preview`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        files: input.files,
        ai_mode: input.aiMode,
        classification_scheme: input.classificationScheme,
        archive_mode: input.archiveMode,
        library_path: input.libraryPath,
      }),
    });
    const envelope = await parseApiResponse<Record<string, unknown>>(res);
    const rawSuggestions = (envelope.data.suggestions || envelope.data.items || []) as Record<string, unknown>[];
    const suggestions = rawSuggestions.length
      ? rawSuggestions.map((item, index) => normalizeSuggestion(item, input.files[index], index, input))
      : input.files.map((file, index) => buildSuggestion(file, input, index));
    return {
      suggestions: markDuplicateRisk(suggestions),
      summary: buildPreviewSummary(suggestions, input.libraryPath || "资料库", false),
      warnings: Array.isArray(envelope.data.warnings) ? (envelope.data.warnings as string[]) : [],
      source: "api",
    };
  } catch (error) {
    const suggestions = markDuplicateRisk(input.files.map((file, index) => buildSuggestion(file, input, index)));
    return {
      suggestions,
      summary: buildPreviewSummary(suggestions, input.libraryPath || "资料库", true),
      warnings: [`当前为本地演示建议，真实预览接口暂不可用：${error instanceof Error ? error.message : "未知错误"}`],
      source: "fallback",
    };
  }
}

export async function executeOrganize(input: ExecuteOrganizeInput): Promise<ExecuteOrganizeResult> {
  const suggestions = input.suggestions.filter((suggestion) => suggestion.selected);
  const rollbackId = `rollback-${Date.now()}`;
  try {
    const res = await fetch(`${API_BASE}/execute-organize`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        suggestions,
        options: input.options,
      }),
    });
    const envelope = await parseApiResponse<Record<string, unknown>>(res);
    const records = Array.isArray(envelope.data.records)
      ? (envelope.data.records as OrganizeRecord[])
      : recordsFromSuggestions(suggestions, String(envelope.data.rollbackId || envelope.data.rollback_id || rollbackId), false);
    return {
      jobId: String(envelope.data.jobId || envelope.data.job_id || `job-${Date.now()}`),
      status: (envelope.data.status as ExecuteOrganizeResult["status"]) || "success",
      moved: Number(envelope.data.moved || 0),
      copied: Number(envelope.data.copied || records.filter((record) => record.action === "copy").length),
      skipped: Number(envelope.data.skipped || records.filter((record) => record.status === "skipped").length),
      failed: Number(envelope.data.failed || 0),
      rollbackId: String(envelope.data.rollbackId || envelope.data.rollback_id || rollbackId),
      records,
      warnings: Array.isArray(envelope.data.warnings) ? (envelope.data.warnings as string[]) : [],
      source: "api",
    };
  } catch (error) {
    const records = recordsFromSuggestions(input.suggestions, rollbackId, true);
    return {
      jobId: `fallback-job-${Date.now()}`,
      status: "success",
      moved: 0,
      copied: records.filter((record) => record.status === "success" && record.action === "copy").length,
      skipped: records.filter((record) => record.status === "skipped").length,
      failed: 0,
      rollbackId,
      records,
      warnings: [`当前为本地演示执行记录，未移动真实文件：${error instanceof Error ? error.message : "未知错误"}`],
      source: "fallback",
    };
  }
}

export async function rollbackOrganize(input: RollbackOrganizeInput): Promise<{ ok: boolean; warning?: string }> {
  try {
    const res = await fetch(`${API_BASE}/rollback-organize`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rollback_id: input.rollbackId, rollbackId: input.rollbackId }),
    });
    await parseApiResponse(res);
    return { ok: true };
  } catch (error) {
    if (typeof window !== "undefined") {
      try {
        const historyKey = "gulidata:organize-history:v1";
        const assetsKey = "gulidata:assets:v1";
        const history = JSON.parse(window.localStorage.getItem(historyKey) || "[]");
        const assets = JSON.parse(window.localStorage.getItem(assetsKey) || "[]");
        const nextHistory = Array.isArray(history)
          ? history.filter((record) => record.rollbackId !== input.rollbackId)
          : [];
        const nextAssets = Array.isArray(assets)
          ? assets.filter((asset) => asset.rollbackId !== input.rollbackId)
          : [];
        window.localStorage.setItem(historyKey, JSON.stringify(nextHistory));
        window.localStorage.setItem(assetsKey, JSON.stringify(nextAssets));
        window.dispatchEvent(new CustomEvent("gulidata:organize-local-data-changed"));
        return { ok: true, warning: "真实回滚接口暂不可用，已先清除本地整理记录。" };
      } catch {
        // fall through to warning
      }
    }
    return {
      ok: false,
      warning: `真实回滚接口暂不可用，请在整理历史中查看回滚记录：${error instanceof Error ? error.message : "未知错误"}`,
    };
  }
}

export interface FileResponse {
  id: string;
  name: string;
  path: string;
  size: number;
  file_type: string;
  status: string;
  protected?: boolean;
  protected_reason?: string;
  object_type?: string;
  updated_at?: string;
  modified_at?: string;
  created_at?: string;
  ai_tags?: string[];
  risk_level?: string;
  suggestion?: {
    action: "archive" | "delete" | "organize";
    label: string;
    target_path: string;
    confidence: number;
    reason: string;
    tags: string[];
    risk_level: string;
    source: "rule" | "heuristic";
    source_label: string;
    rule_id?: string;
    learned_from_action: boolean;
  };
}

export interface FileSummaryResponse {
  file_id: string;
  file_name: string;
  status: string;
  file_type: string;
  path: string;
  updated_at?: string | null;
  summary: string;
  summary_source: "generated" | "fallback";
  content_source: "docx_xml" | "pdf_text_layer" | "plain_text" | "plain_text_fallback" | "metadata";
  generation_status: "completed" | "fallback";
  generation_hint: string;
  summary_updated_at?: string | null;
  key_points: string[];
  tags: string[];
  related_queries: string[];
}

export interface FileSummaryRefreshTask {
  task_id: string;
  file_id: string;
  status: "pending" | "running" | "completed" | "failed";
  progress: number;
  message: string;
  error_message?: string | null;
  result?: FileSummaryResponse | null;
}

export interface FilesListResponse {
  files: FileResponse[];
  total: number;
  page: number;
  page_size: number;
}

// 获取文件列表
export function useFiles(params?: { status?: string; page?: number }) {
  return useQuery({
    queryKey: ["files", params],
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (params?.status) searchParams.set("status", params.status);
      if (params?.page) searchParams.set("page", String(params.page));

      const res = await fetch(`${API_BASE}?${searchParams}`);
      const data = await parseApiResponse<FilesListResponse>(res);
      return data.data as FilesListResponse;
    },
  });
}

// 获取待整理文件
export function usePendingFiles() {
  return useQuery({
    queryKey: ["files", "pending"],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}?status=pending`);
      const data = await parseApiResponse<FilesListResponse>(res);
      return data.data.files as FileResponse[];
    },
  });
}

// 确认文件操作
interface ConfirmRequest {
  file_ids: string[];
  action: "organize" | "archive" | "delete";
}

interface ConfirmPayload {
  processed?: number;
  processed_count?: number;
  affected?: number;
  action?: string;
  file_ids?: string[];
  results?: Array<{ file_id: string; status: string; error?: string }>;
}

export function useConfirmFiles() {
  const queryClient = useQueryClient();

  return useMutation<ApiEnvelope<ConfirmPayload>, Error, ConfirmRequest>({
    mutationFn: async (request: ConfirmRequest) => {
      const res = await fetch(`${API_BASE}/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
      });
      return parseApiResponse(res);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["files"] });
    },
  });
}

// 扫描文件
interface ScanRequest {
  paths: string[];
  recursive?: boolean;
  calculate_hash?: boolean;
  embed?: boolean;
}

interface ScanStartPayload {
  task_id: string;
  status: string;
}

export function useScanFiles() {
  return useMutation<ApiEnvelope<ScanStartPayload>, Error, ScanRequest>({
    mutationFn: async (request: ScanRequest) => {
      const res = await fetch(`${API_BASE}/scan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
      });
      return parseApiResponse(res);
    },
  });
}

// 获取扫描进度
export interface ScanProgress {
  task_id: string;
  status: "pending" | "running" | "completed";
  progress: number;
  files_found: number;
  files_scanned: number;
  current_path: string;
}

export function useScanProgress(taskId: string | null) {
  return useQuery({
    queryKey: ["scan-progress", taskId],
    queryFn: async () => {
      if (!taskId) throw new Error("No taskId");
      const res = await fetch(`${API_BASE}/scan/${taskId}`);
      const data = await parseApiResponse<ScanProgress>(res);
      return data.data as ScanProgress;
    },
    enabled: !!taskId,
    refetchInterval: 1000,
  });
}

// 获取支持的文件类型
export function useSupportedTypes() {
  return useQuery({
    queryKey: ["files", "supported-types"],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/supported-types`);
      const data = await parseApiResponse<{ types: string[] }>(res);
      return data.data.types as string[];
    },
  });
}

export function useFileSummary(fileId: string | null) {
  return useQuery({
    queryKey: ["files", "summary", fileId],
    enabled: Boolean(fileId),
    queryFn: async () => {
      if (!fileId) throw new Error("No fileId");
      const res = await fetch(`${API_BASE}/${fileId}/summary`);
      const data = await parseApiResponse<FileSummaryResponse>(res);
      return data.data as FileSummaryResponse;
    },
  });
}

export function useRefreshFileSummary(fileId: string | null) {
  const queryClient = useQueryClient();

  return useMutation<ApiEnvelope<FileSummaryRefreshTask>, Error, void>({
    mutationFn: async () => {
      if (!fileId) throw new Error("No fileId");
      const res = await fetch(`${API_BASE}/${fileId}/summary/refresh`, {
        method: "POST",
      });
      return parseApiResponse<FileSummaryRefreshTask>(res);
    },
    onSuccess: (payload) => {
      queryClient.setQueryData(["files", "summary-refresh", fileId, payload.data.task_id], payload.data);
      queryClient.invalidateQueries({ queryKey: ["files"] });
    },
  });
}

export function useFileSummaryRefreshTask(fileId: string | null, taskId: string | null) {
  return useQuery({
    queryKey: ["files", "summary-refresh", fileId, taskId],
    enabled: Boolean(fileId && taskId),
    queryFn: async () => {
      if (!fileId || !taskId) throw new Error("No fileId or taskId");
      const res = await fetch(`${API_BASE}/${fileId}/summary/refresh/${taskId}`);
      const data = await parseApiResponse<FileSummaryRefreshTask>(res);
      return data.data as FileSummaryRefreshTask;
    },
    refetchInterval: (query) => {
      const status = (query.state.data as FileSummaryRefreshTask | undefined)?.status;
      return status === "completed" || status === "failed" ? false : 1000;
    },
  });
}

export function useRenameFile() {
  const queryClient = useQueryClient();

  return useMutation<ApiEnvelope<FileResponse>, Error, { fileId: string; name: string }>({
    mutationFn: async ({ fileId, name }: { fileId: string; name: string }) => {
      const res = await fetch(`${API_BASE}/${fileId}/rename`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      return parseApiResponse(res);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["files"] });
    },
  });
}

export function useUpdateFileTags() {
  const queryClient = useQueryClient();

  return useMutation<ApiEnvelope<FileResponse>, Error, { fileId: string; tags: string[] }>({
    mutationFn: async ({ fileId, tags }: { fileId: string; tags: string[] }) => {
      const res = await fetch(`${API_BASE}/${fileId}/tags`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tags }),
      });
      return parseApiResponse(res);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["files"] });
      queryClient.invalidateQueries({ queryKey: ["tags"] });
    },
  });
}

export function useMoveFile() {
  const queryClient = useQueryClient();

  return useMutation<ApiEnvelope<FileResponse>, Error, { fileId: string; targetPath: string }>({
    mutationFn: async ({ fileId, targetPath }: { fileId: string; targetPath: string }) => {
      const res = await fetch(`${API_BASE}/${fileId}/move`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target_path: targetPath }),
      });
      return parseApiResponse(res);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["files"] });
    },
  });
}
