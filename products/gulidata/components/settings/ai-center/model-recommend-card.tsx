"use client";

import { CheckCircle2, Download, Play, Zap } from "lucide-react";
import type { ModelRecommendation } from "@/lib/api/settings";

export interface LocalModelDef {
  id: string;
  name: string;
  size: string;
  minMemoryGB: number;
  minVRAMGB: number;
  description: string;
  bestFor: string[];
  tier: "fast" | "balanced" | "quality";
}
const LOCAL_MODELS: LocalModelDef[] = [
  { id: "qwen2.5:0.5b", name: "Qwen2.5 0.5B", size: "390MB", minMemoryGB: 1, minVRAMGB: 0, description: "轻量快速，适合文档摘要和标签提取", bestFor: ["快速总结", "标签生成", "轻量任务"], tier: "fast" },
  { id: "qwen2.5:1.5b", name: "Qwen2.5 1.5B", size: "940MB", minMemoryGB: 2, minVRAMGB: 0, description: "性价比之选，平衡速度与效果", bestFor: ["日常整理", "内容分类", "问答"], tier: "balanced" },
  { id: "qwen2.5:3b", name: "Qwen2.5 3B", size: "1.9GB", minMemoryGB: 4, minVRAMGB: 2, description: "主流推荐，适合大多数场景", bestFor: ["方案生成", "报告撰写", "文档分析"], tier: "balanced" },
  { id: "qwen2.5:7b", name: "Qwen2.5 7B", size: "4.4GB", minMemoryGB: 8, minVRAMGB: 4, description: "高质量输出，效果接近云端", bestFor: ["创意文案", "复杂分析", "长文生成"], tier: "quality" },
  { id: "llama3:8b", name: "Llama3 8B", size: "4.7GB", minMemoryGB: 8, minVRAMGB: 4, description: "国际主流模型，英文任务效果出色", bestFor: ["英文内容", "多语言任务", "通用对话"], tier: "quality" },
  { id: "mistral:7b", name: "Mistral 7B", size: "4.1GB", minMemoryGB: 8, minVRAMGB: 4, description: "欧洲精锐，指令遵循能力强", bestFor: ["指令执行", "格式化输出", "结构化分析"], tier: "quality" },
];
export { LOCAL_MODELS };
interface ModelRecommendCardProps {
  recommendation: ModelRecommendation | undefined;
  isLoading: boolean;
  onSelect: (modelId: string) => void;
  onInstall: (modelId: string) => void;
  downloadingModel: string | null;
  detectedModels: string[];
  hasGpu?: boolean;
  selectionLabel?: string;
}
export function ModelRecommendCard({ recommendation, isLoading, onSelect, onInstall, downloadingModel, detectedModels, hasGpu, selectionLabel = "选择此模型" }: ModelRecommendCardProps) {
  if (isLoading) {
    return (<div className="animate-pulse space-y-3">{[1,2,3].map((i) => (<div key={i} className="rounded-xl border border-slate-200 bg-slate-50 p-4"><div className="h-5 w-32 rounded bg-slate-200" /><div className="mt-2 h-4 w-48 rounded bg-slate-200" /></div>))}</div>);
  }
  const recommendedIds = recommendation?.local_models || [];
  const hasGPU = hasGpu ?? recommendation?.gpu_info?.has_gpu ?? false;
  const getTierBadge = (tier: LocalModelDef["tier"]) => {
    const badges = { fast: { label: "快速", color: "bg-blue-100 text-blue-700" }, balanced: { label: "均衡", color: "bg-emerald-100 text-emerald-700" }, quality: { label: "高质量", color: "bg-purple-100 text-purple-700" } };
    return badges[tier];
  };
  return (<div className="space-y-3"><div className="flex items-center gap-2"><Zap className="h-4 w-4 text-amber-500" /><span className="text-sm font-medium text-slate-700">推荐模型</span>{!hasGPU && <span className="rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-700">未识别独立 GPU，优先推荐 3B 以下</span>}</div>{LOCAL_MODELS.filter((m) => { if (!hasGPU && m.minVRAMGB > 0) return false; return true; }).map((model) => {
    const isRecommended = recommendedIds.includes(model.name.split(" ")[0].toLowerCase());
    const isDetected = detectedModels.includes(model.id);
    const isDownloading = downloadingModel === model.id;
    const tierBadge = getTierBadge(model.tier);
    return (<div key={model.id} className={"rounded-xl border p-4 transition-all " + (isRecommended ? "border-emerald-300 bg-emerald-50/50" : "border-slate-200 bg-white hover:border-slate-300")}><div className="flex items-start justify-between gap-3"><div className="flex-1 min-w-0"><div className="flex items-center gap-2"><span className="text-sm font-semibold text-slate-900">{model.name}</span><span className={"rounded px-1.5 py-0.5 text-xs " + tierBadge.color}>{tierBadge.label}</span>{isRecommended && <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-xs text-emerald-700">推荐</span>}</div><p className="mt-1 text-xs text-slate-500">{model.description}</p><div className="mt-2 flex flex-wrap items-center gap-2">{model.bestFor.map((tag) => (<span key={tag} className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">{tag}</span>))}<span className="text-xs text-slate-400">体积 {model.size} · 内存 ≥{model.minMemoryGB}GB{model.minVRAMGB > 0 ? " · 显存 ≥" + model.minVRAMGB + "GB" : ""}</span></div></div><div className="flex flex-col items-end gap-2">{isDetected ? (<div className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-emerald-600" /><span className="text-xs text-emerald-600">已安装</span></div>) : (<button onClick={() => onInstall(model.id)} disabled={isDownloading} className="flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"><Download className="h-3 w-3" />{isDownloading ? "下载中..." : "安装"}</button>)}<button onClick={() => onSelect(model.id)} className="flex items-center gap-1 text-xs text-slate-500 hover:text-slate-700"><Play className="h-3 w-3" />{selectionLabel}</button></div></div></div>);
  })}</div>);
}
