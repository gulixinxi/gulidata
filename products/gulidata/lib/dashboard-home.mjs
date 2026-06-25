function toArray(value) {
  return Array.isArray(value) ? value : [];
}

function toNumber(value) {
  return Number.isFinite(value) ? value : 0;
}

function parseDate(value) {
  if (typeof value !== "string" || !value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatRelativeTime(value, now) {
  const date = parseDate(value);
  if (!date) return "刚刚";

  const diffMs = now.getTime() - date.getTime();
  if (diffMs <= 0) return "刚刚";

  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "刚刚";
  if (minutes < 60) return `${minutes}分钟前`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}小时前`;

  const days = Math.floor(hours / 24);
  if (days < 2) return "昨天";
  return `${days}天前`;
}

function formatClock(value, _timestamp) {
  const date = parseDate(value);
  if (!date) return "--:--";
  return date.toLocaleTimeString("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function toFileCardType(fileType) {
  const normalized = String(fileType || "").toLowerCase();

  if (["pdf"].includes(normalized)) return "pdf";
  if (["image", "png", "jpg", "jpeg", "gif", "webp"].includes(normalized)) {
    return "image";
  }
  if (["video", "mp4", "mov", "avi", "mkv"].includes(normalized)) {
    return "video";
  }
  if (["spreadsheet", "xls", "xlsx", "csv"].includes(normalized)) {
    return "spreadsheet";
  }
  if (
    ["document", "doc", "docx", "txt", "md", "contract", "archive"].includes(
      normalized,
    )
  ) {
    return "document";
  }

  return "other";
}

function pickFileTypeCount(fileTypes, candidates) {
  return fileTypes.reduce((total, item) => {
    const type = String(item?.type || "").toLowerCase();
    return candidates.includes(type) ? total + toNumber(item?.count) : total;
  }, 0);
}

function buildLiveStatus(analytics) {
  const overview = analytics?.overview || {};
  const fileTypes = toArray(analytics?.file_types);
  const pendingFiles = toNumber(overview.pending_files);
  const archivedFiles = toNumber(overview.archived_files);

  let currentTask = {
    id: "idle",
    text: "等待文件接入",
    icon: "scan",
  };

  if (pendingFiles > 0) {
    currentTask = {
      id: "pending",
      text: `正在处理 ${pendingFiles} 个待整理文件`,
      icon: "classify",
    };
  } else if (archivedFiles > 0) {
    currentTask = {
      id: "archive",
      text: `最近已归档 ${archivedFiles} 个文件`,
      icon: "analyze",
    };
  }

  return {
    isScanning: pendingFiles > 0,
    scannedCount: toNumber(overview.total_files),
    fileStats: {
      contracts: pickFileTypeCount(fileTypes, ["contract", "contracts", "pdf"]),
      images: pickFileTypeCount(fileTypes, ["image", "png", "jpg", "jpeg"]),
      videos: pickFileTypeCount(fileTypes, ["video", "mp4", "mov"]),
      documents: pickFileTypeCount(fileTypes, ["document", "doc", "docx"]),
    },
    currentTask,
  };
}

function mapArchiveActivities(archives, now) {
  return toArray(archives?.files).slice(0, 3).map((file) => ({
    id: `archive-${file.id}`,
    time: formatClock(file.archived_at),
    action: "archive",
    title: "AI 自动归档",
    description: `已归档至 ${file.path || "归档目录"}`,
    fileName: file.name || "未命名文件",
    timestamp: parseDate(file.archived_at)?.getTime() || 0,
    relative: formatRelativeTime(file.archived_at, now),
  }));
}

function mapAnalyticsActivities(analytics, now) {
  return toArray(analytics?.recent_activity).flatMap((item) => {
    const timestamp = parseDate(item?.date)?.getTime() || 0;
    const time = formatClock(item?.date);
    const relative = formatRelativeTime(item?.date, now);
    const activities = [];

    if (toNumber(item?.files_scanned) > 0) {
      activities.push({
        id: `scan-${item.date}`,
        time,
        action: "scan",
        title: "扫描完成",
        description: `新增扫描 ${toNumber(item.files_scanned)} 个文件`,
        count: toNumber(item.files_scanned),
        timestamp,
        relative,
      });
    }

    if (toNumber(item?.files_deleted) > 0) {
      activities.push({
        id: `delete-${item.date}`,
        time,
        action: "delete",
        title: "清理建议",
        description: `删除 ${toNumber(item.files_deleted)} 个冗余文件`,
        count: toNumber(item.files_deleted),
        timestamp,
        relative,
      });
    }

    return activities;
  });
}

function buildActivities(analytics, archives, now) {
  return [...mapArchiveActivities(archives, now), ...mapAnalyticsActivities(analytics, now)]
    .sort((left, right) => right.timestamp - left.timestamp)
    .slice(0, 6)
    .map(({ timestamp: _timestamp, relative, ...activity }) => ({
      ...activity,
      time: activity.time === "--:--" ? relative : activity.time,
    }));
}

function buildRecentFiles(files, archives, now) {
  const pendingFiles = toArray(files?.files).map((file) => ({
    id: file.id,
    name: file.name || "未命名文件",
    path: file.path || "/",
    type: toFileCardType(file.file_type),
    size: toNumber(file.size),
    dateModified: formatRelativeTime(
      file.updated_at || file.modified_at || file.created_at,
      now,
    ),
  }));

  const archivedFiles = toArray(archives?.files).map((file) => ({
    id: `archived-${file.id}`,
    name: file.name || "未命名文件",
    path: file.path || "/archive",
    type: toFileCardType(file.file_type || "archive"),
    size: toNumber(file.size),
    dateModified: formatRelativeTime(file.archived_at, now),
  }));

  return [...pendingFiles, ...archivedFiles].slice(0, 6);
}

function buildSuggestions(analytics, files, archives) {
  const overview = analytics?.overview || {};
  const pendingFiles = toNumber(overview.pending_files);
  const archivedFiles = toNumber(overview.archived_files);
  const duplicateCount = toArray(files?.files).filter(
    (file) => file?.status === "duplicate",
  ).length;
  const recentArchive = toArray(archives?.files)[0];

  const suggestions = [];

  if (pendingFiles > 0) {
    suggestions.push({
      id: "pending-files",
      title: `建议优先处理 ${pendingFiles} 个文件待整理`,
      target: "来自 /api/v1/files",
      icon: "📁",
      action: "查看整理队列",
    });
  }

  if (duplicateCount > 0) {
    suggestions.push({
      id: "duplicates",
      title: `发现 ${duplicateCount} 个重复或风险文件`,
      target: "可在整理中心复核",
      icon: "🖼",
      action: "查看详情",
    });
  }

  if (archivedFiles > 0 || recentArchive) {
    suggestions.push({
      id: "archives",
      title: `最近已归档 ${Math.max(archivedFiles, toArray(archives?.files).length)} 个文件`,
      target: recentArchive?.path || "归档目录",
      icon: "📄",
      action: "打开归档",
    });
  }

  return suggestions.slice(0, 3);
}

function buildSummary(analytics) {
  const overview = analytics?.overview || {};
  return {
    totalFiles: toNumber(overview.total_files),
    totalSize: toNumber(overview.total_size),
    pendingFiles: toNumber(overview.pending_files),
    archivedFiles: toNumber(overview.archived_files),
  };
}

function buildWorkbenchCategories(analytics) {
  const fileTypes = toArray(analytics?.file_types);
  const countByTypes = (candidates) =>
    pickFileTypeCount(
      fileTypes,
      candidates.map((item) => String(item).toLowerCase()),
    );

  const totalKnown =
    countByTypes(["document", "doc", "docx", "txt", "md"]) +
    countByTypes(["pdf"]) +
    countByTypes(["spreadsheet", "xls", "xlsx", "csv"]) +
    countByTypes(["image", "png", "jpg", "jpeg", "gif", "webp"]) +
    countByTypes(["video", "mp4", "mov", "avi", "mkv"]);
  const totalFiles = toNumber(analytics?.overview?.total_files);
  const otherCount = Math.max(0, totalFiles - totalKnown);

  return [
    { label: "文档资料", count: countByTypes(["document", "doc", "docx", "txt", "md"]), accent: "text-blue-500 bg-blue-50" },
    { label: "PDF 文档", count: countByTypes(["pdf"]), accent: "text-rose-500 bg-rose-50" },
    { label: "表格数据", count: countByTypes(["spreadsheet", "xls", "xlsx", "csv"]), accent: "text-emerald-500 bg-emerald-50" },
    { label: "图片素材", count: countByTypes(["image", "png", "jpg", "jpeg", "gif", "webp"]), accent: "text-violet-500 bg-violet-50" },
    { label: "视频素材", count: countByTypes(["video", "mp4", "mov", "avi", "mkv"]), accent: "text-amber-500 bg-amber-50" },
    { label: "其他资料", count: otherCount, accent: "text-slate-500 bg-slate-100" },
  ];
}

function buildEmptyModel() {
  return {
    liveStatus: buildLiveStatus(null),
    summary: buildSummary(null),
    activities: [],
    recentFiles: [],
    aiSuggestions: [],
    workbenchCategories: buildWorkbenchCategories(null),
  };
}

export function buildDashboardHomeModel({
  analytics,
  files,
  archives,
  now: nowInput,
} = {}) {
  const now = parseDate(nowInput) || new Date();

  if (!analytics && !files && !archives) {
    return buildEmptyModel();
  }

  return {
    liveStatus: buildLiveStatus(analytics),
    summary: buildSummary(analytics),
    activities: buildActivities(analytics, archives, now),
    recentFiles: buildRecentFiles(files, archives, now),
    aiSuggestions: buildSuggestions(analytics, files, archives),
    workbenchCategories: buildWorkbenchCategories(analytics),
  };
}
