"use client";

import Link from "next/link";
import { useMemo } from "react";
import { GitBranch } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/system/empty-state";
import { PageHero, PageShell } from "@/components/system/page-shell";
import { SectionCard } from "@/components/system/section-card";
import { StatCard } from "@/components/system/stat-card";
import { useAssetRelations } from "@/lib/api/assets";

export default function AssetRelationsPage() {
  const { data: relations = [] } = useAssetRelations();

  const grouped = useMemo(() => {
    const counts = new Map<string, number>();
    for (const relation of relations) {
      counts.set(relation.type, (counts.get(relation.type) || 0) + 1);
    }
    return Array.from(counts.entries());
  }, [relations]);

  return (
    <PageShell>
      <div className="flex min-w-0 flex-col gap-5">
        <PageHero
          eyebrow={
            <>
              <GitBranch className="h-4 w-4" />
              关系图谱
            </>
          }
          title="把资产之间的关系放进可查询图谱"
          description="重复、副本、派生和归属关系都在这里汇总，用同一个入口查询资产之间的来龙去脉。"
        />

        <section className="grid grid-cols-4 gap-4">
          <StatCard label="关系边" value={relations.length} hint="当前系统已知的全部关系" />
          <StatCard label="关系类型" value={grouped.length} hint="已聚合的关系种类" />
          <StatCard label="可追溯" value="已启用" hint="每条关系都可以回看到源资产" />
          <StatCard label="图谱状态" value="可查询" hint="当前已落地资产关系查询视图" />
        </section>

        <SectionCard title="关系列表" description="按关系边查看源资产、目标资产和关系类型。">
          {!relations.length ? (
            <EmptyState title="还没有关系边" description="运行重复分析、同步或知识抽取后，这里会逐步形成关系图谱。" />
          ) : (
            <div className="space-y-4">
              {relations.map((relation) => (
                <div key={relation.id} className="rounded-2xl border border-slate-200 bg-white px-5 py-5">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge className="rounded-full bg-indigo-50 text-indigo-700 hover:bg-indigo-50">{relation.type}</Badge>
                        <span className="text-xs text-slate-500">{relation.id}</span>
                      </div>
                      <p className="mt-3 text-sm text-slate-600">源资产：{relation.sourceAssetId}</p>
                      <p className="mt-1 text-sm text-slate-600">目标资产：{relation.targetAssetId || "--"}</p>
                    </div>
                    <Link href={`/assets/${relation.sourceAssetId}`} className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-medium text-slate-700">
                      查看资产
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
