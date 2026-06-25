"use client";

import Link from "next/link";
import { BrainCircuit } from "lucide-react";
import { PageHero, PageShell } from "@/components/system/page-shell";
import { SectionCard } from "@/components/system/section-card";
import { StatCard } from "@/components/system/stat-card";
import { EmptyState } from "@/components/system/empty-state";
import { useKnowledgeItems } from "@/lib/api/contracts";

export default function KnowledgePage() {
  const { data: knowledgeItems = [] } = useKnowledgeItems();

  return (
    <PageShell>
      <div className="flex flex-col gap-5">
        <PageHero
          eyebrow={
            <>
              <BrainCircuit className="h-4 w-4" />
              知识中心
            </>
          }
          title="让已提取内容变成可复用知识"
          description="这里汇总摘要、OCR 文本、标签、实体和关系，让知识对象不再藏在单个页面或接口里。"
          actions={<Link href="/assets/knowledge" className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white">打开知识中心</Link>}
        />

        <section className="grid grid-cols-4 gap-4">
          <StatCard label="知识对象" value={knowledgeItems.length} hint="当前已沉淀的知识总量" />
          <StatCard label="摘要" value={knowledgeItems.filter((item) => item.type === "summary").length} hint="摘要类对象" />
          <StatCard label="OCR 文本" value={knowledgeItems.filter((item) => item.type === "ocr_text").length} hint="可检索文本" />
          <StatCard label="标签与实体" value={knowledgeItems.filter((item) => item.type === "tag" || item.type === "entity").length} hint="结构化知识线索" />
        </section>

        <SectionCard title="最近知识对象" description="可直接作为谷粒系下游内容生产和问答系统的输入。">
          {knowledgeItems.length ? (
            <div className="space-y-3">
              {knowledgeItems.slice(0, 8).map((item) => (
                <div key={item.knowledge_id} className="rounded-2xl border border-slate-200 bg-white px-4 py-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-slate-950">{item.title}</p>
                      <p className="mt-1 text-sm text-slate-500">{item.summary}</p>
                    </div>
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                      {item.type || "知识对象"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState title="还没有知识对象" description="先在资产中心完成整理、OCR 或摘要分析，这里就会出现第一批可复用知识。" />
          )}
        </SectionCard>
      </div>
    </PageShell>
  );
}
