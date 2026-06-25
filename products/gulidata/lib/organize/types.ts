/**
 * 临时整理模块 - 类型定义
 * 用于临时整理、定期整理、文件夹扫描和保护对象识别
 */

export type OrganizeObjectType =
  | "normal_file"
  | "software_package"
  | "project_folder"
  | "customer_package"
  | "archive_file";

export type ObjectType = OrganizeObjectType;

export type ActionMode =
  | "keep_in_place"   // 当前目录整理
  | "move_to_archive" // 移动到归档目录
  | "copy_to_archive" // 复制到归档目录
  | "analyze_only"    // 只分析不移动
  | "move_as_unit";    // 整体移动（用于受保护对象）

export type OrganizeMode = "manual" | "scheduled";

export type OrganizeStatus =
  | "pending"
  | "scanning"
  | "suggesting"
  | "preview"
  | "executing"
  | "completed"
  | "failed"
  | "rolled_back";

export type ConflictStatus = "none" | "rename" | "skip" | "overwrite";

export type ExecutionResult = "success" | "failed" | "skipped" | "renamed";

// ==================== 数据模型 ====================

/**
 * 整理任务
 */
export interface OrganizeTask {
  id: string;
  name: string;
  mode: OrganizeMode;
  sourcePath: string;
  targetBasePath: string;
  frequency?: string; // cron 表达式，用于定期整理
  actionMode: ActionMode;
  needConfirm: boolean;
  enabled: boolean;
  protectionRules: ProtectionRule[];
  createdAt: string;
  updatedAt: string;
}

/**
 * 保护规则
 */
export interface ProtectionRule {
  id: string;
  name: string;
  type: "pattern" | "keyword" | "manual";
  patterns?: string[];   // 正则或通配符
  keywords?: string[];    // 关键词列表
  folderPath?: string;   // 手动指定的保护目录
  priority: number;
  enabled: boolean;
}

/**
 * 扫描检测到的对象
 */
export interface DetectedItem {
  id: string;
  name: string;
  path: string;
  type: OrganizeObjectType;
  confidence: number; // 0-100
  reason: string;     // 为什么识别为这个类型
  protected: boolean;
  protectedReason?: string;
  scanDepth: number;
  childrenCount: number;   // 子文件/文件夹数量
  childrenSummary?: string; // 子女概览描述
  size: number;
  extension?: string;
  modifiedAt?: string;
}

/**
 * 整理建议
 */
export interface OrganizeSuggestion {
  sourcePath: string;
  targetBasePath: string;
  actionMode: ActionMode;
  suggestedStructure: string; // 建议的归档结构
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

/**
 * 整理预览项
 */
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
  newName?: string; // 如果有冲突需要重命名
}

/**
 * 整理预览
 */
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

/**
 * 整理操作日志
 */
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

/**
 * 执行结果
 */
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

// ==================== UI 状态 ====================

export interface OrganizeUIState {
  status: OrganizeStatus;
  currentTaskId?: string;
  sourcePath?: string;
  targetPath?: string;
  actionMode: ActionMode;
  detectedItems: DetectedItem[];
  suggestion?: OrganizeSuggestion;
  preview?: OrganizePreview;
  executionResult?: OrganizeExecutionResult;
  error?: string;
}

// ==================== 识别规则配置 ====================

export const OBJECT_TYPE_META: Record<ObjectType, {
  label: string;
  description: string;
  icon: string;
  color: string;
  defaultAction: ActionMode;
}> = {
  normal_file: {
    label: "普通文件",
    description: "PDF、Word、Excel、图片等散文件",
    icon: "FileIcon",
    color: "slate",
    defaultAction: "move_to_archive",
  },
  software_package: {
    label: "软件包",
    description: "包含 exe、dll 等的程序文件夹",
    icon: "HardDrive",
    color: "violet",
    defaultAction: "move_as_unit",
  },
  project_folder: {
    label: "工程项目",
    description: "含项目、建设、方案等的项目文件夹",
    icon: "FolderTree",
    color: "indigo",
    defaultAction: "move_as_unit",
  },
  customer_package: {
    label: "客户资料包",
    description: "含客户、合同、报价的资料文件夹",
    icon: "Briefcase",
    color: "amber",
    defaultAction: "move_as_unit",
  },
  archive_file: {
    label: "压缩包",
    description: "zip、rar、7z 等压缩文件",
    icon: "Archive",
    color: "emerald",
    defaultAction: "copy_to_archive",
  },
};

export const ACTION_META: Record<ActionMode, {
  label: string;
  description: string;
  icon: string;
}> = {
  keep_in_place: {
    label: "当前目录整理",
    description: "在当前目录下创建分类文件夹，整理后文件仍在当前位置",
    icon: "FolderSync",
  },
  move_to_archive: {
    label: "移动到归档目录",
    description: "将文件移动到指定的归档目录，可用于清空下载目录等",
    icon: "FolderOutput",
  },
  copy_to_archive: {
    label: "复制到归档目录",
    description: "保留原文件，复制一份到归档目录",
    icon: "Copy",
  },
  analyze_only: {
    label: "只分析不移动",
    description: "仅生成标签、摘要、索引，不移动文件",
    icon: "Search",
  },
  move_as_unit: {
    label: "整体移动",
    description: "将整个文件夹作为一个对象处理，不拆分内部文件",
    icon: "ArrowRight",
  },
};

// ==================== 常量 ====================

export const PROJECT_FOLDER_KEYWORDS = [
  "项目", "工程", "建设", "体系", "安全", "方案", "投标", "验收", "交付", "专项",
];

export const CUSTOMER_PACKAGE_KEYWORDS = [
  "客户", "公司", "报价", "合同", "资质", "营业执照", "地图标注", "资料",
];

export const SOFTWARE_PACKAGE_INDICATORS = [
  "exe", "dll", "bin", "lib", "plugins", "plugin", "config", "resources",
  "uninstall", "readme", "readme.txt", "license", "setup", "install",
];

export const PROTECTED_EXTENSIONS: Record<ObjectType, string[]> = {
  normal_file: [],
  software_package: [],
  project_folder: [],
  customer_package: [],
  archive_file: ["zip", "rar", "7z", "tar", "gz"],
};
