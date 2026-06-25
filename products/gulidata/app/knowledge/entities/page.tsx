"use client";

import { FileSearch } from "lucide-react";
import { EmptyState } from "@/components/system/empty-state";
import { PageHero, PageShell } from "@/components/system/page-shell";
import { SectionCard } from "@/components/system/section-card";
import { useKnowledgeItems } from "@/lib/api/contracts";

export default function KnowledgeEntitiesPage() {
  const { data: knowledgeItems = [] } = useKnowledgeItems();
  const entityItems = knowledgeItems.filter((item) => item.type === "entity");

  return (
    <PageShell>
      <div className="flex flex-col gap-5">
        <PageHero
          eyebrow={
            <>
              <FileSearch className="h-4 w-4" />
              实体中心
            </>
          }
          title="把识别出的关键实体集中查看"
          description="实体页收口客户、项目、主题和关键对象，避免实体信息分散在摘要和标签里。"
        />
        <SectionCard title="识别结果" description="集中查看已经抽取出的实体内容，方便继续回到来源资产核对。">
          {entityItems.length ? (
            <div className="space-y-3">
              {entityItems.map((item) => (
                <div key={item.knowledge_id} className="rounded-2xl border border-slate-200 bg-white px-4 py-4 text-sm text-slate-700">
                  {item.summary}
                </div>
              ))}
            </div>
          ) : (
            <EmptyState title="还没有实体结果" description="等知识抽取开始输出实体对象，这里会自动承接。" />
          )}
        </SectionCard>
      </div>
    </PageShell>
  );
}
