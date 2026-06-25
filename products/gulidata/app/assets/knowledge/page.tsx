"use client";

import Link from "next/link";
import { BrainCircuit } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/system/empty-state";
import { PageHero, PageShell } from "@/components/system/page-shell";
import { SectionCard } from "@/components/system/section-card";
import { StatCard } from "@/components/system/stat-card";
import { useKnowledgeItems } from "@/lib/api/contracts";

export default function AssetKnowledgePage() {
  const { data: knowledgeItems = [] } = useKnowledgeItems();

  return (
    <PageShell>
      <div className="flex min-w-0 flex-col gap-5">
        <PageHero
          eyebrow={
            <>
              <BrainCircuit className="h-4 w-4" />
              知识抽取
            </>
          }
          title="把摘要、文本和标签沉淀成可消费对象"
          description="知识对象从资产里长出来，再稳定流向搜索、问答和内容生产等下游能力。"
        />

        <section className="grid grid-cols-4 gap-4">
          <StatCard label="知识对象" value={knowledgeItems.length} hint="当前全部知识对象" />
          <StatCard label="摘要" value={knowledgeItems.filter((item) => item.type === "summary").length} hint="可直接浏览的内容摘要" />
          <StatCard label="文本" value={knowledgeItems.filter((item) => item.type === "ocr_text").length} hint="来自 OCR 的可检索文本" />
          <StatCard label="标签与关系" value={knowledgeItems.filter((item) => item.type === "tag" || item.type === "relation").length} hint="结构化知识线索" />
        </section>

        <SectionCard title="知识对象列表" description="集中查看已经沉淀的摘要、文本、标签和关系线索。">
          {!knowledgeItems.length ? (
            <EmptyState title="还没有知识对象" description="完成扫描、OCR 或摘要生成后，这里会自动出现第一批可复用内容。" />
          ) : (
            <div className="space-y-4">
              {knowledgeItems.map((item) => (
                <div key={item.knowledge_id} className="rounded-2xl border border-slate-200 bg-white px-5 py-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-base font-semibold text-slate-950">{item.title}</p>
                        <Badge className="rounded-full bg-indigo-50 text-indigo-700 hover:bg-indigo-50">{item.type || "知识对象"}</Badge>
                      </div>
                      <p className="mt-2 line-clamp-4 text-sm text-slate-600">{item.summary}</p>
                    </div>
                    <Link href={`/assets/${item.source_asset_id}`} className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-medium text-slate-700">
                      查看来源
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    </PageShell>
  );
}
