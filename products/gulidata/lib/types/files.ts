export type FileRiskFlag =
  | "project_directory"
  | "software_directory"
  | "executable_file"
  | "privacy"
  | "duplicate_name"
  | "mock_fallback";

export type FileAssetType = "document" | "image" | "spreadsheet" | "archive" | "video" | "other";

export interface ScannedFile {
  id: string;
  name: string;
  path: string;
  directory: string;
  extension: string;
  size: number;
  modifiedAt: string;
  type: FileAssetType;
  riskFlags: FileRiskFlag[];
}

export interface ScanFolderInput {
  path: string;
  maxDepth?: number;
  includeHidden?: boolean;
  fileTypes?: string[];
}

export interface ScanFolderResult {
  files: ScannedFile[];
  stats: {
    total: number;
    documents: number;
    images: number;
    spreadsheets: number;
    archives: number;
    others: number;
  };
  warnings: string[];
  source: "api" | "fallback";
}

export type OrganizeAction = "copy" | "move" | "keep" | "skip" | "rename";

export interface OrganizeSuggestion {
  id: string;
  fileId: string;
  fileName: string;
  sourcePath: string;
  currentDirectory: string;
  suggestedCategory: string;
  suggestedAction: OrganizeAction;
  targetPath: string;
  confidence: number;
  riskFlags: FileRiskFlag[];
  reason: string;
  selected: boolean;
}

export interface OrganizePreviewSummary {
  scanned: number;
  selected: number;
  keepOriginal: number;
  riskCount: number;
  targetLibraryPath: string;
  rollbackEnabled: boolean;
  fallback: boolean;
}

export interface GenerateOrganizePreviewInput {
  files: ScannedFile[];
  aiMode?: "cloud" | "local" | "none";
  classificationScheme?: string;
  archiveMode?: string;
  libraryPath?: string;
}

export interface GenerateOrganizePreviewResult {
  suggestions: OrganizeSuggestion[];
  summary: OrganizePreviewSummary;
  warnings: string[];
  source: "api" | "fallback";
}

export interface ExecuteOrganizeInput {
  suggestions: OrganizeSuggestion[];
  options: {
    dryRun?: boolean;
    requireHumanConfirm: boolean;
    rollbackEnabled: boolean;
    neverDeleteOriginal: boolean;
  };
}

export interface OrganizeRecord {
  id: string;
  fileName: string;
  sourcePath: string;
  targetPath: string;
  action: OrganizeAction;
  category: string;
  status: "success" | "skipped" | "failed";
  rollbackId?: string;
  createdAt: string;
  riskFlags: FileRiskFlag[];
  summary?: string;
  tags: string[];
  fallback?: boolean;
}

export interface ExecuteOrganizeResult {
  jobId: string;
  status: "success" | "partial" | "failed";
  moved: number;
  copied: number;
  skipped: number;
  failed: number;
  rollbackId?: string;
  records: OrganizeRecord[];
  warnings: string[];
  source: "api" | "fallback";
}

export interface RollbackOrganizeInput {
  rollbackId: string;
}

export interface FileAsset {
  id: string;
  name: string;
  category: string;
  tags: string[];
  sourcePath: string;
  archivePath: string;
  summary: string;
  ocrStatus: "pending" | "completed" | "not_required";
  createdAt: string;
  updatedAt: string;
  riskFlags?: FileRiskFlag[];
  rollbackId?: string;
}
