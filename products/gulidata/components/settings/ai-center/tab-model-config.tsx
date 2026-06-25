"use client";

import { useState } from "react";
import { ChevronDown, Edit2, Eye, EyeOff, Plus, Check, Cpu, Cloud, Settings, Sparkles, Shield, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SectionCard } from "@/components/system/section-card";
import { useModelRuntimeStatus, useModelRecommendation, useResourceProfile } from "@/lib/api/settings";
import type { AiProviderConfig, AiCapability } from "@/lib/settings";

interface TabModelConfigProps {
  aiProviders: AiProviderConfig[];
  aiRouting: { text_model_id: string; vision_model_id: string; embedding_model_id: string; video_model_id: string; };
  _onUpdateProviders: (_providers: AiProviderConfig[]) => void;
}

// 本地模型预制数据 (来自 model_recommender.py)
const LOCAL_MODEL_PRESETS = [
  { id: "qwen2.5:0.5b", name: "Qwen2.5 0.5B", sizeGB: 0.4, minVramGB: 0, diskRequiredGB: 2, tags: ["轻量", "CPU可用", "分类", "文件命名"], description: "超轻量模型，CPU即可运行" },
  { id: "qwen2.5:1.5b", name: "Qwen2.5 1.5B", sizeGB: 1, minVramGB: 0, diskRequiredGB: 3, tags: ["轻量", "CPU可用", "摘要", "分类"], description: "轻量级，中文友好" },
  { id: "qwen2.5:3b", name: "Qwen2.5 3B", sizeGB: 1.9, minVramGB: 4, diskRequiredGB: 5, tags: ["中文友好", "分类", "摘要", "标签"], description: "中等配置，适合大多数设备" },
  { id: "qwen2.5:7b", name: "Qwen2.5 7B", sizeGB: 4.7, minVramGB: 6, diskRequiredGB: 8, tags: ["中文强", "长文本", "摘要", "分类"], description: "需要独立显卡，中文能力强" },
  { id: "gemma3:4b", name: "Gemma 3 4B", sizeGB: 3.3, minVramGB: 6, diskRequiredGB: 6, tags: ["多语言", "轻量", "摘要", "分类"], description: "多语言支持，Google开源" },
  { id: "llama3.1:8b", name: "Llama 3.1 8B", sizeGB: 4.8, minVramGB: 10, diskRequiredGB: 10, tags: ["通用", "推理", "英文强", "问答"], description: "Meta开源，英文能力强" },
  { id: "qwen3:8b", name: "Qwen3 8B", sizeGB: 5.2, minVramGB: 10, diskRequiredGB: 10, tags: ["中文强", "推理", "摘要", "问答"], description: "通义千问新一代模型，中文能力强" },
];

// 云端模型预制数据
const CLOUD_MODEL_PRESETS = [
  { id: "gpt-4.1-mini", name: "GPT-4.1 Mini", provider: "OpenAI", priceLevel: "低", speed: "快", quality: "较好", scenarios: "普通文件整理、批量摘要、轻量问答" },
  { id: "gpt-4.1", name: "GPT-4.1", provider: "OpenAI", priceLevel: "中高", speed: "中等", quality: "优秀", scenarios: "合同分析、复杂资料整理、企业知识库" },
  { id: "claude-3.5-sonnet", name: "Claude 3.5 Sonnet", provider: "Anthropic", priceLevel: "中高", speed: "中等", quality: "优秀", scenarios: "长文档、报告、法律合同、研究资料" },
  { id: "deepseek-chat", name: "DeepSeek Chat", provider: "DeepSeek", priceLevel: "低", speed: "快", quality: "较好", scenarios: "中文资料整理、批量分类、标签生成" },
  { id: "qwen-plus", name: "通义千问 Plus", provider: "阿里云", priceLevel: "低", speed: "快", quality: "较好", scenarios: "国内客户、中文办公资料、企业采购" },
];

function getModelSummary(provider: AiProviderConfig) {
  const usageMap: Record<string, string> = {
    text: "写作、总结、分析",
    vision: "图片理解、OCR",
    video: "视频分类",
    embedding: "向量检索",
  };
  const caps = provider.capabilities.map(c => usageMap[c] || c).join("、");
  return caps || "未指定用途";
}

function ModelCard({ model, isRecommended, isConfigured, type, onAdd }: {
  model: typeof LOCAL_MODEL_PRESETS[0] | typeof CLOUD_MODEL_PRESETS[0];
  isRecommended: boolean;
  isConfigured: boolean;
  type: "local" | "cloud";
  onAdd: () => void;
}) {
  const iconClass = type === "local" ? "text-emerald-600 bg-emerald-100" : "text-blue-600 bg-blue-100";
  const borderClass = isRecommended ? "border-emerald-300 bg-emerald-50" : isConfigured ? "border-blue-200 bg-blue-50" : "border-slate-200 bg-white";

  return (
    <div className={"rounded-xl border p-3 transition-all " + borderClass}>
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-2">
          <div className={"rounded-lg p-1.5 " + iconClass}>
            {type === "local" ? <Cpu className="h-3.5 w-3.5" /> : <Cloud className="h-3.5 w-3.5" />}
          </div>
          <span className="text-sm font-medium text-slate-900">{(model as typeof LOCAL_MODEL_PRESETS[0]).name || (model as typeof CLOUD_MODEL_PRESETS[0]).name}</span>
        </div>
        <div className="flex items-center gap-1">
          {isRecommended && <span className="rounded bg-emerald-200 px-1.5 py-0.5 text-xs text-emerald-700">推荐</span>}
          {isConfigured && <Check className="h-4 w-4 text-blue-600" />}
        </div>
      </div>
      <p className="text-xs text-slate-500 mb-2">{(model as typeof LOCAL_MODEL_PRESETS[0]).description || `${(model as typeof CLOUD_MODEL_PRESETS[0]).provider} · ${(model as typeof CLOUD_MODEL_PRESETS[0]).scenarios}`}</p>
      <div className="flex items-center justify-between">
        <span className="text-xs text-slate-400">
          {type === "local"
            ? `需要 ${(model as typeof LOCAL_MODEL_PRESETS[0]).minVramGB}GB显存 / ${(model as typeof LOCAL_MODEL_PRESETS[0]).sizeGB}GB`
            : `价格: ${(model as typeof CLOUD_MODEL_PRESETS[0]).priceLevel} · 速度: ${(model as typeof CLOUD_MODEL_PRESETS[0]).speed}`
          }
        </span>
        {!isConfigured && (
          <Button size="sm" variant="outline" className="h-6 text-xs rounded-lg" onClick={onAdd}>添加</Button>
        )}
      </div>
    </div>
  );
}

export function TabModelConfig({ aiProviders, aiRouting }: TabModelConfigProps) {
  const [filter, setFilter] = useState<"all" | AiCapability>("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showApiKey, setShowApiKey] = useState<Record<string, boolean>>({});
  const { data: runtimeStatus } = useModelRuntimeStatus();
  const { data: modelRec } = useModelRecommendation();
  const { data: resourceProfile } = useResourceProfile();

  const filteredProviders = filter === "all"
    ? aiProviders
    : aiProviders.filter(p => p.capabilities.includes(filter as AiCapability));

  const isDefault = (provider: AiProviderConfig) =>
    provider.id === aiRouting.text_model_id ||
    provider.id === aiRouting.vision_model_id ||
    provider.id === aiRouting.embedding_model_id ||
    provider.id === aiRouting.video_model_id;

  const detectedModels = runtimeStatus?.local?.detected_models || [];

  // 获取设备等级和推荐模型
  const deviceLevel = modelRec?.deviceLevel || "cpu_only";
  const recommendedMode = modelRec?.recommendedMode || "local_first";
  const recommendedLocalModels = modelRec?.localModels || [];
  const recommendedCloudModels = modelRec?.cloudModels || [];
  const recommendationReason = modelRec?.reason || "";

  // 计算设备信息显示
  const gpuInfo = resourceProfile?.gpu;
  const memoryInfo = resourceProfile?.memory;
  const diskInfo = resourceProfile?.disk;

  return (
    <div className="flex flex-col gap-4">
      {/* 设备概览 Section */}
      <SectionCard title="设备概况" description="根据您的硬件配置智能推荐模型">
        <div className="grid gap-4 md:grid-cols-4">
          <div className="flex items-center gap-3 rounded-lg border border-slate-100 bg-slate-50/50 p-3">
            <div className={"rounded-lg p-2 " + (gpuInfo?.present ? "bg-emerald-100" : "bg-slate-100")}>
              <Cpu className={"h-4 w-4 " + (gpuInfo?.present ? "text-emerald-600" : "text-slate-400")} />
            </div>
            <div>
              <p className="text-xs text-slate-500">GPU</p>
              <p className={"text-sm font-medium " + (gpuInfo?.present ? "text-emerald-700" : "text-slate-500")}>
                {gpuInfo?.present ? `${gpuInfo.name} (${gpuInfo.memoryGB}GB)` : "无独立GPU"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-lg border border-slate-100 bg-slate-50/50 p-3">
            <div className="rounded-lg bg-slate-100 p-2"><Settings className="h-4 w-4 text-slate-600" /></div>
            <div>
              <p className="text-xs text-slate-500">内存</p>
              <p className="text-sm font-medium text-slate-700">{memoryInfo?.totalGB?.toFixed(1) || 0}GB</p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-lg border border-slate-100 bg-slate-50/50 p-3">
            <div className="rounded-lg bg-slate-100 p-2"><Sparkles className="h-4 w-4 text-slate-600" /></div>
            <div>
              <p className="text-xs text-slate-500">磁盘空间</p>
              <p className="text-sm font-medium text-slate-700">{diskInfo?.freeGB?.toFixed(1) || 0}GB 可用</p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-lg border border-slate-100 bg-slate-50/50 p-3">
            <div className={"rounded-lg p-2 " + (recommendedMode === "local_first" ? "bg-emerald-100" : recommendedMode === "cloud_first" ? "bg-blue-100" : "bg-purple-100")}>
              <Zap className={"h-4 w-4 " + (recommendedMode === "local_first" ? "text-emerald-600" : recommendedMode === "cloud_first" ? "text-blue-600" : "text-purple-600")} />
            </div>
            <div>
              <p className="text-xs text-slate-500">设备等级</p>
              <p className="text-sm font-medium text-slate-700 capitalize">{deviceLevel.replace("_", " ")}</p>
            </div>
          </div>
        </div>

        {/* 推荐理由 */}
        {recommendationReason && (
          <div className="mt-3 rounded-lg bg-slate-50 p-3">
            <div className="flex items-center gap-2 mb-1">
              <Shield className="h-3.5 w-3.5 text-slate-500" />
              <span className="text-xs font-medium text-slate-600">推荐理由</span>
            </div>
            <p className="text-xs text-slate-600">{recommendationReason}</p>
          </div>
        )}
      </SectionCard>

      {/* 智能推荐 Section */}
      <SectionCard title="智能推荐" description={`基于 ${deviceLevel.replace("_", " ")} 设备等级的推荐方案`}>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
            <div className="flex items-center gap-2 mb-3">
              <div className="rounded-lg bg-emerald-100 p-2"><Cpu className="h-4 w-4 text-emerald-600" /></div>
              <span className="text-sm font-medium text-emerald-900">本地模型</span>
              <span className="rounded bg-emerald-200 px-2 py-0.5 text-xs text-emerald-700 ml-auto">{recommendedLocalModels.length} 个可选</span>
            </div>
            <div className="space-y-2">
              {recommendedLocalModels.length > 0 ? (
                <>
                  <p className="text-xs text-emerald-600 mb-2">推荐模型（按匹配度排序）：</p>
                  {recommendedLocalModels.slice(0, 4).map(modelId => {
                    const preset = LOCAL_MODEL_PRESETS.find(m => m.id === modelId);
                    if (!preset) return null;
                    const isInstalled = detectedModels.includes(modelId);
                    return (
                      <div key={modelId} className="flex items-center justify-between rounded-lg bg-white p-2">
                        <div>
                          <span className="text-sm text-emerald-800">{preset.name}</span>
                          <span className="text-xs text-emerald-600 ml-2">{preset.tags.slice(0, 2).join("、")}</span>
                        </div>
                        {isInstalled ? (
                          <span className="text-xs text-emerald-600 bg-emerald-100 px-2 py-0.5 rounded">已安装</span>
                        ) : (
                          <Button size="sm" variant="outline" className="h-6 text-xs rounded-lg border-emerald-300 text-emerald-700 hover:bg-emerald-100" onClick={() => alert("安装功能需要后端支持")}>安装</Button>
                        )}
                      </div>
                    );
                  })}
                </>
              ) : (
                <p className="text-xs text-emerald-700">磁盘空间不足，无法推荐本地模型</p>
              )}
            </div>
          </div>
          <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
            <div className="flex items-center gap-2 mb-3">
              <div className="rounded-lg bg-blue-100 p-2"><Cloud className="h-4 w-4 text-blue-600" /></div>
              <span className="text-sm font-medium text-blue-900">云端模型</span>
              <span className="rounded bg-blue-200 px-2 py-0.5 text-xs text-blue-700 ml-auto">{recommendedCloudModels.length} 个可选</span>
            </div>
            <div className="space-y-2">
              {recommendedCloudModels.length > 0 ? (
                <>
                  <p className="text-xs text-blue-600 mb-2">推荐模型（按性价比排序）：</p>
                  {recommendedCloudModels.slice(0, 4).map(modelId => {
                    const preset = CLOUD_MODEL_PRESETS.find(m => m.id === modelId);
                    if (!preset) return null;
                    const isConfigured = aiProviders.some(p => p.model === modelId);
                    return (
                      <div key={modelId} className="flex items-center justify-between rounded-lg bg-white p-2">
                        <div>
                          <span className="text-sm text-blue-800">{preset.name}</span>
                          <span className="text-xs text-blue-600 ml-2">{preset.priceLevel}价</span>
                        </div>
                        {isConfigured ? (
                          <span className="text-xs text-blue-600 bg-blue-100 px-2 py-0.5 rounded">已配置</span>
                        ) : (
                          <Button size="sm" variant="outline" className="h-6 text-xs rounded-lg border-blue-300 text-blue-700 hover:bg-blue-100" onClick={() => alert("添加云端模型需要配置 API Key")}>添加</Button>
                        )}
                      </div>
                    );
                  })}
                </>
              ) : (
                <p className="text-xs text-blue-700">网络状况不佳，暂不推荐云端模型</p>
              )}
            </div>
          </div>
        </div>
      </SectionCard>

      {/* 本地模型库 */}
      <SectionCard title="本地模型库" description="所有可用的本地模型预制">
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {LOCAL_MODEL_PRESETS.map((model) => {
            const isInstalled = detectedModels.includes(model.id);
            const isRecommended = recommendedLocalModels.includes(model.id);
            return (
              <ModelCard
                key={model.id}
                model={model}
                isRecommended={isRecommended}
                isConfigured={isInstalled}
                type="local"
                onAdd={() => alert("安装功能需要后端支持: " + model.id)}
              />
            );
          })}
        </div>
      </SectionCard>

      {/* 云端模型库 */}
      <SectionCard title="云端模型库" description="所有可用的云端模型预制">
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {CLOUD_MODEL_PRESETS.map((model) => {
            const isConfigured = aiProviders.some(p => p.model === model.id);
            const isRecommended = recommendedCloudModels.includes(model.id);
            return (
              <ModelCard
                key={model.id}
                model={model}
                isRecommended={isRecommended}
                isConfigured={isConfigured}
                type="cloud"
                onAdd={() => alert("添加云端模型需要配置 API Key: " + model.id)}
              />
            );
          })}
        </div>
      </SectionCard>

      {/* 已配置模型 */}
      <SectionCard title="已配置模型" description="管理您已添加的 AI 模型">
        <div className="flex items-center justify-between mb-4">
          <div className="flex gap-2">
            {(["all", "text", "vision", "embedding"] as const).map(f => (
              <Button key={f} onClick={() => setFilter(f)} variant={filter === f ? "default" : "outline"} size="sm" className={"rounded-xl " + (filter === f ? "bg-slate-900 text-white" : "bg-white border-slate-200")}>
                {f === "all" ? "全部" : f === "text" ? "文本" : f === "vision" ? "视觉" : "向量"}
              </Button>
            ))}
          </div>
          <Button size="sm" className="rounded-xl bg-blue-600 text-white hover:bg-blue-700"><Plus className="mr-2 h-4 w-4" />添加模型</Button>
        </div>

        <div className="space-y-3">
          {filteredProviders.length === 0 ? (
            <div className="text-center py-8 text-slate-500">
              <Sparkles className="h-12 w-12 mx-auto mb-3 text-slate-300" />
              <p>暂无可用模型</p>
              <p className="text-xs mt-1">点击上方按钮添加新的 AI 模型</p>
            </div>
          ) : filteredProviders.map(provider => (
            <div key={provider.id} className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900 truncate">{provider.display_name || provider.name}</span>
                    {isDefault(provider) && <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600">默认</span>}
                    {provider.enabled ? <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs text-emerald-700">已启用</span> : <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-500">已禁用</span>}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    <span>用途: {getModelSummary(provider)}</span>
                    <span className="mx-2">·</span>
                    <span>服务商: {provider.provider}</span>
                    <span className="mx-2">·</span>
                    <span>模型: {provider.model || "未指定"}</span>
                  </div>
                </div>
                <Button variant="ghost" size="icon" onClick={() => setEditingId(editingId === provider.id ? null : provider.id)} className="rounded-xl">
                  {editingId === provider.id ? <ChevronDown className="h-4 w-4" /> : <Edit2 className="h-4 w-4" />}
                </Button>
              </div>

              {editingId === provider.id && (
                <div className="mt-4 space-y-4 border-t border-slate-100 pt-4">
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-2"><label className="text-xs font-medium text-slate-500">显示名称</label><Input defaultValue={provider.display_name || provider.name} className="rounded-xl" /></div>
                    <div className="space-y-2"><label className="text-xs font-medium text-slate-500">模型标识</label><Input defaultValue={provider.model} className="rounded-xl" /></div>
                  </div>
                  <div className="space-y-2"><label className="text-xs font-medium text-slate-500">Base URL</label><Input defaultValue={provider.base_url} className="rounded-xl" /></div>
                  <div className="space-y-2">
                    <label className="flex items-center justify-between text-xs font-medium text-slate-500">
                      <span>API Key</span>
                      <Button variant="ghost" size="icon" onClick={() => setShowApiKey(prev => ({ ...prev, [provider.id]: !prev[provider.id] }))} className="h-6 w-6">
                        {showApiKey[provider.id] ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                      </Button>
                    </label>
                    <Input type={showApiKey[provider.id] ? "text" : "password"} defaultValue={provider.api_key || ""} placeholder={provider.has_api_key ? "已保存（不显示）" : "未设置"} className="rounded-xl" />
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}
