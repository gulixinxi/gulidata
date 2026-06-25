"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Boxes,
  BrainCircuit,
  Clock,
  FileIcon,
  GitBranch,
  ScanText,
  Search,
  Sparkles,
  Tag,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FallbackNotice } from "@/components/common/status/FallbackNotice";
import { EmptyState } from "@/components/system/empty-state";
import { PageHero, PageShell } from "@/components/system/page-shell";
import { StatCard } from "@/components/system/stat-card";
import { RiskBadge } from "@/components/common/status/RiskBadge";
import { StatusBadge } from "@/components/common/status/StatusBadge";
import { StatusBadgeGroup } from "@/components/common/status/StatusBadgeGroup";
import { groupRelationsByType } from "@/lib/assets/graph";
import { assetSubtitle } from "@/lib/assets/parser";
import { useAssetRelations, useAssets } from "@/lib/api/assets";
import { useKnowledgeItems } from "@/lib/api/contracts";
import { useSettings } from "@/lib/api/settings";
import { organizeLocalDataChangedEvent, readLocalAssets } from "@/lib/organize-history";
import type { FileAsset } from "@/lib/types/files";
import type { SourceAssetEntity } from "@/lib/assets/types";

const assetTypeLabels: Record<string, string> = {
  image: "图片",
  video: "视频",
  audio: "音频",
  document: "文档",
  webpage: "网页",
  note: "笔记",
};

function assetTypeLabel(type: string) {
  return assetTypeLabels[type] || type || "未识别";
}

function formatSize(size?: number | null) {
  if (!size) return "--";
  const units = ["B", "KB", "MB", "GB"];
  let value = size;
  let index = 0;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index += 1;
  }
  return `${value.toFixed(value >= 100 || index === 0 ? 0 : 1)} ${units[index]}`;
}

function extensionFromName(name: string) {
  const match = /\.([^.]+)$/.exec(name);
  return match?.[1]?.toLowerCase() || null;
}

function getAssetSourceState(asset: SourceAssetEntity) {
  if (!asset.metadata?.localFallback) {
    return { label: "真实归档", variant: "success" as const };
  }
  if (asset.metadata.rollbackId) {
    return { label: "本地记录", variant: "mode" as const };
  }
  return { label: "演示资料 / fallback", variant: "warning" as const };
}

function getAssetRiskState(asset: SourceAssetEntity) {
  if (!asset.metadata?.localFallback) {
    return { label: "风险状态：正常", level: "low" as const };
  }
  return { label: "风险状态：建议人工确认", level: "medium" as const };
}

function localAssetToSourceAsset(asset: FileAsset): SourceAssetEntity {
  return {
    id: asset.id,
    workspaceId: "local-organize",
    type: "document",
    title: asset.name,
    description: asset.summary,
    extension: extensionFromName(asset.name),
    origin: "manual",
    storagePath: asset.archivePath || asset.sourcePath,
    metadata: {
      category: asset.category,
      tags: asset.tags,
      sourcePath: asset.sourcePath,
      archivePath: asset.archivePath,
      localFallback: true,
      rollbackId: asset.rollbackId,
    },
    createdAt: asset.createdAt,
    updatedAt: asset.updatedAt,
  };
}

export default function AssetsDashboardPage() {
  const { data: assets = [] } = useAssets();
  const { data: relations = [] } = useAssetRelations();
  const { data: knowledgeItems = [] } = useKnowledgeItems();
  const { data: settings } = useSettings();
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);
  const [localAssets, setLocalAssets] = useState<FileAsset[]>([]);

  useEffect(() => {
    const sync = () => setLocalAssets(readLocalAssets());
    sync();
    window.addEventListener(organizeLocalDataChangedEvent, sync);
    return () => window.removeEventListener(organizeLocalDataChangedEvent, sync);
  }, []);

  const allAssets = useMemo(() => {
    const mappedLocalAssets = localAssets.map(localAssetToSourceAsset);
    const backendIds = new Set(assets.map((asset) => asset.id));
    return [...mappedLocalAssets.filter((asset) => !backendIds.has(asset.id)), ...assets];
  }, [assets, localAssets]);

  const selectedAsset: SourceAssetEntity | null =
    allAssets.find((asset) => asset.id === selectedAssetId) || allAssets[0] || null;
  const selectedKnowledge = useMemo(
    () =>
      knowledgeItems.filter(
        (item) =>
          item.asset_id === selectedAsset?.id || item.source_asset_id === selectedAsset?.id,
      ),
    [knowledgeItems, selectedAsset?.id],
  );
  const selectedRelations = useMemo(
    () =>
      relations.filter(
        (relation) =>
          relation.sourceAssetId === selectedAsset?.id || relation.targetAssetId === selectedAsset?.id,
      ),
    [relations, selectedAsset?.id],
  );
  const groupedRelations = useMemo(() => groupRelationsByType(relations), [relations]);
  const searchableCount = knowledgeItems.filter(
    (item) => item.type === "ocr_text" || item.type === "summary" || item.type === "embedding",
  ).length;
  const ocrStatus = selectedKnowledge.some((item) => item.type === "ocr_text")
    ? "已识别"
    : "待识别";
  const summary = selectedKnowledge.find((item) => item.type === "summary")?.summary;
  const tags = Array.from(
    new Set(selectedKnowledge.flatMap((item) => item.tags || [])),
  ).slice(0, 6);
  const sourceStats = useMemo(() => {
    const localRecordCount = allAssets.filter((asset) => asset.metadata?.localFallback).length;
    const demoCount = allAssets.filter((asset) => asset.metadata?.localFallback && !asset.metadata?.rollbackId).length;
    const realCount = Math.max(allAssets.length - localRecordCount, 0);
    return { realCount, localRecordCount, demoCount };
  }, [allAssets]);
  const selectedSourceState = selectedAsset ? getAssetSourceState(selectedAsset) : null;
  const selectedRiskState = selectedAsset ? getAssetRiskState(selectedAsset) : null;

  return (
    <PageShell>
      <div className="flex min-w-0 flex-col gap-5 pb-6">
        <PageHero
          eyebrow={
            <>
              <Boxes className="h-4 w-4" />
              资料库
            </>
          }
          title="把资料分清来源，再继续使用"
          description="资料库会把真实归档、本地记录和演示资料分开显示，避免把 fallback 内容误认为正式结果。"
          actions={
            <>
              <Link href="/search">
                <Button className="rounded-xl bg-slate-900 text-white hover:bg-slate-800">
                  <Search className="mr-2 h-4 w-4" />
                  开始 AI 搜索
                </Button>
              </Link>
              <Link href="/organize?tab=workbench">
                <Button variant="outline" className="rounded-xl border-slate-200 bg-white">
                  <ScanText className="mr-2 h-4 w-4" />
                  去整理工作台
                </Button>
              </Link>
            </>
          }
        />
        <StatusBadgeGroup>
          <StatusBadge variant="safe">安全模式：默认不删除原文件</StatusBadge>
          <StatusBadge variant="muted">资料库路径：{settings?.home_page || "/assets"}</StatusBadge>
          <StatusBadge variant="mode">来源状态：真实归档 / 本地记录 / 演示资料</StatusBadge>
          <StatusBadge variant="warning">风险提示：建议人工确认</StatusBadge>
        </StatusBadgeGroup>
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span>关系类型：{Object.keys(groupedRelations).length} 种</span>
          <span>·</span>
          <span>资料库中的内容可以用于搜索和规则推荐。</span>
        </div>
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="真实归档" value={sourceStats.realCount} hint="已确认并进入资料库的内容" />
          <StatCard label="本地记录" value={sourceStats.localRecordCount} hint="本机整理记录与回滚可追踪内容" />
          <StatCard label="演示资料" value={sourceStats.demoCount} hint="fallback 或演示建议内容" />
          <StatCard label="可搜索内容" value={searchableCount} hint="摘要、OCR 或向量索引对象" />
        </section>

        <section className="grid min-h-[620px] grid-cols-1 gap-5 xl:grid-cols-[minmax(420px,0.9fr)_minmax(0,1.1fr)]">
          <div className="rounded-panel border border-slate-200/80 bg-white/90 px-5 py-5 shadow-soft">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-950">资料对象列表</h2>
                <p className="mt-1 text-sm text-slate-500">点击任意资料对象，在右侧查看完整详情。</p>
              </div>
              <Badge className="rounded-full bg-slate-100 text-slate-600 hover:bg-slate-100">
                {allAssets.length} 个对象
              </Badge>
            </div>
            {allAssets.length ? (
              <div className="space-y-3">
                {allAssets.map((asset) => {
                  const active = selectedAsset?.id === asset.id;
                  const sourcePath = String(asset.metadata?.sourcePath || asset.storagePath || "--");
                  const archivePath = String(asset.metadata?.archivePath || asset.storagePath || "--");
                  const tags = Array.isArray(asset.metadata?.tags) ? (asset.metadata.tags as string[]) : [];
                  const assetSourceState = getAssetSourceState(asset);
                  const assetRiskState = getAssetRiskState(asset);
                  return (
                    <button
                      key={asset.id}
                      type="button"
                      onClick={() => setSelectedAssetId(asset.id)}
                      className={`flex w-full items-start gap-3 rounded-2xl border px-4 py-4 text-left transition ${
                        active ? "border-indigo-300 bg-indigo-50 ring-2 ring-indigo-100" : "border-slate-200 bg-slate-50 hover:bg-white"
                      }`}
                    >
                      <div className="rounded-xl bg-white p-2 text-indigo-500 shadow-sm">
                        <FileIcon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-3">
                          <p className="truncate text-sm font-semibold text-slate-950">{asset.title}</p>
                          <div className="flex flex-wrap justify-end gap-2">
                            <StatusBadge variant={assetSourceState.variant} className="shrink-0">
                              {assetSourceState.label}
                            </StatusBadge>
                            <RiskBadge level={assetRiskState.level} className="shrink-0">
                              {assetRiskState.label}
                            </RiskBadge>
                          </div>
                        </div>
                        <p className="mt-1 truncate text-xs text-slate-500">{assetSubtitle(asset)}</p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {(asset.metadata?.category ? [String(asset.metadata.category)] : []).concat(tags.slice(0, 3)).map((tag) => (
                            <Badge key={tag} className="rounded-full bg-white text-slate-600 hover:bg-white">
                              {tag}
                            </Badge>
                          ))}
                        </div>
                        <div className="mt-2 space-y-1 text-xs text-slate-500">
                          <p className="truncate">来源目录：{sourcePath}</p>
                          <p className="truncate">归档路径：{archivePath}</p>
                          <p className="truncate">更新时间：{asset.updatedAt}</p>
                        </div>
                        <p className="mt-2 line-clamp-2 text-xs leading-5 text-slate-500">
                          {asset.description || "暂无资产描述，完成解析或摘要后会补足。"}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                title="暂无资料对象"
                description="资料库还没有内容。你可以先整理一个文件夹，系统会把确认后的资料记录到这里。"
                action={
                  <div className="flex flex-wrap justify-center gap-2">
                    <Link href="/organize?tab=workbench">
                      <Button className="rounded-xl bg-slate-900 text-white hover:bg-slate-800">去整理工作台</Button>
                    </Link>
                    <Link href="/organize?tab=temp">
                      <Button variant="outline" className="rounded-xl border-slate-200 bg-white">
                        临时整理一次
                      </Button>
                    </Link>
                  </div>
                }
              />
            )}
          </div>

          <div className="rounded-panel border border-slate-200/80 bg-white/90 px-5 py-5 shadow-soft">
            {!selectedAsset ? (
              <EmptyState
                title="请选择一个资料对象查看详情"
                description="左侧选择对象后，这里会展示来源状态、风险提示、预览、标签、分类、AI 摘要、OCR 状态和推荐操作。"
                action={
                  <Link href="/organize?tab=workbench">
                    <Button className="rounded-xl bg-slate-900 text-white hover:bg-slate-800">去整理工作台</Button>
                  </Link>
                }
              />
            ) : (
              <div className="space-y-5">
                <div className="flex items-start gap-4">
                  <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                    {selectedAsset.thumbnailUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={selectedAsset.thumbnailUrl} alt="" className="h-full w-full rounded-2xl object-cover" />
                    ) : (
                      <FileIcon className="h-8 w-8" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-indigo-600">选中文件详情</p>
                    <h2 className="mt-1 truncate text-xl font-semibold text-slate-950">{selectedAsset.title}</h2>
                    <p className="mt-1 text-sm text-slate-500">{assetSubtitle(selectedAsset)}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {selectedSourceState ? (
                        <StatusBadge variant={selectedSourceState.variant}>{selectedSourceState.label}</StatusBadge>
                      ) : null}
                      {selectedRiskState ? (
                        <RiskBadge level={selectedRiskState.level}>{selectedRiskState.label}</RiskBadge>
                      ) : null}
                      <StatusBadge variant="muted">最近整理时间：{selectedAsset.updatedAt || "未知"}</StatusBadge>
                    </div>
                  </div>
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  <InfoCard title="基本信息" rows={[
                    ["类型", assetTypeLabel(selectedAsset.type)],
                    ["大小", formatSize(selectedAsset.size)],
                    ["来源", selectedAsset.origin || "未知"],
                    ["扩展名", selectedAsset.extension || "--"],
                  ]} />
                  <InfoCard title="分类与 OCR" rows={[
                    ["分类", String(selectedAsset.metadata?.category || assetTypeLabel(selectedAsset.type))],
                    ["OCR 状态", ocrStatus],
                    ["知识对象", `${selectedKnowledge.length} 个`],
                    ["关联文件", `${selectedRelations.length} 个`],
                  ]} />
                </div>

                {selectedAsset.metadata?.localFallback ? (
                  <InfoCard title="整理记录路径" rows={[
                    ["原始路径", String(selectedAsset.metadata.sourcePath || "--")],
                    ["归档路径", String(selectedAsset.metadata.archivePath || selectedAsset.storagePath || "--")],
                    ["回滚记录", String(selectedAsset.metadata.rollbackId || "已开启")],
                    ["数据来源", selectedAsset.metadata.rollbackId ? "本地整理记录" : "演示资料 / fallback"],
                  ]} />
                ) : null}
                {selectedAsset.metadata?.localFallback ? (
                  <FallbackNotice scene="assets" compact />
                ) : null}

                <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
                  <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-950">
                    <Tag className="h-4 w-4 text-indigo-500" />
                    标签
                  </div>
                  {tags.length ? (
                    <div className="flex flex-wrap gap-2">
                      {tags.map((tag) => (
                        <Badge key={tag} className="rounded-full bg-white text-slate-700 hover:bg-white">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500">暂无标签。完成整理确认或 AI 分析后会自动补充。</p>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4">
                  <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-950">
                    <BrainCircuit className="h-4 w-4 text-violet-500" />
                    AI 摘要
                  </div>
                  <p className="text-sm leading-6 text-slate-600">
                    {summary || selectedAsset.description || "暂无 AI 摘要。可以在资料详情页或 OCR 页面发起摘要/OCR 后回流到这里。"}
                  </p>
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
                    <p className="flex items-center gap-2 text-sm font-semibold text-slate-950">
                      <GitBranch className="h-4 w-4 text-emerald-500" />
                      关联文件
                    </p>
                    <div className="mt-3 space-y-2 text-xs text-slate-500">
                      {selectedRelations.slice(0, 4).map((relation) => (
                        <div key={relation.id} className="rounded-xl bg-white px-3 py-2">
                          {relation.type}
                        </div>
                      ))}
                      {!selectedRelations.length ? "暂无关联文件。" : null}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
                    <p className="flex items-center gap-2 text-sm font-semibold text-slate-950">
                      <Clock className="h-4 w-4 text-amber-500" />
                      最近操作记录
                    </p>
                    <div className="mt-3 space-y-2 text-xs text-slate-500">
                      <div className="rounded-xl bg-white px-3 py-2">创建：{selectedAsset.createdAt || "未知"}</div>
                      <div className="rounded-xl bg-white px-3 py-2">更新：{selectedAsset.updatedAt || "暂无"}</div>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-indigo-100 bg-indigo-50 px-4 py-4">
                  <p className="flex items-center gap-2 text-sm font-semibold text-indigo-900">
                    <Sparkles className="h-4 w-4" />
                    推荐操作
                  </p>
                  <p className="mt-1 text-xs leading-5 text-indigo-700">
                    默认不删除原文件，整理动作有记录，若有回滚记录可以继续查看历史。
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Link href={`/assets/${selectedAsset.id}`}>
                      <Button className="rounded-xl bg-slate-900 text-white hover:bg-slate-800">
                        查看完整详情
                      </Button>
                    </Link>
                    <Link href="/assets/ocr">
                      <Button variant="outline" className="rounded-xl border-indigo-200 bg-white">
                        OCR 识别
                      </Button>
                    </Link>
                    <Link href="/search">
                      <Button variant="outline" className="rounded-xl border-indigo-200 bg-white">
                        AI 搜索
                        <ArrowRight className="ml-2 h-4 w-4" />
                      </Button>
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </PageShell>
  );
}

function InfoCard({ title, rows }: { title: string; rows: Array<[string, string]> }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
      <p className="text-sm font-semibold text-slate-950">{title}</p>
      <div className="mt-3 space-y-2">
        {rows.map(([label, value]) => (
          <div key={label} className="flex min-w-0 items-center justify-between gap-3 text-sm">
            <span className="text-slate-500">{label}</span>
            <span className="max-w-[220px] truncate text-right font-medium text-slate-900">{value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
