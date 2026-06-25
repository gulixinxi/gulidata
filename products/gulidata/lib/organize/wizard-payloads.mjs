export function normalizeScanItem(item) {
  return {
    id: item.id,
    name: item.name,
    path: item.path,
    type: item.type || "normal_file",
    confidence: Number(item.confidence || 0),
    reason: item.reason || "",
    protected: Boolean(item.protected),
    protectedReason: item.protectedReason || item.protected_reason,
    scanDepth: Number(item.scanDepth ?? item.scan_depth ?? 0),
    childrenCount: Number(item.childrenCount ?? item.children_count ?? 0),
    size: Number(item.size || 0),
    extension: item.extension,
    modifiedAt: item.modifiedAt || item.modified_at,
  };
}

export function normalizePreviewPayload(payload, fallback = {}) {
  const preview = payload || {};
  const items = Array.isArray(preview.items)
    ? preview.items.map((item) => ({
        ...item,
        conflictStatus: item.conflictStatus === "rename_required" ? "rename" : item.conflictStatus || "none",
      }))
    : [];

  return {
    taskId: preview.taskId ?? preview.task_id ?? fallback.taskId,
    sourcePath: preview.sourcePath ?? preview.source_path ?? fallback.sourcePath,
    targetBasePath: preview.targetBasePath ?? preview.target_base_path ?? fallback.targetBasePath,
    actionMode: preview.actionMode ?? preview.action_mode ?? fallback.actionMode,
    items,
    totalCount: Number(preview.totalCount ?? preview.total_count ?? items.length),
    moveCount: Number(
      preview.moveCount ??
        preview.move_count ??
        items.filter((item) => ["move_to_archive", "move_as_unit"].includes(item.action)).length,
    ),
    copyCount: Number(
      preview.copyCount ??
        preview.copy_count ??
        items.filter((item) => item.action === "copy_to_archive").length,
    ),
    skipCount: Number(
      preview.skipCount ??
        preview.skip_count ??
        items.filter((item) => item.action === "analyze_only").length,
    ),
    protectedCount: Number(
      preview.protectedCount ??
        preview.protected_count ??
        items.filter((item) => item.protected).length,
    ),
    conflictCount: Number(
      preview.conflictCount ??
        preview.conflict_count ??
        items.filter((item) => item.conflictStatus !== "none").length,
    ),
    estimatedSize: Number(
      preview.estimatedSize ??
        preview.estimated_size ??
        items.reduce((sum, item) => sum + Number(item.size || 0), 0),
    ),
    risks: Array.isArray(preview.risks) ? preview.risks : [],
  };
}

export function serializePreviewPayload(preview) {
  return {
    task_id: preview.taskId,
    source_path: preview.sourcePath,
    target_base_path: preview.targetBasePath,
    action_mode: preview.actionMode,
    items: preview.items,
    total_count: preview.totalCount,
    move_count: preview.moveCount,
    copy_count: preview.copyCount,
    skip_count: preview.skipCount,
    protected_count: preview.protectedCount,
    conflict_count: preview.conflictCount,
    estimated_size: preview.estimatedSize,
    risks: preview.risks,
  };
}

export function getPathLeaf(path) {
  return String(path || "").split(/[\\/]/).filter(Boolean).pop() || path || "";
}
