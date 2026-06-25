"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Clock3, FileText, RefreshCcw, Search, Sparkles, Tag } from "lucide-react";
import { EmptyState } from "@/components/system/empty-state";
import { PageHero, PageShell } from "@/components/system/page-shell";
import { SectionCard } from "@/components/system/section-card";
import { StatCard } from "@/components/system/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useFileSummary, useFileSummaryRefreshTask, useRefreshFileSummary } from "@/lib/api/files";
import { formatShortPath } from "@/lib/display/path";

function formatTime(value?: string | null) {
  if (!value) return "暂无";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "暂无";
  return date.toLocaleString("zh-CN", { hour12: false });
}

function getContentSourceLabel(source?: string) {
  switch (source) {
    case "docx_xml":
      return "Word 正文解析";
    case "pdf_text_layer":
      return "PDF 文本层解析";
    case "plain_text":
      return "纯文本读取";
    case "plain_text_fallback":
      return "文本回退读取";
    case "metadata":
      return "元数据回退";
    default:
      return "未知来源";
  }
}

export default function FileSummaryPage() {
  const params = useParams();
  const fileId = typeof params?.fileId === "string" ? params.fileId : null;
  const { data, isLoading, isError, error, refetch, isFetching } = useFileSummary(fileId);
  const refreshSummary = useRefreshFileSummary(fileId);
  const [refreshTaskId, setRefreshTaskId] = useState<string | null>(null);
  const refreshTask = useFileSummaryRefreshTask(fileId, refreshTaskId);
  const summaryData = refreshTask.data?.result && refreshTask.data.status === "completed" ? refreshTask.data.result : data;
  const usingFallbackSummary = summaryData?.summary_source === "fallback";
  const isRefreshing = refreshSummary.isPending || refreshTask.data?.status === "pending" || refreshTask.data?.status === "running";

  return (
    <PageShell>
      <div className="flex min-w-0 flex-col gap-5">
        <PageHero
          eyebrow={
            <>
              <Sparkles className="h-4 w-4" />
              AI 总结
            </>
          }
          title={summaryData?.file_name || "文件内容总结"}
          description={
            usingFallbackSummary
              ? "当前摘要仍在沉淀中，这里先展示对象说明、关键信息和检索入口。"
              : "这里把当前文件的摘要、关键信息和检索入口收在一起，也支持重新生成并写回摘要。"
          }
        />

        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((item) => (
              <div key={item} className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white" />
            ))}
          </div>
          ) : isError ? (
          <EmptyState
            title="暂时无法生成文件总结"
            description={error instanceof Error ? error.message : "请稍后重试。"}
            action={
              <Button
                onClick={() => refetch()}
                variant="outline"
                className="rounded-xl border-slate-200 bg-white"
              >
                重新获取摘要
              </Button>
            }
          />
        ) : summaryData ? (
          <>
            <section className="grid gap-4 md:grid-cols-4">
              <StatCard label="文件状态" value={summaryData.status || "未知"} hint="当前记录状态" />
              <StatCard label="文件类型" value={summaryData.file_type || "未识别"} hint="用于分类和检索" />
              <StatCard label="标签数" value={summaryData.tags.length} hint="当前已沉淀的标签" />
              <StatCard label="内容来源" value={getContentSourceLabel(summaryData.content_source)} hint="这次摘要从哪里提取线索" />
              <StatCard label="最近更新" value={formatTime(summaryData.updated_at)} hint="摘要基于当前记录" />
            </section>

            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
              <div className="flex min-w-0 flex-col gap-5">
                <SectionCard
                  title="摘要正文"
                  description={
                    usingFallbackSummary
                      ? "当前先展示对象基础说明。文件沉淀出真实摘要后，这里会自动切换。"
                      : "优先展示文件已有摘要；如果还没有，会回退到当前对象的基础说明。"
                  }
                  action={
                    <Button
                      onClick={() =>
                        refreshSummary.mutate(undefined, {
                          onSuccess: (payload) => setRefreshTaskId(payload.data.task_id),
                        })
                      }
                      disabled={isRefreshing}
                      variant="outline"
                      className="gap-2 rounded-xl border-slate-200 bg-white"
                    >
                      <RefreshCcw className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`} />
                      {isRefreshing ? "生成中..." : "重新生成"}
                    </Button>
                  }
                >
                    {refreshSummary.isError ? (
                      <div className="mb-4 rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                        {refreshSummary.error instanceof Error ? refreshSummary.error.message : "摘要生成失败，请稍后重试。"}
                      </div>
                    ) : null}
                  {refreshTask.data?.status === "pending" || refreshTask.data?.status === "running" ? (
                    <div className="mb-4 rounded-2xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-700">
                      {refreshTask.data.message}
                    </div>
                  ) : null}
                  {refreshTask.data?.status === "failed" ? (
                    <div className="mb-4 rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                      {refreshTask.data.message}
                      {refreshTask.data.error_message ? ` ${refreshTask.data.error_message}` : ""}
                    </div>
                  ) : null}
                  {refreshTask.data?.status === "completed" ? (
                    <div className="mb-4 rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                      {refreshTask.data.message}
                    </div>
                  ) : null}
                  <div className="rounded-2xl bg-slate-50 px-5 py-5 text-sm leading-7 text-slate-700">
                    {summaryData.summary}
                  </div>
                </SectionCard>

                <SectionCard
                  title="关键信息"
                  description="把摘要拆成更容易扫读的要点，方便快速理解。"
                >
                  {summaryData.key_points.length ? (
                    <div className="space-y-3">
                      {summaryData.key_points.map((point) => (
                        <div key={point} className="rounded-2xl border border-slate-200 bg-white px-4 py-4 text-sm text-slate-700">
                          {point}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <EmptyState title="还没有关键信息" description="等文件完成更多分析后，这里会补充更细的要点。" />
                  )}
                </SectionCard>
              </div>

              <aside className="grid h-fit gap-5">
                <SectionCard
                  title="标签与线索"
                  description="保留当前能帮助继续检索和归档的结构化信号。"
                >
                  <div className="space-y-4">
                    <div>
                      <div className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-900">
                        <Tag className="h-4 w-4 text-indigo-500" />
                        当前标签
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {summaryData.tags.length ? summaryData.tags.map((tag) => (
                          <Badge key={tag} className="rounded-full bg-indigo-50 text-indigo-700 hover:bg-indigo-50">
                            {tag}
                          </Badge>
                        )) : (
                          <span className="text-sm text-slate-500">还没有标签</span>
                        )}
                      </div>
                    </div>

                    <div>
                      <div className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-900">
                        <FileText className="h-4 w-4 text-emerald-500" />
                        文件位置
                      </div>
                      <p title={summaryData.path} className="truncate text-sm text-slate-600">
                        {formatShortPath(summaryData.path, 48)}
                      </p>
                    </div>
                  </div>
                </SectionCard>

                <SectionCard
                  title="下一步"
                  description="如果还要继续追问、比对或扩展范围，可以从这里进入。"
                >
                  <div className="space-y-2">
                    {summaryData.related_queries.map((query) => (
                      <Link
                        key={query}
                        href={`/search?q=${encodeURIComponent(query)}`}
                        className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-700 transition hover:border-indigo-300 hover:text-indigo-600"
                      >
                        <span className="truncate">{query}</span>
                        <Search className="ml-3 h-4 w-4 shrink-0" />
                      </Link>
                    ))}
                  </div>
                  <div className="mt-4 flex gap-2">
                    <Link href={`/search?q=${encodeURIComponent(summaryData.file_name)}`} className="flex-1">
                      <Button className="w-full gap-2 rounded-xl bg-slate-900 text-white hover:bg-slate-800">
                        <Search className="h-4 w-4" />
                        继续检索
                      </Button>
                    </Link>
                  </div>
                </SectionCard>

                <SectionCard
                  title="摘要说明"
                  description="当前版本支持重新生成摘要，并区分真实摘要与对象说明回退。"
                >
                  <div className="space-y-3 text-sm text-slate-600">
                    <div className="flex items-start gap-3">
                      <Clock3 className="mt-0.5 h-4 w-4 text-slate-400" />
                      <p>
                        {summaryData.generation_hint}
                      </p>
                    </div>
                    <div className="flex items-start gap-3">
                      <Sparkles className="mt-0.5 h-4 w-4 text-slate-400" />
                      <p>
                        内容来源：{getContentSourceLabel(summaryData.content_source)}，会优先从当前文件可读正文中提取。
                      </p>
                    </div>
                    <div className="flex items-start gap-3">
                      <RefreshCcw className="mt-0.5 h-4 w-4 text-slate-400" />
                      <p>重新生成会读取当前文件可用文本线索、标签和元数据，并只写回摘要记录，不会改动原始文件。</p>
                    </div>
                    {isFetching ? (
                      <div className="rounded-2xl bg-slate-50 px-4 py-3 text-xs text-slate-500">
                        正在同步最新摘要记录...
                      </div>
                    ) : null}
                  </div>
                </SectionCard>
              </aside>
            </div>
          </>
        ) : (
          <EmptyState title="没有找到对应文件" description="请回到首页重新选择需要总结的文件。" />
        )}
      </div>
    </PageShell>
  );
}
