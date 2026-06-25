"use client";

import { Cpu, Eye, ScanSearch, ShieldCheck, Sparkles, Workflow } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useModelRuntimeStatus, useModelRecommendation } from "@/lib/api/settings";
import type { AiProviderConfig } from "@/lib/settings";

interface HeaderStatusProps {
  aiRouting: {
    text_model_id: string;
    vision_model_id: string;
    embedding_model_id: string;
    video_model_id: string;
  };
  aiProviders: AiProviderConfig[];
  onDetect?: () => void;
  onApplyRecommendation?: () => void;
}

export function HeaderStatus({ aiRouting, aiProviders, onDetect, onApplyRecommendation }: HeaderStatusProps) {
  const { data: runtimeStatus } = useModelRuntimeStatus();
  const { data: modelRec } = useModelRecommendation();

  const localRuntimeReady = runtimeStatus?.local?.reachable ?? false;
  const textProvider = aiProviders.find(p => p.id === aiRouting.text_model_id);
  const visionProvider = aiProviders.find(p => p.id === aiRouting.vision_model_id);
  const embeddingProvider = aiProviders.find(p => p.id === aiRouting.embedding_model_id);
  const textModelName = textProvider?.display_name || textProvider?.name || "未配置";
  const visionModelName = visionProvider?.display_name || visionProvider?.name || "未配置";
  const embeddingModelName = embeddingProvider?.display_name || embeddingProvider?.name || "未配置";

  const strategy = modelRec?.strategy || "local";
  const strategyLabel = strategy === "local" ? "本地优先" : strategy === "cloud" ? "云端优先" : "混合策略";

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {[
          { label: "推荐策略", value: strategyLabel, hint: modelRec?.reasoning || "基于硬件自动判断", icon: Workflow, active: true },
          { label: "本地 AI 状态检测", value: localRuntimeReady ? "已连接" : "未就绪", hint: localRuntimeReady ? "本地运行时可用" : "点击一键检测查看本机状态", icon: Cpu, active: localRuntimeReady },
          { label: "语义检索状态", value: embeddingModelName !== "未配置" ? "已配置" : "待配置", hint: embeddingModelName !== "未配置" ? embeddingModelName : "可在模型配置中选择向量模型", icon: ScanSearch, active: embeddingModelName !== "未配置" },
          { label: "向量库状态", value: localRuntimeReady ? "可初始化" : "等待本地 AI", hint: "首次使用时会按需初始化索引", icon: ShieldCheck, active: localRuntimeReady },
          { label: "文本模型", value: textModelName, hint: "摘要、标签、整理建议", icon: Sparkles, active: textModelName !== "未配置" },
          { label: "OCR 状态", value: visionModelName !== "未配置" ? "可选增强" : "未启用", hint: "当前版本未内置离线 OCR 包", icon: Eye, active: visionModelName !== "未配置" },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="flex h-[72px] min-w-0 flex-col justify-center border-b border-r border-slate-100 px-4">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <Icon className={`h-3.5 w-3.5 ${item.active ? "text-emerald-600" : "text-slate-400"}`} />
                {item.label}
              </div>
              <p className="mt-1 truncate text-[13px] font-semibold text-slate-900">{item.value}</p>
              <p className="mt-0.5 truncate text-xs text-slate-400">{item.hint}</p>
            </div>
          );
        })}
        <div className="flex h-[72px] flex-col justify-center gap-1.5 border-b border-r border-slate-100 px-3">
          <Button onClick={onDetect} variant="outline" size="sm" className="h-7 w-full px-2 text-xs">
            <ScanSearch className="mr-1 h-3.5 w-3.5" />
            一键检测
          </Button>
          <Button
            onClick={onApplyRecommendation}
            size="sm"
            className="h-7 w-full bg-slate-900 px-2 text-xs text-white hover:bg-slate-800"
          >
            <ShieldCheck className="mr-1 h-3.5 w-3.5" />
            应用推荐
          </Button>
        </div>
      </div>
      <div className="border-t border-slate-100 bg-slate-50 px-4 py-3 text-xs leading-5 text-slate-500">
        首次初始化提示：本地 AI 增强版首次启动或首次建立语义索引时可能较慢；OCR 状态当前为“未启用 / 可选增强”，完整离线 OCR 将通过增强包提供。
      </div>
    </section>
  );
}
