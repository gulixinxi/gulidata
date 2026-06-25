"use client";

import { useState, type ReactNode } from "react";
import {
  ArrowRight,
  Clock3,
  Cloud,
  Download,
  FileText,
  Gauge,
  HardDrive,
  Lightbulb,
  PiggyBank,
  ReceiptText,
  ScanText,
  Sparkles,
  Zap,
} from "lucide-react";
import { PageShell } from "@/components/system/page-shell";
import { Button } from "@/components/ui/button";

const MODELS = [
  { name: "qwen2.5:1.5b", type: "本地", calls: 68, cost: "¥0", latency: "1.2s", recent: "2分钟前" },
  { name: "qwen2.5:0.5b", type: "本地", calls: 28, cost: "¥0", latency: "0.6s", recent: "12分钟前" },
  { name: "gpt-4o", type: "云端", calls: 22, cost: "¥2.80", latency: "3.8s", recent: "18分钟前" },
  { name: "DeepSeek Chat", type: "云端", calls: 10, cost: "¥0.48", latency: "2.4s", recent: "1小时前" },
];

const STATS = [
  { label: "今日调用", value: "128 次", detail: "较昨日 +18%", icon: Zap, tone: "text-blue-600" },
  { label: "本地调用", value: "96 次", detail: "占今日调用 75%", icon: HardDrive, tone: "text-emerald-600" },
  { label: "云端调用", value: "32 次", detail: "占今日调用 25%", icon: Cloud, tone: "text-violet-600" },
  { label: "预估成本", value: "¥3.28", detail: "今日云端调用成本", icon: ReceiptText, tone: "text-amber-600" },
  { label: "本地节省", value: "¥12.60", detail: "相当于节省 79%", icon: PiggyBank, tone: "text-emerald-700" },
];

const SUGGESTIONS = [
  {
    title: "文档摘要建议走本地",
    description: "摘要任务稳定且调用频繁，优先使用 qwen2.5:1.5b。",
    value: "预计再节省 ¥4.20 / 天",
    icon: FileText,
  },
  {
    title: "OCR 保留云端兜底",
    description: "普通 OCR 本地处理，复杂票据与低清扫描件再切换云端。",
    value: "兼顾识别质量与成本",
    icon: ScanText,
  },
  {
    title: "复杂分析按需使用高质量模型",
    description: "合同、长报告等高价值任务再调用高质量云端模型。",
    value: "减少约 35% 云端调用",
    icon: Sparkles,
  },
];

function StatItem({
  label,
  value,
  detail,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  detail: string;
  icon: typeof Zap;
  tone: string;
}) {
  return (
    <div className="flex h-[72px] min-w-0 flex-col justify-center border-b border-r border-slate-100 px-4">
      <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
        <Icon className={`h-3.5 w-3.5 ${tone}`} />
        {label}
      </div>
      <p className={`mt-1 text-[13px] font-semibold ${label === "本地节省" ? "text-emerald-700" : "text-slate-950"}`}>{value}</p>
      <p className="mt-0.5 truncate text-xs text-slate-400">{detail}</p>
    </div>
  );
}

function SectionHeader({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-4 py-3">
      <div className="flex min-w-0 items-center gap-2.5">
        <div className="rounded-lg bg-slate-100 p-2 text-slate-600">{icon}</div>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
          <p className="mt-0.5 truncate text-xs text-slate-500">{description}</p>
        </div>
      </div>
      {action}
    </div>
  );
}

export default function UsagePage() {
  const [message, setMessage] = useState("今日 75% 的 AI 调用由本地模型完成，已节省 ¥12.60。");

  function exportReport() {
    const rows = [
      ["模型", "类型", "调用次数", "成本", "平均耗时", "最近使用"],
      ...MODELS.map((model) => [model.name, model.type, model.calls, model.cost, model.latency, model.recent]),
    ];
    const csv = `\uFEFF${rows.map((row) => row.join(",")).join("\n")}`;
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "AI用量与成本报表.csv";
    anchor.click();
    URL.revokeObjectURL(url);
    setMessage("用量与成本报表已导出。");
  }

  return (
    <PageShell>
      <div className="flex flex-col gap-3">
        <section className="flex min-h-[78px] flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3">
          <div>
            <h1 className="text-xl font-semibold text-slate-950">用量与成本</h1>
            <p className="mt-1 text-sm text-slate-500">查看本地模型与云端模型调用情况。</p>
          </div>
          <Button size="sm" onClick={exportReport} className="bg-slate-900 text-white hover:bg-slate-800">
            <Download className="mr-1.5 h-4 w-4" />
            导出报表
          </Button>
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {STATS.map((stat) => <StatItem key={stat.label} {...stat} />)}
          </div>
          <div className="flex items-center gap-2 border-t border-emerald-100 bg-emerald-50/70 px-4 py-2 text-xs text-emerald-700">
            <PiggyBank className="h-3.5 w-3.5 shrink-0" />
            <span className="font-medium">{message}</span>
          </div>
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <SectionHeader
            icon={<Gauge className="h-4 w-4" />}
            title="模型使用明细"
            description="按模型查看今日调用次数、成本和响应速度。"
            action={<span className="shrink-0 text-xs text-slate-400">共 4 个模型</span>}
          />
          <div className="overflow-x-auto">
            <div className="min-w-[880px]">
              <div className="grid grid-cols-[minmax(180px,1.5fr)_100px_110px_110px_120px_130px_80px] items-center gap-3 border-b border-slate-200 bg-slate-50/70 px-4 py-2 text-xs font-medium text-slate-500">
                <span>模型</span>
                <span>类型</span>
                <span>调用次数</span>
                <span>成本</span>
                <span>平均耗时</span>
                <span>最近使用</span>
                <span className="text-right">操作</span>
              </div>
              <div className="divide-y divide-slate-100">
                {MODELS.map((model) => {
                  const local = model.type === "本地";
                  return (
                    <div key={model.name} className="grid min-h-[58px] grid-cols-[minmax(180px,1.5fr)_100px_110px_110px_120px_130px_80px] items-center gap-3 px-4 py-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div className={`rounded-lg p-1.5 ${local ? "bg-emerald-50 text-emerald-600" : "bg-violet-50 text-violet-600"}`}>
                          {local ? <HardDrive className="h-4 w-4" /> : <Cloud className="h-4 w-4" />}
                        </div>
                        <p className="truncate text-sm font-semibold text-slate-900">{model.name}</p>
                      </div>
                      <span className={`w-fit rounded px-1.5 py-0.5 text-xs font-medium ${local ? "bg-emerald-50 text-emerald-700" : "bg-violet-50 text-violet-700"}`}>
                        {model.type}
                      </span>
                      <span className="text-sm text-slate-700">{model.calls} 次</span>
                      <span className={`text-sm font-medium ${local ? "text-emerald-700" : "text-slate-700"}`}>{model.cost}</span>
                      <span className="flex items-center gap-1.5 text-sm text-slate-600"><Clock3 className="h-3.5 w-3.5 text-slate-400" />{model.latency}</span>
                      <span className="text-sm text-slate-500">{model.recent}</span>
                      <div className="text-right">
                        <Button variant="ghost" size="sm" onClick={() => setMessage(`${model.name} 今日调用 ${model.calls} 次，平均耗时 ${model.latency}，成本 ${model.cost}。`)} className="h-7 px-2 text-xs">
                          详情
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
          <div className="grid border-t border-slate-200 bg-slate-50/60 sm:grid-cols-3">
            <div className="border-b border-r border-slate-100 px-4 py-2.5">
              <p className="text-xs text-slate-500">本地调用占比</p>
              <p className="mt-0.5 text-sm font-semibold text-emerald-700">75%</p>
            </div>
            <div className="border-b border-r border-slate-100 px-4 py-2.5">
              <p className="text-xs text-slate-500">本地模型平均耗时</p>
              <p className="mt-0.5 text-sm font-semibold text-slate-900">0.9s</p>
            </div>
            <div className="border-b border-r border-slate-100 px-4 py-2.5">
              <p className="text-xs text-slate-500">成本节省率</p>
              <p className="mt-0.5 text-sm font-semibold text-emerald-700">79%</p>
            </div>
          </div>
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <SectionHeader
            icon={<Lightbulb className="h-4 w-4" />}
            title="成本优化建议"
            description="根据当前调用结构，进一步平衡质量、速度与成本。"
          />
          <div className="grid gap-px bg-slate-100 lg:grid-cols-3">
            {SUGGESTIONS.map((suggestion) => {
              const Icon = suggestion.icon;
              return (
                <div key={suggestion.title} className="flex min-h-[148px] flex-col bg-white px-4 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="rounded-lg bg-blue-50 p-2 text-blue-600"><Icon className="h-4 w-4" /></div>
                    <ArrowRight className="h-4 w-4 text-slate-300" />
                  </div>
                  <h3 className="mt-3 text-sm font-semibold text-slate-900">{suggestion.title}</h3>
                  <p className="mt-1.5 text-xs leading-5 text-slate-500">{suggestion.description}</p>
                  <p className="mt-auto pt-3 text-xs font-medium text-emerald-700">{suggestion.value}</p>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </PageShell>
  );
}
