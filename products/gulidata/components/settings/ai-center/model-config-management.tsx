"use client";

import { useRef, useState } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  Check,
  Cloud,
  Edit2,
  Eye,
  EyeOff,
  Loader2,
  MoreHorizontal,
  Plus,
  Power,
  Save,
  Star,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useUpdateSettings } from "@/lib/api/settings";
import type { AiCapability, AiProviderConfig, AiRoutingConfig, SettingsBundle } from "@/lib/settings";

const CLOUD_MODELS = [
  { id: "deepseek-chat", name: "DeepSeek Chat", provider: "DeepSeek", providerId: "deepseek", uses: "中文资料整理、批量分类、标签生成", price: "低", speed: "快", capabilities: ["text"] as AiCapability[], recommended: true },
  { id: "qwen-plus", name: "通义千问 Plus", provider: "阿里云", providerId: "aliyun", uses: "办公资料、企业采购、通用问答", price: "低", speed: "快", capabilities: ["text"] as AiCapability[], recommended: false },
  { id: "gpt-4.1-mini", name: "GPT-4.1 Mini", provider: "OpenAI", providerId: "openai", uses: "普通文档整理、批量摘要、轻量问答", price: "低", speed: "快", capabilities: ["text"] as AiCapability[], recommended: false },
  { id: "gpt-4o", name: "GPT-4o", provider: "OpenAI", providerId: "openai", uses: "复杂分析、图片理解、OCR、长文处理", price: "中高", speed: "中等", capabilities: ["text", "vision"] as AiCapability[], recommended: false },
  { id: "gpt-4.1", name: "GPT-4.1", provider: "OpenAI", providerId: "openai", uses: "合同分析、复杂资料整理、企业知识库", price: "中高", speed: "中等", capabilities: ["text", "vision"] as AiCapability[], recommended: false },
  { id: "claude-3.5-sonnet", name: "Claude 3.5 Sonnet", provider: "Anthropic", providerId: "anthropic", uses: "长文、报告、法律合同、研究资料", price: "中高", speed: "中等", capabilities: ["text", "vision"] as AiCapability[], recommended: false },
];

// System preset model IDs - templates that can be added but not deleted
const SYSTEM_PRESET_IDS = new Set(["gpt-4.1-mini", "gpt-4.1", "claude-3.5-sonnet", "deepseek-chat", "qwen-plus", "gpt-4o"]);

const CAPABILITY_LABELS: Record<AiCapability, string> = {
  text: "文本",
  vision: "视觉",
  video: "视频",
  embedding: "向量",
};

const USAGE_LABELS: Record<AiCapability, string[]> = {
  text: ["写作", "总结", "分析", "内容分类"],
  vision: ["图片理解", "OCR"],
  video: ["视频理解"],
  embedding: ["向量检索"],
};

const ROUTING_MODEL_KEYS = [
  "text_model_id",
  "vision_model_id",
  "video_model_id",
  "embedding_model_id",
] as const satisfies Array<keyof Pick<AiRoutingConfig, "text_model_id" | "vision_model_id" | "video_model_id" | "embedding_model_id">>;

function modelType(provider: AiProviderConfig) {
  return provider.capabilities.map((capability) => CAPABILITY_LABELS[capability]).join("+") || "未分类";
}

function modelUses(provider: AiProviderConfig) {
  return Array.from(new Set(provider.capabilities.flatMap((capability) => USAGE_LABELS[capability]))).slice(0, 4);
}

function isLocal(provider: AiProviderConfig) {
  return provider.provider === "local" || provider.base_url?.includes("127.0.0.1") || provider.base_url?.includes("localhost");
}

export function ModelConfigManagement({ settings, serviceAvailable = true }: { settings: SettingsBundle; serviceAvailable?: boolean }) {
  const updateSettings = useUpdateSettings();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showApiKey, setShowApiKey] = useState<Record<string, boolean>>({});
  const [drafts, setDrafts] = useState<Record<string, AiProviderConfig>>({});
  const [message, setMessage] = useState("模型配置修改后会保存到当前工作空间。");
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const pendingActionRef = useRef<string | null>(null);
  const providers = settings.system_config.ai_providers || [];
  const routing = settings.system_config.ai_routing;

  // Build a map of capability -> default provider id
  const capabilityDefaultMap: Record<string, string> = {
    text: routing.text_model_id,
    vision: routing.vision_model_id,
    video: routing.video_model_id,
    embedding: routing.embedding_model_id,
  };

  // Check if THIS provider is the default for a specific capability
  function isProviderDefaultFor(provider: AiProviderConfig, capability: string): boolean {
    return capabilityDefaultMap[capability] === provider.id;
  }

  function beginAction(actionId: string) {
    if (pendingActionRef.current) return false;
    pendingActionRef.current = actionId;
    setPendingAction(actionId);
    return true;
  }

  function endAction(actionId: string) {
    if (pendingActionRef.current !== actionId) return;
    pendingActionRef.current = null;
    setPendingAction(null);
  }

  async function saveSystemConfig(nextProviders: AiProviderConfig[], nextRouting = routing, successMessage: string) {
    if (!serviceAvailable) {
      setMessage("设置服务未连接，暂时不能添加、保存或管理模型。请先启动本地测试入口或 PC 客户端。");
      return false;
    }

    try {
      await updateSettings.mutateAsync({
        system_config: {
          ...settings.system_config,
          ai_providers: nextProviders,
          ai_routing: nextRouting,
        },
      });
      setMessage(successMessage);
      return true;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "模型配置保存失败。");
      return false;
    }
  }

  async function addCloudModel(model: typeof CLOUD_MODELS[number]) {
    const actionId = `add-cloud-${model.id}`;
    if (!beginAction(actionId)) return;
    const existing = providers.find((provider) => provider.model === model.id);
    if (existing) {
      setEditingId(existing.id);
      setMessage(`${model.name} 已在配置列表中。`);
      endAction(actionId);
      return;
    }
    const provider: AiProviderConfig = {
      id: `cloud-${model.id}`,
      name: model.name,
      display_name: model.name,
      provider: model.providerId,
      base_url: "",
      model: model.id,
      api_key: null,
      has_api_key: false,
      enabled: true,
      capabilities: model.capabilities,
      weight: 1,
    };
    setDrafts((current) => ({ ...current, [provider.id]: provider }));
    setEditingId(provider.id);
    try {
      await saveSystemConfig([...providers, provider], routing, `${model.name} 已添加，请补充 API Key。`);
    } finally {
      endAction(actionId);
    }
  }

  async function addCustomModel() {
    const actionId = "add-custom";
    if (!beginAction(actionId)) return;
    const id = `custom-${Date.now()}`;
    const provider: AiProviderConfig = {
      id,
      name: "新模型",
      display_name: "新模型",
      provider: "custom",
      base_url: "",
      model: "",
      api_key: null,
      has_api_key: false,
      enabled: false,
      capabilities: ["text"],
      weight: 1,
    };
    setDrafts((current) => ({ ...current, [id]: provider }));
    setEditingId(id);
    try {
      await saveSystemConfig([...providers, provider], routing, "已添加新模型，请完善配置。");
    } finally {
      endAction(actionId);
    }
  }

  async function setDefault(provider: AiProviderConfig) {
    const actionId = `default-${provider.id}`;
    if (!beginAction(actionId)) return;
    const nextRouting = { ...routing };
    provider.capabilities.forEach((capability) => {
      if (capability === "text") nextRouting.text_model_id = provider.id;
      if (capability === "vision") nextRouting.vision_model_id = provider.id;
      if (capability === "video") nextRouting.video_model_id = provider.id;
      if (capability === "embedding") nextRouting.embedding_model_id = provider.id;
    });
    try {
      await saveSystemConfig(providers, nextRouting, `${provider.display_name || provider.name} 已设为默认模型。`);
    } finally {
      endAction(actionId);
    }
  }

  async function toggleEnabled(provider: AiProviderConfig) {
    const actionId = `toggle-${provider.id}`;
    if (!beginAction(actionId)) return;
    const next = providers.map((item) => item.id === provider.id ? { ...item, enabled: !item.enabled } : item);
    try {
      await saveSystemConfig(next, routing, `${provider.display_name || provider.name} 已${provider.enabled ? "停用" : "启用"}。`);
    } finally {
      endAction(actionId);
    }
  }

  async function removeProvider(provider: AiProviderConfig) {
    const actionId = `remove-${provider.id}`;
    if (!beginAction(actionId)) return;
    const next = providers.filter((item) => item.id !== provider.id);
    const nextRouting = { ...routing };
    // Clear routing if removed model was the default
    ROUTING_MODEL_KEYS.forEach((routingKey) => {
      if (nextRouting[routingKey] === provider.id) {
        nextRouting[routingKey] = "";
      }
    });
    try {
      await saveSystemConfig(next, nextRouting, `${provider.display_name || provider.name} 已移除。`);
    } finally {
      endAction(actionId);
    }
  }

  async function saveDraft(provider: AiProviderConfig) {
    const actionId = `save-${provider.id}`;
    if (!beginAction(actionId)) return;
    const draft = drafts[provider.id] || provider;
    const next = providers.map((item) => item.id === provider.id ? draft : item);
    try {
      const saved = await saveSystemConfig(next, routing, `${draft.display_name || draft.name} 配置已保存。`);
      if (saved) setEditingId(null);
    } finally {
      endAction(actionId);
    }
  }

  function updateDraft(provider: AiProviderConfig, patch: Partial<AiProviderConfig>) {
    setDrafts((current) => ({ ...current, [provider.id]: { ...(current[provider.id] || provider), ...patch } }));
  }

  return (
    <div className="flex flex-col gap-3">
      <section className="flex min-h-[78px] flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-950">模型配置</h1>
          <p className="mt-1 text-sm text-slate-500">管理云端模型、本地模型和默认调用策略。</p>
        </div>
        <Button size="sm" onClick={() => void addCustomModel()} disabled={!serviceAvailable || pendingAction === "add-custom"} className="bg-slate-900 text-white hover:bg-slate-800">
          {pendingAction === "add-custom" ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Plus className="mr-1.5 h-4 w-4" />}添加模型
        </Button>
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">云端模型库</h2>
            <p className="mt-0.5 text-xs text-slate-500">选择常用云端模型并补充接入凭据</p>
          </div>
          <span className="text-xs text-slate-400">{CLOUD_MODELS.length} 个预置模型</span>
        </div>
        <div className="grid gap-2 p-3 md:grid-cols-2 xl:grid-cols-3">
          {CLOUD_MODELS.map((model) => {
            const provider = providers.find((p) => p.model === model.id);
            const isConfigured = provider && provider.has_api_key;
            const isAdded = Boolean(provider);

            return (
              <div key={model.id} className="flex min-h-[104px] flex-col justify-between rounded-lg border border-slate-200 bg-slate-50/40 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Cloud className="h-4 w-4 text-blue-600" />
                      <p className="truncate text-sm font-semibold text-slate-900">{model.name}</p>
                      {model.recommended && <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-700">推荐</span>}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{model.provider} · {model.uses}</p>
                  </div>
                  {isConfigured && <Check className="h-4 w-4 shrink-0 text-emerald-600" />}
                </div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <div className="flex gap-1.5">
                    <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-xs text-emerald-700">价格 {model.price}</span>
                    <span className="rounded bg-blue-50 px-1.5 py-0.5 text-xs text-blue-700">速度 {model.speed}</span>
                  </div>
                  {!isAdded && (
                    <Button variant="outline" size="sm" disabled={!serviceAvailable || pendingAction === `add-cloud-${model.id}`} onClick={() => void addCloudModel(model)} className="h-7 px-2 text-xs">
                      {pendingAction === `add-cloud-${model.id}` ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : null}
                      添加
                    </Button>
                  )}
                  {isAdded && !isConfigured && provider && (
                    <Button variant="ghost" size="sm" onClick={() => setEditingId(provider.id)} className="h-7 px-2 text-xs text-amber-600">
                      待配置
                    </Button>
                  )}
                  {isAdded && isConfigured && provider && (
                    <Button variant="ghost" size="sm" onClick={() => setEditingId(provider.id)} className="h-7 px-2 text-xs">
                      管理
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
          <h2 className="text-sm font-semibold text-slate-900">已配置模型</h2>
          <span className="text-xs text-slate-400">{providers.length} 个模型</span>
        </div>
        <div className="overflow-x-auto">
          <div className="min-w-[980px]">
            <div className="grid grid-cols-[220px_90px_90px_minmax(220px,1fr)_115px_200px] gap-3 border-b border-slate-200 bg-slate-50/70 px-4 py-2 text-xs font-medium text-slate-500">
              <span>模型名称</span><span>类型</span><span>来源</span><span>用途</span><span>状态</span><span className="text-right">操作</span>
            </div>
            <div className="divide-y divide-slate-100">
              {providers.map((provider) => {
                const local = isLocal(provider);
                const draft = drafts[provider.id] || provider;
                return (
                  <div key={provider.id}>
                    <div className="grid min-h-[64px] grid-cols-[220px_90px_90px_minmax(220px,1fr)_115px_200px] items-center gap-3 px-4 py-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">{provider.display_name || provider.name}</p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">{provider.model || "模型标识未填写"}</p>
                      </div>
                      <span className="text-xs text-slate-600">{modelType(provider)}</span>
                      <span className={`w-fit rounded px-1.5 py-0.5 text-xs font-medium ${local ? "bg-emerald-50 text-emerald-700" : "bg-violet-50 text-violet-700"}`}>{local ? "本地" : "云端"}</span>
                      <div className="flex min-w-0 flex-wrap gap-1">
                        {modelUses(provider).map((usage) => <span key={usage} className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">{usage}</span>)}
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {provider.capabilities.some((cap) => isProviderDefaultFor(provider, cap)) && (
                          <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-xs font-medium text-emerald-700">默认</span>
                        )}
                        <span className={`rounded px-1.5 py-0.5 text-xs font-medium ${provider.enabled ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{provider.enabled ? "已启用" : "未启用"}</span>
                      </div>
                      <div className="flex justify-end gap-1.5">
                        <Button variant="outline" size="sm" onClick={() => setEditingId(editingId === provider.id ? null : provider.id)} className="h-7 px-2 text-xs">
                          <Edit2 className="mr-1 h-3 w-3" />编辑
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={!serviceAvailable || provider.capabilities.some((cap) => isProviderDefaultFor(provider, cap)) || pendingAction === `default-${provider.id}`}
                          onClick={() => void setDefault(provider)}
                          className="h-7 px-2 text-xs"
                        >
                          {pendingAction === `default-${provider.id}` ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : <Star className="mr-1 h-3 w-3" />}
                          {provider.capabilities.some((cap) => isProviderDefaultFor(provider, cap)) ? "当前默认" : "设为默认"}
                        </Button>
                        <DropdownMenu.Root>
                          <DropdownMenu.Trigger asChild>
                            <Button variant="ghost" size="icon" className="h-7 w-7" title="更多操作"><MoreHorizontal className="h-4 w-4" /></Button>
                          </DropdownMenu.Trigger>
                          <DropdownMenu.Portal>
                            <DropdownMenu.Content align="end" sideOffset={4} className="z-50 min-w-32 rounded-lg border border-slate-200 bg-white p-1 shadow-lg">
                              <DropdownMenu.Item disabled={!serviceAvailable || pendingAction === `toggle-${provider.id}`} onSelect={() => void toggleEnabled(provider)} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-xs text-slate-700 outline-none hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-400">
                                <Power className="h-3.5 w-3.5" />{provider.enabled ? "停用模型" : "启用模型"}
                              </DropdownMenu.Item>
                              <DropdownMenu.Separator className="my-1 h-px bg-slate-100" />
                              {SYSTEM_PRESET_IDS.has(provider.model) ? (
                                <DropdownMenu.Item disabled className="flex cursor-not-allowed items-center gap-2 rounded px-2 py-1.5 text-xs text-slate-400 outline-none">
                                  <Trash2 className="h-3.5 w-3.5" />系统预设不可删除
                                </DropdownMenu.Item>
                              ) : local ? (
                                <DropdownMenu.Item disabled={!serviceAvailable || pendingAction === `remove-${provider.id}`} onSelect={() => void removeProvider(provider)} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-xs text-slate-700 outline-none hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-400">
                                  <Trash2 className="h-3.5 w-3.5" />移除配置
                                </DropdownMenu.Item>
                              ) : (
                                <DropdownMenu.Item disabled={!serviceAvailable || pendingAction === `remove-${provider.id}`} onSelect={() => void removeProvider(provider)} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-xs text-red-600 outline-none hover:bg-red-50 disabled:cursor-not-allowed disabled:text-slate-400">
                                  <Trash2 className="h-3.5 w-3.5" />删除模型
                                </DropdownMenu.Item>
                              )}
                            </DropdownMenu.Content>
                          </DropdownMenu.Portal>
                        </DropdownMenu.Root>
                      </div>
                    </div>
                    {editingId === provider.id && (
                      <div className="grid grid-cols-[1fr_1fr_1.2fr_1.2fr_auto] items-end gap-3 border-t border-slate-100 bg-slate-50/70 px-4 py-3">
                        <label className="text-xs text-slate-500">显示名称<Input value={draft.display_name || draft.name} onChange={(event) => updateDraft(provider, { display_name: event.target.value })} className="mt-1 h-8 bg-white text-xs" /></label>
                        <label className="text-xs text-slate-500">模型标识<Input value={draft.model} onChange={(event) => updateDraft(provider, { model: event.target.value })} className="mt-1 h-8 bg-white text-xs" /></label>
                        <label className="text-xs text-slate-500">Base URL<Input value={draft.base_url} onChange={(event) => updateDraft(provider, { base_url: event.target.value })} className="mt-1 h-8 bg-white text-xs" /></label>
                        <label className="text-xs text-slate-500">
                          API Key
                          <div className="relative mt-1">
                            <Input type={showApiKey[provider.id] ? "text" : "password"} value={draft.api_key || ""} onChange={(event) => updateDraft(provider, { api_key: event.target.value })} placeholder={provider.has_api_key ? "已保存，留空则不修改" : "请输入 API Key"} className="h-8 bg-white pr-8 text-xs" />
                            <button type="button" onClick={() => setShowApiKey((current) => ({ ...current, [provider.id]: !current[provider.id] }))} className="absolute right-2 top-2 text-slate-400">
                              {showApiKey[provider.id] ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                            </button>
                          </div>
                        </label>
                        <Button size="sm" onClick={() => void saveDraft(provider)} disabled={!serviceAvailable || pendingAction === `save-${provider.id}`} className="h-8 bg-slate-900 text-white hover:bg-slate-800">
                          {pendingAction === `save-${provider.id}` ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Save className="mr-1 h-3.5 w-3.5" />}保存
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        <div className="border-t border-slate-100 bg-slate-50/60 px-3 py-1.5 text-xs text-slate-500">
          {serviceAvailable ? message : "设置服务未连接，当前仅展示默认配置，暂时不能添加、保存或管理模型。"}
        </div>
      </section>
    </div>
  );
}
