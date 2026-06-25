"use client";

import { useState } from "react";
import Link from "next/link";
import { Blend, CheckCircle2, AlertCircle, Cloud, Zap, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SectionCard } from "@/components/system/section-card";
import { useModelRuntimeStatus, useModelRecommendation, useUpdateModelSetupState } from "@/lib/api/settings";
import type { AiProviderConfig } from "@/lib/settings";

interface TabOverviewProps {
  aiRouting: { text_model_id: string; vision_model_id: string; embedding_model_id: string; video_model_id: string; };
  aiProviders: AiProviderConfig[];
}

type UsageMode = "quick" | "private" | "hybrid";

const USAGE_MODES = [
  { key: "quick" as const, label: "快速目录", icon: Zap, description: "适合公开资料，可使用云端缓存，速度更快", strategy: "优先使用云端模型", highlight: "云端加速", color: "blue" },
  { key: "private" as const, label: "私有目录", icon: Lock, description: "适合合同、财务、客户资料，本地分析，数据不出端", strategy: "所有处理在本地完成", highlight: "数据完全私密", color: "emerald" },
  { key: "hybrid" as const, label: "混合智能", icon: Blend, description: "适合日常默认使用，平衡速度和隐私", strategy: "自动选择最优处理方式", highlight: "智能平衡", color: "slate" },
];

function getRecommendedMode(rec: { strategy?: string }): UsageMode {
  if (rec.strategy === "local") return "private";
  if (rec.strategy === "cloud") return "quick";
  return "hybrid";
}

function ModeCard({ mode, isSelected, isRecommended, onClick }: { mode: typeof USAGE_MODES[number]; isSelected: boolean; isRecommended: boolean; onClick: () => void }) {
  const Icon = mode.icon;
  const colorMap: Record<string, { border: string; bg: string; icon: string; badge: string }> = {
    emerald: { border: "border-emerald-200", bg: "bg-emerald-50", icon: "text-emerald-600", badge: "bg-emerald-100 text-emerald-700" },
    blue: { border: "border-blue-200", bg: "bg-blue-50", icon: "text-blue-600", badge: "bg-blue-100 text-blue-700" },
    slate: { border: "border-slate-200", bg: "bg-slate-50", icon: "text-slate-600", badge: "bg-slate-100 text-slate-700" },
  };
  const colors = colorMap[mode.color];
  return (
    <button onClick={onClick} className={"relative flex w-full flex-col rounded-xl border p-4 text-left transition-all " + colors.border + " " + (isSelected ? "ring-2 ring-slate-900 ring-offset-2" : "hover:border-slate-300 hover:bg-slate-50/50")}>
      {isRecommended && <span className={"absolute -top-2 -right-2 rounded-full " + colors.badge + " px-2 py-0.5 text-xs font-medium"}>推荐</span>}
      <div className={"rounded-xl " + colors.bg + " p-2 w-fit mb-3"}><Icon className={"h-5 w-5 " + colors.icon} /></div>
      <span className="text-sm font-semibold text-slate-900">{mode.label}</span>
      <span className="mt-1 text-xs text-slate-500 line-clamp-2">{mode.description}</span>
      <span className={"mt-2 text-xs font-medium " + colors.icon}>{mode.highlight}</span>
      {isSelected && <div className="mt-3 flex items-center gap-1"><CheckCircle2 className="h-3 w-3 text-emerald-600" /><span className="text-xs text-emerald-600">已选择</span></div>}
    </button>
  );
}
export function TabOverview(_props: TabOverviewProps) {
  const { data: runtimeStatus } = useModelRuntimeStatus();
  const { data: modelRec } = useModelRecommendation();
  const updateSetup = useUpdateModelSetupState();
  const localReady = runtimeStatus?.local?.reachable ?? false;
  const cloudReady = runtimeStatus?.cloud?.ready ?? false;
  const detectedModels = runtimeStatus?.local?.detected_models || [];
  const recommendedMode = getRecommendedMode(modelRec || {});
  const [selectedMode, setSelectedMode] = useState<UsageMode>(recommendedMode);
  const [showRecommendation, setShowRecommendation] = useState(false);
  const handleApplyMode = () => { updateSetup.mutate({ strategy: selectedMode === "private" ? "local" : selectedMode === "quick" ? "cloud" : "hybrid" }); setShowRecommendation(true); };
  const reasons: string[] = [];
  if (localReady && detectedModels.length > 0) reasons.push("本地模型已就绪 (" + detectedModels.slice(0, 2).join(", ") + ")");
  if (cloudReady) reasons.push("云端模型已配置");
  if (modelRec?.gpu_info?.has_gpu) reasons.push("当前设备" + (modelRec.gpu_info.memory_gb > 4 ? "适合" : "可运行") + "运行 " + modelRec.gpu_info.type + " 模型");
  if (selectedMode === "private") reasons.push("建议敏感资料使用本地模型处理");
  else if (selectedMode === "quick") reasons.push("公开资料推荐使用云端模型，处理速度更快");
  else if (selectedMode === "hybrid") reasons.push("日常任务推荐混合策略，自动平衡速度和隐私");
  return (
    <div className="flex flex-col gap-3">
      <SectionCard title="选择使用模式" description="根据您的业务场景选择合适的 AI 工作模式">
        <div className="grid gap-3 md:grid-cols-3">
          {USAGE_MODES.map((mode) => (<ModeCard key={mode.key} mode={mode} isSelected={selectedMode === mode.key} isRecommended={recommendedMode === mode.key} onClick={() => setSelectedMode(mode.key)} />))}
        </div>
        <div className="mt-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">当前选择：</span>
            <span className="text-sm font-medium text-slate-900">{USAGE_MODES.find(m => m.key === selectedMode)?.label}</span>
            <span className="text-xs text-slate-400">·</span>
            <span className="text-xs text-slate-500">{USAGE_MODES.find(m => m.key === selectedMode)?.strategy}</span>
          </div>
          <Button size="sm" className="bg-slate-900 text-white hover:bg-slate-800" onClick={handleApplyMode}>应用此模式</Button>
        </div>
      </SectionCard>      <div className="rounded-xl border border-slate-200 bg-gradient-to-r from-slate-50 to-blue-50 p-4">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-blue-100 p-2"><CheckCircle2 className="h-5 w-5 text-blue-600" /></div>
          <div className="flex-1">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-900">推荐理由</span>
              {showRecommendation && <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs text-emerald-700">已应用</span>}
            </div>
            <ul className="mt-2 space-y-1">{reasons.map((reason, i) => (<li key={i} className="flex items-center gap-2 text-xs text-slate-600"><span className="h-1 w-1 rounded-full bg-slate-400" />{reason}</li>))}</ul>
          </div>
        </div>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {!localReady && (<div className="rounded-xl border border-amber-200 bg-amber-50 p-4"><div className="flex items-center gap-2 text-amber-800"><AlertCircle className="h-4 w-4" /><span className="text-sm font-medium">本地模型未连接</span></div><p className="mt-1 text-xs text-amber-700">请安装 Ollama 并下载模型以启用私有目录功能。</p><Link href="/ai/local-models"><Button size="sm" variant="outline" className="mt-3 rounded-xl border-amber-300 text-amber-700 hover:bg-amber-100">查看安装指南</Button></Link></div>)}
        {!cloudReady && (<div className="rounded-xl border border-blue-200 bg-blue-50 p-4"><div className="flex items-center gap-2 text-blue-800"><Cloud className="h-4 w-4" /><span className="text-sm font-medium">云端模型待配置</span></div><p className="mt-1 text-xs text-blue-700">配置 API Key 以启用快速目录功能。</p><Link href="/ai/models"><Button size="sm" variant="outline" className="mt-3 rounded-xl border-blue-300 text-blue-700 hover:bg-blue-100">去模型配置</Button></Link></div>)}
        {localReady && cloudReady && (<div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 md:col-span-2"><div className="flex items-center gap-2 text-emerald-800"><CheckCircle2 className="h-4 w-4" /><span className="text-sm font-medium">AI 能力全部就绪</span></div><p className="mt-1 text-xs text-emerald-700">您现在可以使用全部 AI 功能。建议从「混合智能」模式开始体验。</p></div>)}
      </div>
      {detectedModels.length > 0 && (<SectionCard title="本地已安装模型" description="已在 Ollama 中下载的模型"><div className="flex flex-wrap gap-2">{detectedModels.map((model) => (<span key={model} className="rounded-lg bg-emerald-100 px-3 py-1.5 text-sm text-emerald-700">{model}</span>))}</div></SectionCard>)}
    </div>
  );
}
