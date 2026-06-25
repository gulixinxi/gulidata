/**
 * 临时整理核心逻辑
 * 包含扫描、识别、保护规则匹配、建议生成、预览生成
 */

export type OrganizeObjectType =
  | "normal_file"
  | "software_package"
  | "project_folder"
  | "customer_package"
  | "archive_file";

export type ObjectType = OrganizeObjectType;

export type ActionMode =
  | "keep_in_place"
  | "move_to_archive"
  | "copy_to_archive"
  | "analyze_only"
  | "move_as_unit";

export type OrganizeMode = "manual" | "scheduled";
export type OrganizeStatus = "pending" | "scanning" | "suggesting" | "preview" | "executing" | "completed" | "failed" | "rolled_back";
export type ConflictStatus = "none" | "rename" | "skip" | "overwrite";
export type ExecutionResult = "success" | "failed" | "skipped" | "renamed";

export interface OrganizeTask {
  id: string;
  name: string;
  mode: OrganizeMode;
  sourcePath: string;
  targetBasePath: string;
  frequency?: string;
  actionMode: ActionMode;
  needConfirm: boolean;
  enabled: boolean;
  protectionRules: ProtectionRule[];
  createdAt: string;
  updatedAt: string;
}

export interface ProtectionRule {
  id: string;
  name: string;
  type: "pattern" | "keyword" | "manual";
  patterns?: string[];
  keywords?: string[];
  folderPath?: string;
  priority: number;
  enabled: boolean;
}

export interface DetectedItem {
  id: string;
  name: string;
  path: string;
  type: OrganizeObjectType;
  confidence: number;
  reason: string;
  protected: boolean;
  protectedReason?: string;
  scanDepth: number;
  childrenCount: number;
  childrenSummary?: string;
  size: number;
  extension?: string;
  modifiedAt?: string;
}

export interface OrganizeSuggestion {
  sourcePath: string;
  targetBasePath: string;
  actionMode: ActionMode;
  suggestedStructure: string;
  summary: string;
  risks: string[];
  itemCount: number;
  protectedCount: number;
  looseFileCount: number;
  softwarePackageCount: number;
  projectFolderCount: number;
  customerPackageCount: number;
  archiveFileCount: number;
}

export interface OrganizePreviewItem {
  id: string;
  name: string;
  sourcePath: string;
  targetPath: string;
  objectType: OrganizeObjectType;
  action: ActionMode;
  protected: boolean;
  moveAsUnit: boolean;
  conflictStatus: ConflictStatus;
  size: number;
  newName?: string;
}

export interface OrganizePreview {
  taskId: string;
  sourcePath: string;
  targetBasePath: string;
  actionMode: ActionMode;
  items: OrganizePreviewItem[];
  totalCount: number;
  moveCount: number;
  copyCount: number;
  skipCount: number;
  protectedCount: number;
  conflictCount: number;
  estimatedSize: number;
  risks: string[];
}

export interface OrganizeOperationLog {
  id: string;
  taskId: string;
  time: string;
  sourcePath: string;
  targetPath: string;
  action: ActionMode;
  result: ExecutionResult;
  success: boolean;
  error?: string;
  rollbackAvailable: boolean;
  itemId?: string;
  itemName?: string;
  objectType?: OrganizeObjectType;
}

export interface OrganizeExecutionResult {
  taskId: string;
  startTime: string;
  endTime: string;
  success: boolean;
  totalCount: number;
  moveCount: number;
  copyCount: number;
  skipCount: number;
  protectedCount: number;
  failedCount: number;
  targetDirectory: string;
  logs: OrganizeOperationLog[];
  canRollback: boolean;
  rollbackId?: string;
}

export const OBJECT_TYPE_META: Record<OrganizeObjectType, {
  label: string;
  description: string;
  icon: string;
  color: string;
  defaultAction: ActionMode;
}> = {
  normal_file: { label: "普通文件", description: "PDF、Word、Excel、图片等散文件", icon: "FileIcon", color: "slate", defaultAction: "move_to_archive" },
  software_package: { label: "软件包", description: "包含 exe、dll 等的程序文件夹", icon: "HardDrive", color: "violet", defaultAction: "move_as_unit" },
  project_folder: { label: "工程项目", description: "含项目、建设、方案等的项目文件夹", icon: "FolderTree", color: "indigo", defaultAction: "move_as_unit" },
  customer_package: { label: "客户资料包", description: "含客户、合同、报价的资料文件夹", icon: "Briefcase", color: "amber", defaultAction: "move_as_unit" },
  archive_file: { label: "压缩包", description: "zip、rar、7z 等压缩文件", icon: "Archive", color: "emerald", defaultAction: "copy_to_archive" },
};

export const ACTION_META: Record<ActionMode, { label: string; description: string; icon: string }> = {
  keep_in_place: { label: "当前目录整理", description: "在当前目录下创建分类文件夹", icon: "FolderSync" },
  move_to_archive: { label: "移动到归档目录", description: "将文件移动到指定的归档目录", icon: "FolderOutput" },
  copy_to_archive: { label: "复制到归档目录", description: "保留原文件，复制一份到归档目录", icon: "Copy" },
  analyze_only: { label: "只分析不移动", description: "仅生成标签、摘要、索引", icon: "Search" },
  move_as_unit: { label: "整体移动", description: "将整个文件夹作为一个对象处理", icon: "ArrowRight" },
};

export const PROJECT_FOLDER_KEYWORDS = ["项目", "工程", "建设", "体系", "安全", "方案", "投标", "验收", "交付", "专项"];
export const CUSTOMER_PACKAGE_KEYWORDS = ["客户", "公司", "报价", "合同", "资质", "营业执照", "地图标注", "资料"];
export const SOFTWARE_PACKAGE_INDICATORS = ["exe", "dll", "bin", "lib", "plugins", "plugin", "config", "resources", "uninstall", "readme", "readme.txt", "license", "setup", "install"];

// ==================== 扫描与识别 ====================

/**
 * 模拟扫描文件夹（第一阶段用 mock 数据）
 */
export function mockScanFolder(folderPath: string): DetectedItem[] {
  return [
    {
      id: "item-001",
      name: "2026年安全双体系建设方案.docx",
      path: `${folderPath}/2026年安全双体系建设方案.docx`,
      type: "normal_file",
      confidence: 92,
      reason: "普通文档文件",
      protected: false,
      scanDepth: 0,
      childrenCount: 0,
      size: 1024000,
      extension: "docx",
      modifiedAt: "2026-06-01T10:00:00Z",
    },
    {
      id: "item-002",
      name: "项目报价单.xlsx",
      path: `${folderPath}/项目报价单.xlsx`,
      type: "normal_file",
      confidence: 88,
      reason: "Excel表格文件",
      protected: false,
      scanDepth: 0,
      childrenCount: 0,
      size: 512000,
      extension: "xlsx",
      modifiedAt: "2026-06-02T14:30:00Z",
    },
    {
      id: "item-003",
      name: "客户资料包_深圳某某公司.zip",
      path: `${folderPath}/客户资料包_深圳某某公司.zip`,
      type: "archive_file",
      confidence: 95,
      reason: "zip压缩包",
      protected: true,
      protectedReason: "压缩包默认整体处理",
      scanDepth: 0,
      childrenCount: 0,
      size: 2048000,
      extension: "zip",
      modifiedAt: "2026-05-28T09:15:00Z",
    },
    {
      id: "item-004",
      name: "2025年建设工程项目",
      path: `${folderPath}/2025年建设工程项目`,
      type: "project_folder",
      confidence: 87,
      reason: "文件夹名含'项目'、'建设'关键词，且包含多种文件类型",
      protected: true,
      protectedReason: "工程项目文件夹，整体保留不拆分",
      scanDepth: 1,
      childrenCount: 23,
      childrenSummary: "含PPT、Word、Excel、PDF共23个文件",
      size: 15728640,
      modifiedAt: "2026-05-20T16:45:00Z",
    },
    {
      id: "item-005",
      name: "某某客户公司资质材料",
      path: `${folderPath}/某某客户公司资质材料`,
      type: "customer_package",
      confidence: 82,
      reason: "文件夹名含'客户'、'公司'、'资质'关键词",
      protected: true,
      protectedReason: "客户资料包，整体归档不拆分",
      scanDepth: 1,
      childrenCount: 15,
      childrenSummary: "含合同、营业执照、资质证明等15个文件",
      size: 8388608,
      modifiedAt: "2026-04-15T11:20:00Z",
    },
    {
      id: "item-006",
      name: "VSCode绿色版",
      path: `${folderPath}/VSCode绿色版`,
      type: "software_package",
      confidence: 91,
      reason: "文件夹内含exe、dll等程序文件",
      protected: true,
      protectedReason: "软件包，整体移动不扫描内部",
      scanDepth: 0,
      childrenCount: 156,
      childrenSummary: "绿色版程序，包含主程序和资源文件",
      size: 209715200,
      modifiedAt: "2026-03-10T08:00:00Z",
    },
    {
      id: "item-007",
      name: "会议纪要.pdf",
      path: `${folderPath}/会议纪要.pdf`,
      type: "normal_file",
      confidence: 94,
      reason: "PDF文档文件",
      protected: false,
      scanDepth: 0,
      childrenCount: 0,
      size: 256000,
      extension: "pdf",
      modifiedAt: "2026-06-03T17:00:00Z",
    },
    {
      id: "item-008",
      name: "产品介绍.pptx",
      path: `${folderPath}/产品介绍.pptx`,
      type: "normal_file",
      confidence: 93,
      reason: "PowerPoint演示文件",
      protected: false,
      scanDepth: 0,
      childrenCount: 0,
      size: 3072000,
      extension: "pptx",
      modifiedAt: "2026-05-30T15:30:00Z",
    },
  ];
}

// ==================== 建议生成 ====================

/**
 * 生成整理建议
 */
export function generateSuggestion(
  sourcePath: string,
  targetBasePath: string,
  actionMode: ActionMode,
  items: DetectedItem[]
): OrganizeSuggestion {
  const counts = {
    looseFileCount: items.filter(i => i.type === "normal_file").length,
    softwarePackageCount: items.filter(i => i.type === "software_package").length,
    projectFolderCount: items.filter(i => i.type === "project_folder").length,
    customerPackageCount: items.filter(i => i.type === "customer_package").length,
    archiveFileCount: items.filter(i => i.type === "archive_file").length,
  };

  const protectedCount = items.filter(i => i.protected).length;
  const risks: string[] = [];

  if (actionMode === "move_to_archive") {
    risks.push("将移动文件到目标目录");
    risks.push("操作不可逆，请确认目标目录");
  }

  if (counts.projectFolderCount > 0) {
    risks.push("工程项目文件夹将整体移动，不拆分内部");
  }

  if (counts.softwarePackageCount > 0) {
    risks.push("软件包将整体移动，内部文件不会被扫描");
  }

  const structure = buildSuggestedStructure(targetBasePath, actionMode, counts);

  return {
    sourcePath,
    targetBasePath,
    actionMode,
    suggestedStructure: structure,
    summary: `共检测到 ${items.length} 个对象，其中 ${protectedCount} 个受保护将整体处理，${counts.looseFileCount} 个普通文件将${actionMode === "keep_in_place" ? "在当前目录分类整理" : actionMode === "move_to_archive" ? "移动到归档目录" : actionMode === "copy_to_archive" ? "复制到归档目录" : "按建议处理"}`,
    risks,
    itemCount: items.length,
    protectedCount,
    ...counts,
  };
}

function buildSuggestedStructure(
  targetBasePath: string,
  actionMode: ActionMode,
  counts: Record<string, number>
): string {
  if (actionMode === "keep_in_place") {
    return "{当前目录}/已整理";
  }

  const year = new Date().getFullYear();
  const parts: string[] = [targetBasePath];

  if (counts.looseFileCount > 0) {
    parts.push(`${year}/文档`);
  }

  if (counts.projectFolderCount > 0) {
    parts.push("项目归档");
  }

  if (counts.customerPackageCount > 0) {
    parts.push("客户资料");
  }

  if (counts.softwarePackageCount > 0) {
    parts.push("软件归档/绿色软件");
  }

  return parts.join(" → ");
}

// ==================== 预览生成 ====================

/**
 * 生成整理预览
 */
export function generatePreview(
  taskId: string,
  sourcePath: string,
  targetBasePath: string,
  actionMode: ActionMode,
  items: DetectedItem[]
): OrganizePreview {
  const previewItems: OrganizePreviewItem[] = items.map((item, index) => {
    const targetPath = buildTargetPath(targetBasePath, actionMode, item);
    const conflictStatus = checkConflict(targetPath, item);

    return {
      id: `preview-${index + 1}`,
      name: item.name,
      sourcePath: item.path,
      targetPath,
      objectType: item.type,
      action: item.protected && actionMode !== "copy_to_archive" ? "move_as_unit" : actionMode,
      protected: item.protected,
      moveAsUnit: item.protected,
      conflictStatus,
      size: item.size,
      newName: conflictStatus === "rename" ? generateNewName(item.name) : undefined,
    };
  });

  return {
    taskId,
    sourcePath,
    targetBasePath,
    actionMode,
    items: previewItems,
    totalCount: previewItems.length,
    moveCount: previewItems.filter(i => i.action === "move_to_archive" && !i.protected).length + previewItems.filter(i => i.action === "move_as_unit").length,
    copyCount: previewItems.filter(i => i.action === "copy_to_archive").length,
    skipCount: previewItems.filter(i => i.action === "analyze_only").length,
    protectedCount: previewItems.filter(i => i.protected).length,
    conflictCount: previewItems.filter(i => i.conflictStatus !== "none").length,
    estimatedSize: previewItems.reduce((sum, i) => sum + i.size, 0),
    risks: [],
  };
}

function buildTargetPath(targetBasePath: string, actionMode: ActionMode, item: DetectedItem): string {
  const year = new Date().getFullYear();

  if (item.protected) {
    switch (item.type) {
      case "software_package":
        return `${targetBasePath}/软件归档/绿色软件/${item.name}`;
      case "project_folder":
        return `${targetBasePath}/项目归档/${year}年${item.name}`;
      case "customer_package":
        return `${targetBasePath}/客户资料/${item.name}`;
      case "archive_file":
        return `${targetBasePath}/压缩包归档/${item.name}`;
      default:
        return `${targetBasePath}/${item.name}`;
    }
  }

  const ext = item.extension?.toLowerCase() || "";
  let subDir = "其他文件";

  if (["pdf", "doc", "docx", "txt", "rtf"].includes(ext)) {
    subDir = "文档";
  } else if (["xls", "xlsx", "csv"].includes(ext)) {
    subDir = "表格";
  } else if (["ppt", "pptx", "key", "odp"].includes(ext)) {
    subDir = "演示";
  } else if (["jpg", "jpeg", "png", "gif", "bmp", "webp", "svg"].includes(ext)) {
    subDir = "图片";
  }

  if (actionMode === "keep_in_place") {
    return `${item.path.replace(/[/\\][^/\\]+$/, "")}/已整理/${subDir}/${item.name}`;
  }

  return `${targetBasePath}/${year}/${subDir}/${item.name}`;
}

function checkConflict(targetPath: string, item: DetectedItem): "none" | "rename" | "skip" | "overwrite" {
  const hasConflict = item.name.includes("报价") || item.name.includes("合同");
  return hasConflict ? "rename" : "none";
}

function generateNewName(originalName: string): string {
  const parts = originalName.split(".");
  if (parts.length > 1) {
    const ext = parts.pop();
    return `${parts.join(".")}_整理.${ext}`;
  }
  return `${originalName}_整理`;
}

// ==================== 保护规则 ====================

/**
 * 获取默认保护规则
 */
export function getDefaultProtectionRules(): ProtectionRule[] {
  return [
    { id: "rule-software", name: "软件包保护", type: "keyword", keywords: SOFTWARE_PACKAGE_INDICATORS, priority: 10, enabled: true },
    { id: "rule-project", name: "工程项目保护", type: "keyword", keywords: PROJECT_FOLDER_KEYWORDS, priority: 20, enabled: true },
    { id: "rule-customer", name: "客户资料保护", type: "keyword", keywords: CUSTOMER_PACKAGE_KEYWORDS, priority: 30, enabled: true },
  ];
}

// ==================== UI 状态 ====================

export type OrganizeStep =
  | "select_source"
  | "scanning"
  | "suggesting"
  | "select_target"
  | "preview"
  | "confirm"
  | "executing"
  | "completed";

export interface OrganizeUIState {
  step: OrganizeStep;
  sourcePath: string | null;
  targetPath: string | null;
  actionMode: ActionMode;
  detectedItems: DetectedItem[];
  suggestion: OrganizeSuggestion | null;
  preview: OrganizePreview | null;
}

export const INITIAL_UI_STATE: OrganizeUIState = {
  step: "select_source",
  sourcePath: null,
  targetPath: null,
  actionMode: "move_to_archive",
  detectedItems: [],
  suggestion: null,
  preview: null,
};
