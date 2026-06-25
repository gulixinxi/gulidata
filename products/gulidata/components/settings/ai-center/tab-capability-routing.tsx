"use client";

import { FileText, Image, FolderCheck, Database, Search, Edit2, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SectionCard } from "@/components/system/section-card";
import type { AiProviderConfig, AiRoutingConfig } from "@/lib/settings";

interface TabCapabilityRoutingProps {
  aiRouting: AiRoutingConfig;
  aiProviders: AiProviderConfig[];
}

const BUSINESS_CAPABILITIES = [
  { key: "text", routingKey: "text_model_id", label: "文章写作与总结", scene: "方案生成、报告撰写、文档总结", icon: FileText, recommended: "DeepSeek / GPT-4o", reason: "擅长长文本生成和结构化输出" },
  { key: "vision", routingKey: "vision_model_id", label: "图片理解与 OCR", scene: "票据识别、截图解析、图片分类", icon: Image, recommended: "Qwen-VL / GPT-4o", reason: "高精度文字识别和多模态理解" },
  { key: "text", routingKey: "text_model_id", label: "客户方案生成", scene: "营销文案、提案、投标文件", icon: MessageSquare, recommended: "DeepSeek / Qwen", reason: "创意输出能力强，成本适中" },
  { key: "video", routingKey: "video_model_id", label: "资料分类与标签", scene: "文件自动归类、标签生成", icon: FolderCheck, recommended: "支持多模态的模型", reason: "自动识别文件类型和主题" },
  { key: "embedding", routingKey: "embedding_model_id", label: "知识库检索", scene: "语义搜索、问答、内容推荐", icon: Database, recommended: "本地向量模型", reason: "保障数据隐私，支持离线检索" },
  { key: "embedding", routingKey: "embedding_model_id", label: "相似内容发现", scene: "查重、版本对比、相关推荐", icon: Search, recommended: "本地向量模型", reason: "快速匹配相似文档和内容" },
] satisfies Array<{
  key: string;
  routingKey: keyof Pick<AiRoutingConfig, "text_model_id" | "vision_model_id" | "embedding_model_id" | "video_model_id">;
  label: string;
  scene: string;
  icon: typeof FileText;
  recommended: string;
  reason: string;
}>;

export function TabCapabilityRouting({ aiRouting, aiProviders }: TabCapabilityRoutingProps) {
  const getProviderForRouting = (routingKey: string) => {
    const id = aiRouting[routingKey as keyof Pick<AiRoutingConfig, "text_model_id" | "vision_model_id" | "embedding_model_id" | "video_model_id">];
    return aiProviders.find(p => p.id === id);
  };
  return (
    <div className="flex flex-col gap-4">
      <SectionCard title="能力路由" description="将 AI 能力映射到实际业务场景">
        <div className="space-y-4">
          {BUSINESS_CAPABILITIES.map((cap) => {
            const provider = getProviderForRouting(cap.routingKey);
            const Icon = cap.icon;
            return (
              <div key={cap.label} className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-start gap-4">
                  <div className="rounded-xl bg-slate-100 p-3"><Icon className="h-5 w-5 text-slate-600" /></div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900">{cap.label}</span>
                      <Button variant="ghost" size="sm" className="rounded-xl"><Edit2 className="mr-1 h-3 w-3" />修改</Button>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{cap.scene}</p>
                    <div className="mt-3 flex items-center gap-4">
                      <div className="flex-1 min-w-0"><span className="text-xs text-slate-400">当前模型</span><p className="text-sm font-medium text-slate-900 truncate">{provider?.display_name || provider?.name || "未配置"}</p></div>
                      <div className="flex-1 min-w-0"><span className="text-xs text-slate-400">推荐</span><p className="text-sm text-slate-600">{cap.recommended}</p></div>
                      <div className="flex-1 min-w-0"><span className="text-xs text-slate-400">推荐原因</span><p className="text-xs text-slate-500">{cap.reason}</p></div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </SectionCard>
    </div>
  );
}
