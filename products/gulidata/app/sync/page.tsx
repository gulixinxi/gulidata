"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { useAssets, useAssetRelations } from "@/lib/api/assets";
import { useKnowledgeItems, useSourceAssets } from "@/lib/api/contracts";
import { CheckCircle2, ClipboardList, Database, Shield, Sparkles } from "lucide-react";

export default function SyncPage() {
  const { data: assets = [] } = useAssets();
  const { data: relations = [] } = useAssetRelations();
  const { data: sourceAssets = [] } = useSourceAssets();
  const { data: knowledgeItems = [] } = useKnowledgeItems();

  const readyAssets = useMemo(
    () => sourceAssets.filter((asset) => asset.status !== "error"),
    [sourceAssets],
  );

  const recentKnowledge = useMemo(
    () => knowledgeItems.slice().sort((a, b) => (b.created_at || "").localeCompare(a.created_at || "")).slice(0, 4),
    [knowledgeItems],
  );

  const localTaskTargets = [
    {
      title: "资料对象状态",
      description: `当前可见 ${sourceAssets.length} 个资料对象，其中 ${readyAssets.length} 个已具备归档或整理状态。`,
      status: sourceAssets.length ? "已形成对象面" : "等待对象积累",
      href: "/archive",
      actionLabel: "查看归档",
    },
    {
      title: "知识沉淀状态",
      description: `当前可见 ${knowledgeItems.length} 个知识对象，可作为本机搜索和整理建议的依据。`,
      status: knowledgeItems.length ? "已沉淀" : "等待沉淀",
      href: "/search",
      actionLabel: "查看搜索",
    },
    {
      title: "本地治理闭环",
      description: "扫描、整理、归档、搜索都在本机工作区内完成，未来扩展也只围绕本地任务状态。",
      status: "本地优先",
      href: "/settings",
      actionLabel: "查看设置",
    },
  ];

  return (
    <div className="pb-6">
      <div className="grid gap-5 grid-cols-[minmax(0,1fr)_330px]">
        <div className="flex min-w-0 flex-col gap-5">
          <section className="rounded-panel border border-slate-200/80 bg-white/85 px-8 py-7 shadow-soft">
            <p className="mb-2 flex items-center gap-2 text-sm font-medium text-indigo-500">
              <ClipboardList className="h-4 w-4" />
              本地任务中心
            </p>
            <h1 className="text-[30px] font-semibold tracking-tight text-slate-950">
              查看本机资料治理的关键状态
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-500">
              这里不做云端同步入口，只展示本机资料对象、知识沉淀和治理闭环状态，方便 PC 客户端排查与运营。
            </p>
          </section>

          <section className="grid gap-4 grid-cols-4">
            {[
              { label: "资料对象", value: sourceAssets.length, hint: "当前资料对象数量" },
              { label: "资产中心", value: assets.length, hint: "独立资产中心对象数量" },
              { label: "知识对象", value: knowledgeItems.length, hint: "当前知识对象数量" },
              { label: "关系边", value: relations.length, hint: "当前资产图谱关系数量" },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-card border border-slate-200/80 bg-white px-6 py-5 shadow-subtle"
              >
                <p className="text-sm text-slate-500">{item.label}</p>
                <strong className="mt-2 block text-2xl font-semibold text-slate-950">{item.value}</strong>
                <p className="mt-1 text-xs text-slate-500">{item.hint}</p>
              </div>
            ))}
          </section>

          <section className="rounded-panel border border-slate-200/80 bg-white/85 px-6 py-6 shadow-soft">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-950">本地任务状态</h2>
                <p className="mt-1 text-sm text-slate-500">从对象数量、对象状态和本机使用面三个角度看当前治理进度。</p>
              </div>
              <Link href="/archive">
                <Button variant="outline" className="rounded-xl border-slate-200 bg-white">
                  查看归档对象
                </Button>
              </Link>
            </div>

            <div className="space-y-4">
              {localTaskTargets.map((target) => (
                <div key={target.title} className="rounded-[22px] border border-slate-200 bg-white px-5 py-5 shadow-sm">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h3 className="text-base font-semibold text-slate-950">{target.title}</h3>
                      <p className="mt-2 text-sm text-slate-600">{target.description}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                        {target.status}
                      </span>
                      <Link href={target.href} className="rounded-lg bg-indigo-50 px-3 py-2 text-xs font-medium text-indigo-600">
                        {target.actionLabel}
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        <aside className="grid gap-5 sticky top-4 h-fit">
          <section className="rounded-panel border border-slate-200/80 bg-white/85 px-6 py-5 shadow-soft">
            <h2 className="text-lg font-semibold text-slate-950">对象状态</h2>
            <div className="mt-4 space-y-3 text-sm text-slate-600">
              <div className="rounded-2xl bg-slate-50 px-4 py-3">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-500" />
                  <p>当前任务视角已经开始使用真实资料对象与知识对象数据。</p>
                </div>
              </div>
              <div className="rounded-2xl bg-slate-50 px-4 py-3">
                <div className="flex items-start gap-2">
                  <Shield className="mt-0.5 h-4 w-4 text-amber-500" />
                  <p>正式使用前，仍应保持来源、归档时间和操作日志等审计信息完整。</p>
                </div>
              </div>
              <div className="rounded-2xl bg-slate-50 px-4 py-3">
                <div className="flex items-start gap-2">
                  <Database className="mt-0.5 h-4 w-4 text-indigo-500" />
                  <div className="space-y-2">
                    <p>最近沉淀的知识对象会成为下游最先消费的一批样本。</p>
                    {recentKnowledge.length ? (
                      <ul className="space-y-1 text-xs text-slate-500">
                        {recentKnowledge.map((item) => (
                          <li key={item.knowledge_id}>
                            {item.title}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-slate-500">当前还没有知识对象，先继续通过整理、归档和搜索积累样本。</p>
                    )}
                  </div>
                </div>
              </div>
              <div className="rounded-2xl bg-slate-50 px-4 py-3">
                <div className="flex items-start gap-2">
                  <Sparkles className="mt-0.5 h-4 w-4 text-violet-500" />
                  <p>下一阶段可以继续接扫描队列、失败重试和本地任务统计，不用再从零起页。</p>
                </div>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

