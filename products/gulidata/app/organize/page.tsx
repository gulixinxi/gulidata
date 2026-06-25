"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import {
  Archive,
  ArrowRight,
  Clock,
  FolderOpen,
  Wand2,
} from "lucide-react";
import { EmptyState } from "@/components/system/empty-state";
import { PageHero, PageShell } from "@/components/system/page-shell";
import { TaskProgressBar } from "@/components/organize/TaskProgressBar";
import { RealOrganizeMvp } from "@/components/organize/real-organize-mvp";
import { cn } from "@/lib/utils";

const ScheduledRules = dynamic(
  () => import("@/components/organize/scheduled-rules").then((mod) => mod.ScheduledRules),
  {
    ssr: false,
    loading: () => <EmptyState title="正在加载定期整理" description="准备规则和长期目录配置。" />,
  },
);

type OrganizeTab = "choose" | "workbench" | "temp" | "scheduled";

const organizeModes = [
  {
    id: "temp",
    title: "临时整理",
    description: "用户手动选择一个目录，扫描一次，所有结果进入待整理工作台。",
    action: "进入临时整理",
    icon: FolderOpen,
  },
  {
    id: "longterm",
    title: "长期整理目录",
    description: "持续关注桌面、下载、微信文件等固定目录。",
    action: "添加长期目录",
    icon: Archive,
  },
  {
    id: "scheduled",
    title: "定期整理",
    description: "按每天或每周计划扫描长期目录，仍先进入人工确认。",
    action: "设置定期整理",
    icon: Clock,
  },
  {
    id: "auto",
    title: "自动整理",
    description: "确认过的规则沉淀下来，之后类似文件可以自动处理。",
    action: "查看自动规则",
    icon: Wand2,
  },
];

function parseOrganizeTab(value: string | null): OrganizeTab | null {
  if (value === "choose" || value === "workbench" || value === "temp" || value === "scheduled") {
    return value;
  }
  return null;
}

function OrganizeWorkbench() {
  const searchParams = useSearchParams();
  const requestedTab = parseOrganizeTab(searchParams.get("tab"));
  const requestedRuleId = searchParams.get("ruleId");
  const [activeTab, setActiveTab] = useState<OrganizeTab>(requestedTab || "workbench");
  const appliedQueryRef = useRef<string | null>(null);

  useEffect(() => {
    const queryKey = `${requestedTab || ""}|${requestedRuleId || ""}`;
    if (appliedQueryRef.current === queryKey) {
      return;
    }
    appliedQueryRef.current = queryKey;
    if (requestedTab) {
      setActiveTab(requestedTab);
    } else if (requestedRuleId) {
      setActiveTab("workbench");
    }
  }, [requestedRuleId, requestedTab]);

  return (
    <PageShell>
      <div className="flex min-w-0 flex-col gap-5 pb-6">
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-1">
          {[
            { id: "choose" as const, label: "整理方式" },
            { id: "workbench" as const, label: "待整理工作台" },
            { id: "temp" as const, label: "临时整理" },
            { id: "scheduled" as const, label: "定期整理" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "rounded-lg px-4 py-2 text-sm font-medium transition",
                activeTab === tab.id ? "bg-indigo-500 text-white" : "text-slate-600 hover:bg-slate-100",
              )}
            >
              {tab.label}
            </button>
          ))}
          <Link
            href="/auto-archive"
            className="ml-auto rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
          >
            自动整理规则
          </Link>
        </div>

        {activeTab === "temp" ? <RealOrganizeMvp /> : null}
        {activeTab === "scheduled" ? <ScheduledRules /> : null}

        {activeTab === "choose" ? (
          <div className="flex min-w-0 flex-col gap-5">
            <PageHero
              eyebrow={
                <>
                  <FolderOpen className="h-4 w-4" />
                  整理方式选择
                </>
              }
              title="先选整理方式，再开始扫描"
              description="临时整理、长期目录、定期整理和自动整理是一条递进链路。所有扫描结果都会先进入待整理工作台等待人工确认。"
            />
            <TaskProgressBar currentStep="select_directory" />
            <section className="grid gap-4 xl:grid-cols-4">
              {organizeModes.map((mode) => {
                const Icon = mode.icon;
                const href = mode.id === "auto" ? "/auto-archive" : mode.id === "scheduled" ? "#scheduled" : "/scan";
                return (
                  <Link
                    key={mode.id}
                    href={href}
                    onClick={(event) => {
                      if (mode.id === "scheduled") {
                        event.preventDefault();
                        setActiveTab("scheduled");
                      }
                    }}
                    className="rounded-panel border border-slate-200/80 bg-white px-5 py-5 shadow-soft transition hover:border-indigo-200"
                  >
                    <div className="rounded-2xl bg-indigo-50 p-3 text-indigo-600 w-fit">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h2 className="mt-4 text-base font-semibold text-slate-950">{mode.title}</h2>
                    <p className="mt-2 min-h-[60px] text-sm leading-6 text-slate-500">{mode.description}</p>
                    <div className="mt-4 inline-flex items-center text-sm font-medium text-indigo-600">
                      {mode.action}
                      <ArrowRight className="ml-1 h-4 w-4" />
                    </div>
                  </Link>
                );
              })}
            </section>
          </div>
        ) : null}

        {activeTab === "workbench" ? <RealOrganizeMvp /> : null}
      </div>
    </PageShell>
  );
}

export default function OrganizePage() {
  return (
    <Suspense
      fallback={
        <PageShell>
          <div className="rounded-panel border border-slate-200/80 bg-white/90 px-8 py-10 text-sm text-slate-500 shadow-soft">
            正在加载待整理工作台...
          </div>
        </PageShell>
      }
    >
      <OrganizeWorkbench />
    </Suspense>
  );
}
