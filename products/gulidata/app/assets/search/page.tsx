"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/system/empty-state";
import { PageHero, PageShell } from "@/components/system/page-shell";
import { SectionCard } from "@/components/system/section-card";
import { useAssetSearch } from "@/lib/api/assets";

function AssetSearchWorkbench() {
  const searchParams = useSearchParams();
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const lastAutoQueryRef = useRef<string | null>(null);
  const { data, isFetching, refetch } = useAssetSearch(submittedQuery);

  const runSearch = useCallback(
    (value: string) => {
      const next = value.trim();
      if (!next) {
        return;
      }
      setQuery(next);
      setSubmittedQuery(next);
      void refetch();
    },
    [refetch],
  );

  useEffect(() => {
    const prefetchedQuery = searchParams.get("q")?.trim() || "";
    if (!prefetchedQuery || lastAutoQueryRef.current === prefetchedQuery) {
      return;
    }
    lastAutoQueryRef.current = prefetchedQuery;
    runSearch(prefetchedQuery);
  }, [runSearch, searchParams]);

  return (
    <PageShell>
      <div className="flex min-w-0 flex-col gap-5">
        <PageHero
          eyebrow={
            <>
              <Search className="h-4 w-4" />
              语义搜索
            </>
          }
          title="统一搜索资产、知识和派生内容"
          description="这里优先面向资产和知识对象做语义搜索，适合找 OCR 文本、摘要、标签和对象元数据。"
        />

        <SectionCard title="搜索输入" description="支持标题、OCR 文本、标签和知识内容的统一检索。">
          <div className="flex gap-3">
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索资产标题、OCR 文本、元数据、知识内容..."
              className="h-12 flex-1 rounded-2xl border border-slate-200 bg-white px-4 text-sm text-slate-900 outline-none transition focus:border-indigo-400"
            />
            <Button
              onClick={() => runSearch(query)}
              className="gap-2 rounded-xl bg-slate-900 text-white hover:bg-slate-800"
            >
              <Sparkles className="h-4 w-4" />
              开始搜索
            </Button>
          </div>
        </SectionCard>

        <SectionCard
          title="搜索结果"
          description={submittedQuery ? `当前查询：${submittedQuery}` : "输入问题后，这里会返回最相关的资产和知识对象。"}
          action={
            <Badge className="rounded-full bg-slate-100 text-slate-700 hover:bg-slate-100">
              {data?.total || 0} 条
            </Badge>
          }
        >
          {isFetching ? (
            <EmptyState title="正在搜索资产中心" description="系统正在整理与你当前问题最相关的对象。" />
          ) : data?.results?.length ? (
            <div className="space-y-4">
              {data.results.map((result) => (
                <div key={`${result.kind}-${result.id}`} className="rounded-2xl border border-slate-200 bg-white px-5 py-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-base font-semibold text-slate-950">{result.title}</p>
                        <Badge className="rounded-full bg-indigo-50 text-indigo-700 hover:bg-indigo-50">{result.kind}</Badge>
                        <Badge className="rounded-full bg-slate-100 text-slate-700 hover:bg-slate-100">
                          命中：文件名 / 标签 / OCR / 摘要 / 路径
                        </Badge>
                      </div>
                      <p className="mt-2 line-clamp-3 text-sm text-slate-600">{result.snippet || "当前对象还没有可展示的摘要。"}</p>
                    </div>
                    {result.asset_id || result.kind === "asset" ? (
                      <Link href={`/assets/${result.asset_id || result.id}`} className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-medium text-slate-700">
                        查看资产
                      </Link>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState title="还没有匹配结果" description="试试更具体的主题词，或者先让 OCR 和归档库沉淀更多可检索内容。结果会回到资料库对象详情。" />
          )}
        </SectionCard>
      </div>
    </PageShell>
  );
}

export default function AssetSearchPage() {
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
      <AssetSearchWorkbench />
    </Suspense>
  );
}
