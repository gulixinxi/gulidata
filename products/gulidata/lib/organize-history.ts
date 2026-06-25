"use client";

import type { ExecuteOrganizeResult, FileAsset, OrganizeRecord } from "./types/files";

export const organizeHistoryStorageKey = "gulidata:organize-history:v1";
export const localAssetsStorageKey = "gulidata:assets:v1";
export const organizeLocalDataChangedEvent = "gulidata:organize-local-data-changed";

function safeParseArray<T>(raw: string | null): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function readStorageArray<T>(key: string): T[] {
  if (typeof window === "undefined") return [];
  return safeParseArray<T>(window.localStorage.getItem(key));
}

function writeStorageArray<T>(key: string, value: T[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(key, JSON.stringify(value));
}

function emitOrganizeLocalDataChanged() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(organizeLocalDataChangedEvent));
}

function recordToAsset(record: OrganizeRecord): FileAsset {
  return {
    id: `asset-${record.id}`,
    name: record.fileName,
    category: record.category,
    tags: record.tags,
    sourcePath: record.sourcePath,
    archivePath: record.targetPath,
    summary: record.summary || `${record.fileName} 已按 ${record.category} 归入资料库。`,
    ocrStatus: "pending",
    createdAt: record.createdAt,
    updatedAt: record.createdAt,
    riskFlags: record.riskFlags,
    rollbackId: record.rollbackId,
  };
}

function buildAssetsFromHistory(records: OrganizeRecord[]): FileAsset[] {
  return records
    .filter((record) => record.status === "success" && record.action !== "skip" && record.action !== "keep")
    .map(recordToAsset)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function readOrganizeHistory(limit = 50): OrganizeRecord[] {
  return readStorageArray<OrganizeRecord>(organizeHistoryStorageKey)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
}

export function readLocalAssets(): FileAsset[] {
  const storedAssets = readStorageArray<FileAsset>(localAssetsStorageKey);
  if (storedAssets.length) {
    return storedAssets.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  return buildAssetsFromHistory(readOrganizeHistory(200));
}

export function saveOrganizeExecution(result: ExecuteOrganizeResult): void {
  const existingRecords = readStorageArray<OrganizeRecord>(organizeHistoryStorageKey);
  const nextRecords = [...result.records, ...existingRecords].slice(0, 200);
  writeStorageArray(organizeHistoryStorageKey, nextRecords);

  const existingAssets = readStorageArray<FileAsset>(localAssetsStorageKey);
  const nextAssetsByPath = new Map(existingAssets.map((asset) => [asset.archivePath || asset.sourcePath, asset]));
  for (const record of result.records) {
    if (record.status !== "success" || record.action === "skip" || record.action === "keep") continue;
    const asset = recordToAsset(record);
    nextAssetsByPath.set(asset.archivePath || asset.sourcePath, asset);
  }
  writeStorageArray(localAssetsStorageKey, Array.from(nextAssetsByPath.values()).slice(0, 200));
  emitOrganizeLocalDataChanged();
}

export function clearOrganizeLocalData(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(organizeHistoryStorageKey);
  window.localStorage.removeItem(localAssetsStorageKey);
  emitOrganizeLocalDataChanged();
}

export function summarizeRecentOrganize(records = readOrganizeHistory(20)) {
  const success = records.filter((record) => record.status === "success").length;
  const skipped = records.filter((record) => record.status === "skipped").length;
  const failed = records.filter((record) => record.status === "failed").length;
  const riskCount = records.filter((record) => record.riskFlags.length > 0).length;
  const rollbackIds = new Set(records.map((record) => record.rollbackId).filter(Boolean));
  return {
    success,
    skipped,
    failed,
    riskCount,
    rollbackCount: rollbackIds.size,
    latest: records[0] || null,
  };
}
