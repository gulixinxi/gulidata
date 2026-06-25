"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowUpDown, Clock3, FileText, Search } from "lucide-react";
import { useSearch, useSearchHistory } from "@/lib/api/search";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FallbackNotice } from "@/components/common/status/FallbackNotice";
import { EmptyState } from "@/components/system/empty-state";
import { PageHero, PageShell } from "@/components/system/page-shell";
import { SectionCard } from "@/components/system/section-card";
import { StatCard } from "@/components/system/stat-card";
import { useSettings } from "@/lib/api/settings";
import { StatusBadge } from "@/components/common/status/StatusBadge";
import { StatusBadgeGroup } from "@/components/common/status/StatusBadgeGroup";
import { organizeLocalDataChangedEvent, readLocalAssets } from "@/lib/organize-history";
import { runLocalShellAction, useDesktopShellAvailability } from "@/lib/runtime/local-shell";
import type { FileAsset } from "@/lib/types/files";
import Link from "next/link";

const exampleQueries = ["上个月的合同", "AI 运营方案", "项目 A 的文档", "所有图片文件"];

interface DisplaySearchResult {
  id: string;
  fileName: string;
  preview: string;
  relevance: number;
  category?: string;
  matchReason: string;
  path?: string;
}

function SearchWorkbench() {
  const searchParams = useSearchParams();
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [showHistory, setShowHistory] = useState(true);
  const [localAssets, setLocalAssets] = useState<FileAsset[]>([]);
  const [actionNotice, setActionNotice] = useState("");
  const lastAutoQueryRef = useRef<string | null>(null);
  const desktopBridgeReady = useDesktopShellAvailability();

  const searchMutation = useSearch();
  const { data: settings } = useSettings();
  const { data: history = [] } = useSearchHistory();
  const results = searchMutation.data;
  const isSearching = searchMutation.isPending;
  const aiEnabled = Boolean(settings?.has_ai_api_key || settings?.ai_providers?.some((provider) => provider.enabled));
  const searchModeLabel = aiEnabled ? "增强资料搜索" : "基础资料搜索";

  useEffect(() => {
    const sync = () => setLocalAssets(readLocalAssets());
    sync();
    window.addEventListener(organizeLocalDataChangedEvent, sync);
    return () => window.removeEventListener(organizeLocalDataChangedEvent, sync);
  }, []);

  const localResults = useMemo<DisplaySearchResult[]>(() => {
    const query = submittedQuery.trim().toLowerCase();
    if (!query) return [];
    return localAssets
      .map((asset) => {
        const searchable = [
          asset.name,
          asset.category,
          asset.summary,
          asset.sourcePath,
          asset.archivePath,
          ...asset.tags,
        ]
          .join(" ")
          .toLowerCase();
        if (!searchable.includes(query)) return null;
        const tagHit = asset.tags.some((tag) => tag.toLowerCase().includes(query));
        const pathHit = `${asset.sourcePath} ${asset.archivePath}`.toLowerCase().includes(query);
        const categoryHit = asset.category.toLowerCase().includes(query);
        return {
          id: asset.id,
          fileName: asset.name,
          preview: asset.summary || `${asset.name} 已归入 ${asset.category}`,
          relevance: tagHit || categoryHit ? 0.88 : 0.72,
          category: asset.category,
          matchReason: categoryHit ? "命中分类" : tagHit ? "命中标签" : pathHit ? "命中路径" : "命中文件名 / 摘要",
          path: asset.archivePath || asset.sourcePath,
        };
      })
      .filter(Boolean) as DisplaySearchResult[];
  }, [localAssets, submittedQuery]);

  const displayResults = useMemo<DisplaySearchResult[]>(() => {
    const apiResults = (results?.results || []).map((result) => ({
      id: result.file_id,
      fileName: result.file_name,
      preview: result.content_preview || "当前结果还没有可展示的摘要。",
      relevance: result.relevance,
      matchReason: searchModeLabel,
    }));
    const apiIds = new Set(apiResults.map((result) => result.id));
    return [...apiResults, ...localResults.filter((result) => !apiIds.has(result.id))];
  }, [localResults, results?.results, searchModeLabel]);

  const submitSearch = useCallback(
    (searchValue: string) => {
      const next = searchValue.trim();
      if (!next) {
        return;
      }
      setSubmittedQuery(next);
      setShowHistory(false);
      searchMutation.mutate({ query: next });
    },
    [searchMutation],
  );

  useEffect(() => {
    const prefetchedQuery = searchParams.get("q")?.trim() || "";
    if (!prefetchedQuery || lastAutoQueryRef.current === prefetchedQuery) {
      return;
    }
    lastAutoQueryRef.current = prefetchedQuery;
    submitSearch(prefetchedQuery);
  }, [searchParams, submitSearch]);

  return (
    <PageShell>
      <div className="grid gap-5 grid-cols-1 xl:grid-cols-[minmax(0,1fr)_330px]">
        <div className="flex min-w-0 flex-col gap-5">
          <PageHero
            eyebrow={
              <>
                <Search className="h-4 w-4" />
                全局搜索
              </>
            }
            title="把资料范围先说清，再开始搜索"
            description="当前搜索范围包括文件名、分类、标签、摘要、原始路径和归档路径。没有模型也可以先用基础资料搜索。"
          />
          <StatusBadgeGroup>
            <StatusBadge variant="mode">当前模式：{searchModeLabel}</StatusBadge>
            <StatusBadge variant="muted">搜索范围：文件名 / 分类 / 标签 / 摘要 / 原始路径 / 归档路径</StatusBadge>
            <StatusBadge variant="safe">资料范围：确认后归档的资料可继续搜索</StatusBadge>
          </StatusBadgeGroup>
          {!aiEnabled ? <FallbackNotice scene="search" compact className="max-w-3xl" /> : null}

          {showHistory && history.length > 0 ? (
          <SectionCard title="最近搜索" description="顶部搜索会把问题带到这里，下面也可以快速复用历史问题。">
            {showHistory && history.length > 0 ? (
              <div>
                <div className="mb-2 flex items-center gap-2 text-sm text-slate-500">
                  <Clock3 className="h-4 w-4" />
                  最近搜索
                </div>
                <div className="flex flex-wrap gap-2">
                  {history.slice(0, 6).map((item, index) => (
                    <button
                      key={`${item}-${index}`}
                      onClick={() => submitSearch(item)}
                      className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm text-slate-600 transition hover:border-indigo-300 hover:text-indigo-600"
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </SectionCard>
          ) : null}

          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <StatCard
              label="搜索状态"
              value={isSearching ? "分析中" : submittedQuery ? "已完成" : "等待提问"}
              hint={submittedQuery || "输入主题、时间或用途后开始搜索"}
            />
            <StatCard label="候选结果" value={displayResults.length || results?.total || 0} hint={submittedQuery ? "当前搜索命中数" : "提交搜索后显示"} />
            <StatCard label="检索方式" value={searchModeLabel} hint={aiEnabled ? "语义 + 关键词，优先使用已配置模型" : "向量不可用时自动回退关键词"} />
          </section>

          <SectionCard
            title="搜索结果"
            description={
              submittedQuery
                ? isSearching
                  ? "系统正在理解你的问题..."
                  : `找到 ${displayResults.length || results?.total || 0} 个相关结果`
                : "结果会显示命中的文件名、分类、标签、摘要和路径，并说明为什么命中。"
            }
            action={
              submittedQuery ? (
                <Button variant="outline" className="gap-2 rounded-xl border-slate-200 bg-white">
                  <ArrowUpDown className="h-4 w-4" />
                  排序
                </Button>
              ) : null
            }
          >
            {actionNotice ? (
              <div className="mb-3 rounded-2xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-800">
                {actionNotice}
              </div>
            ) : null}
            {isSearching ? (
              <div className="space-y-3">
                {[1, 2, 3].map((item) => (
                  <div key={item} className="animate-pulse rounded-2xl border border-slate-200 bg-white px-5 py-5">
                    <div className="h-4 w-1/2 rounded bg-slate-200" />
                    <div className="mt-3 h-3 w-5/6 rounded bg-slate-100" />
                    <div className="mt-2 h-3 w-2/3 rounded bg-slate-100" />
                  </div>
                ))}
              </div>
            ) : displayResults.length ? (
              <div className="space-y-4">
                {displayResults.map((result) => (
                  <div
                    key={result.id}
                    className="rounded-2xl border border-slate-200 bg-white px-5 py-5 shadow-sm transition hover:border-slate-300"
                  >
                    <div className="flex items-start gap-3">
                      <div className="rounded-2xl bg-slate-100 p-3 text-slate-600">
                        <FileText className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="truncate text-base font-semibold text-slate-950">{result.fileName}</h3>
                          <Badge className="rounded-full bg-indigo-50 text-indigo-700 hover:bg-indigo-50">
                            {Math.round(result.relevance * 100)}% 匹配
                          </Badge>
                          <Badge className="rounded-full bg-slate-100 text-slate-600 hover:bg-slate-100">
                            {result.matchReason}
                          </Badge>
                          {result.category ? (
                            <Badge className="rounded-full bg-emerald-50 text-emerald-700 hover:bg-emerald-50">
                              {result.category}
                            </Badge>
                          ) : null}
                        </div>
                        <p className="mt-2 line-clamp-3 text-sm text-slate-600">
                          {result.preview}
                        </p>
                        {result.path ? (
                          <p className="mt-2 break-words text-xs text-slate-400">{result.path}</p>
                        ) : null}
                        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                          <Button
                            variant="outline"
                            className="rounded-xl border-slate-200 bg-white sm:w-auto"
                            disabled={!desktopBridgeReady || !result.path}
                            onClick={async () => {
                              if (!result.path) return;
                              const response = await runLocalShellAction("openFile", result.path);
                              setActionNotice(response.ok ? `已尝试打开：${result.fileName}` : response.message || "当前环境无法打开本地文件。");
                            }}
                          >
                            打开文件
                          </Button>
                          <Link href={`/assets/${result.id}`}>
                            <Button variant="outline" className="rounded-xl border-slate-200 bg-white sm:w-auto">
                              查看详情
                            </Button>
                          </Link>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : submittedQuery ? (
              <EmptyState
                title="没有找到相关资料"
                description={localAssets.length ? "没有找到匹配资料。可以换个关键词，或先整理更多文件。" : "资料库还没有内容，请先完成一次整理。"}
              />
            ) : (
              <EmptyState
                title="从一个自然语言问题开始"
                description="你可以从下面这些问题起步，系统会把相关资料聚到这里。"
                action={
                  <div className="flex flex-wrap justify-center gap-2">
                    {exampleQueries.map((example) => (
                      <button
                        key={example}
                        onClick={() => submitSearch(example)}
                        className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm text-slate-600 transition hover:border-indigo-300 hover:text-indigo-600"
                      >
                        {example}
                      </button>
                    ))}
                  </div>
                }
              />
            )}
          </SectionCard>
        </div>

        <aside className="grid gap-5 sticky top-4 h-fit">
          <SectionCard title="搜索提示" description="把需求说清楚，比记住路径更重要。">
            <div className="space-y-3 text-sm text-slate-600">
              <div className="rounded-2xl bg-slate-50 px-4 py-3">
                <p className="font-medium text-slate-900">按主题找</p>
                <p className="mt-1 text-xs text-slate-500">例如：产品设计、投放复盘、客户合同。</p>
              </div>
              <div className="rounded-2xl bg-slate-50 px-4 py-3">
                <p className="font-medium text-slate-900">按时间找</p>
                <p className="mt-1 text-xs text-slate-500">例如：上个月、本周、昨天整理过的资料。</p>
              </div>
              <div className="rounded-2xl bg-slate-50 px-4 py-3">
                <p className="font-medium text-slate-900">按用途找</p>
                <p className="mt-1 text-xs text-slate-500">例如：能给自媒体做素材的图片、要签署的合同。</p>
              </div>
            </div>
          </SectionCard>
        </aside>
      </div>
    </PageShell>
  );
}

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div className="pb-6">
          <div className="rounded-panel border border-slate-200/80 bg-white/90 px-8 py-10 text-sm text-slate-500 shadow-soft">
            正在加载搜索工作台...
          </div>
        </div>
      }
    >
      <SearchWorkbench />
    </Suspense>
  );
}
