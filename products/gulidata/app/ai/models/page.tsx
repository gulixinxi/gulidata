"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Cloud, Cpu, KeyRound, Loader2, Plus, RefreshCcw, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { PageShell } from "@/components/system/page-shell";
import { StatCard } from "@/components/system/stat-card";
import {
  useModelRecommendation,
  useModelRuntimeStatus,
  useSettings,
  useUpdateSettings,
  useVerifyModelSetup,
} from "@/lib/api/settings";
import { defaultSettingsBundle, type AiProviderConfig, type SettingsBundle } from "@/lib/settings";

type Tab = "local" | "cloud";
type ScenarioKey = "category" | "summary" | "ocr" | "search";

const cloudProviders = [
  { provider: "openai", label: "OpenAI", model: "gpt-4o", baseUrl: "https://api.openai.com/v1" },
  { provider: "deepseek", label: "DeepSeek", model: "deepseek-chat", baseUrl: "https://api.deepseek.com" },
  { provider: "qwen", label: "通义千问", model: "qwen-plus", baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1" },
  { provider: "doubao", label: "豆包", model: "doubao-pro-32k", baseUrl: "" },
  { provider: "kimi", label: "Kimi", model: "moonshot-v1-8k", baseUrl: "https://api.moonshot.cn/v1" },
];

const scenarioConfigs: Array<{
  key: ScenarioKey;
  title: string;
  description: string;
  routingKey: keyof SettingsBundle["ai_routing"];
}> = [
  {
    key: "category",
    title: "分类模型",
    description: "用于 AI 分类、整理建议和规则生成。",
    routingKey: "text_model_id",
  },
  {
    key: "summary",
    title: "摘要模型",
    description: "用于文件摘要、知识提炼和报告生成。",
    routingKey: "text_model_id",
  },
  {
    key: "ocr",
    title: "OCR 辅助模型",
    description: "用于图片理解、扫描件纠错和视觉辅助。",
    routingKey: "vision_model_id",
  },
  {
    key: "search",
    title: "AI 搜索模型",
    description: "用于语义检索、问答和向量召回。",
    routingKey: "embedding_model_id",
  },
];

function providerTitle(provider: AiProviderConfig) {
  return provider.display_name || provider.name || provider.model || "未命名模型";
}

function normalizeSettings(settings?: SettingsBundle, fallback = false) {
  return settings || (fallback ? defaultSettingsBundle : undefined);
}

export default function ModelsPage() {
  const { data, isError } = useSettings();
  const settings = normalizeSettings(data, true) ?? defaultSettingsBundle;
  const settingsLoading = !data && !isError;
  const updateSettings = useUpdateSettings();
  const { data: runtimeStatus, refetch: refetchRuntime } = useModelRuntimeStatus();
  const { data: recommendation } = useModelRecommendation();
  const verifyModel = useVerifyModelSetup();
  const [activeTab, setActiveTab] = useState<Tab>("local");
  const [apiKeyDrafts, setApiKeyDrafts] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("AI 模型配置会保存到当前工作空间。");

  const providers = settings?.ai_providers || [];
  const localProviders = providers.filter((provider) => provider.provider === "local");
  const remoteProviders = providers.filter((provider) => provider.provider !== "local");
  const availableProviders = providers.length ? providers : [
    {
      id: "local-default",
      name: "本地 Ollama",
      display_name: "本地 Ollama",
      provider: "local",
      base_url: "http://127.0.0.1:11434/v1",
      model: recommendation?.primary_local || "qwen2.5:7b",
      api_key: null,
      has_api_key: false,
      enabled: true,
      capabilities: ["text", "embedding"],
      weight: 1,
    } satisfies AiProviderConfig,
  ];

  const localRecommendedModels = useMemo(
    () => recommendation?.local_models || recommendation?.localModels || ["qwen2.5:7b", "nomic-embed-text"],
    [recommendation],
  );
  const cloudRecommendedModels = useMemo(
    () => recommendation?.cloud_models || recommendation?.cloudModels || ["gpt-4o", "deepseek-chat", "qwen-plus"],
    [recommendation],
  );

  const saveProviders = async (nextProviders: AiProviderConfig[]) => {
    try {
      await updateSettings.mutateAsync({
        ai_providers: nextProviders,
        system_config: {
          ...settings.system_config,
          ai_providers: nextProviders,
        },
      });
      setMessage("模型配置已保存。");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "模型配置保存失败。");
    }
  };

  const saveRouting = async (routing: SettingsBundle["ai_routing"]) => {
    try {
      await updateSettings.mutateAsync({
        ai_routing: routing,
        system_config: {
          ...settings.system_config,
          ai_routing: routing,
        },
      });
      setMessage("默认模型场景已保存。");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "默认模型保存失败。");
    }
  };

  const addLocalProvider = (model = localRecommendedModels[0] || "qwen2.5:7b") => {
    const nextProviders: AiProviderConfig[] = [
      ...providers,
      {
        id: `local-${Date.now()}`,
        name: `本地模型 ${model}`,
        display_name: `本地模型 ${model}`,
        provider: "local",
        base_url: "http://127.0.0.1:11434/v1",
        model,
        api_key: null,
        has_api_key: false,
        enabled: true,
        capabilities: ["text", "embedding"],
        weight: 1,
      },
    ];
    void saveProviders(nextProviders);
  };

  const addCloudProvider = (preset = cloudProviders[0]) => {
    const nextProviders: AiProviderConfig[] = [
      ...providers,
      {
        id: `${preset.provider}-${Date.now()}`,
        name: preset.label,
        display_name: preset.label,
        provider: preset.provider,
        base_url: preset.baseUrl,
        model: preset.model,
        api_key: null,
        has_api_key: false,
        enabled: true,
        capabilities: ["text"],
        weight: 1,
      },
    ];
    void saveProviders(nextProviders);
  };

  const updateProvider = (providerId: string, patch: Partial<AiProviderConfig>) => {
    const nextProviders = providers.map((provider) =>
      provider.id === providerId ? { ...provider, ...patch } : provider,
    );
    void saveProviders(nextProviders);
  };

  const testProvider = async (provider: AiProviderConfig) => {
    try {
      const apiKey = apiKeyDrafts[provider.id] || provider.api_key;
      const result = await verifyModel.mutateAsync({
        source: provider.provider === "local" ? "local" : "cloud",
        provider: provider.provider,
        model: provider.model,
        base_url: provider.base_url,
        api_key: apiKey,
      });
      setMessage(result.message || "连接测试完成。");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "连接测试失败。");
    }
  };

  const saveApiKey = async (provider: AiProviderConfig) => {
    const key = apiKeyDrafts[provider.id]?.trim();
    if (!key) {
      setMessage("请先填写 API Key。");
      return;
    }
    updateProvider(provider.id, { api_key: key, has_api_key: true });
    setApiKeyDrafts((current) => ({ ...current, [provider.id]: "" }));
  };

  return (
    <PageShell>
      <div className="flex min-w-0 flex-col gap-5 pb-6">
        <section className="rounded-panel border border-slate-200/80 bg-white/90 px-6 py-5 shadow-soft">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="mb-2 flex items-center gap-2 text-sm font-medium text-indigo-500">
                <Settings2 className="h-4 w-4" />
                AI 模型管理
              </p>
              <h1 className="text-[28px] font-semibold text-slate-950">按本地、云端和场景管理模型</h1>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">
                本地模型适合隐私资料，云端模型适合理解能力更强的任务。分类、摘要、OCR 辅助和 AI 搜索可以分别指定默认模型。
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={() => refetchRuntime()}
                className="rounded-xl border-slate-200 bg-white"
              >
                <RefreshCcw className="mr-2 h-4 w-4" />
                测试/刷新连接
              </Button>
              <Button onClick={() => setActiveTab("local")} className="rounded-xl bg-slate-900 text-white hover:bg-slate-800">
                查看推荐配置
              </Button>
            </div>
          </div>
        </section>

        {isError ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800">
            设置服务暂时不可用，已使用默认配置展示当前页面。
          </div>
        ) : null}
        {settingsLoading ? (
          <div className="rounded-lg border border-slate-200 bg-white/80 px-4 py-2 text-sm text-slate-500">
            正在同步已保存模型配置，当前先展示安全默认配置。
          </div>
        ) : null}
        <div className="rounded-2xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-800">
          {message}
        </div>

        <section className="grid gap-4 md:grid-cols-4">
          <StatCard label="Ollama 安装" value={runtimeStatus?.local.installed ? "已检测" : "未检测"} hint="本地模型运行时" />
          <StatCard label="Ollama 服务" value={runtimeStatus?.local.reachable ? "已启动" : "未启动"} hint={runtimeStatus?.local.base_url || "http://127.0.0.1:11434"} />
          <StatCard label="已安装模型" value={runtimeStatus?.local.detected_models?.length || 0} hint="Ollama 本地模型" />
          <StatCard label="云端供应商" value={remoteProviders.length} hint="已配置云端入口" />
        </section>

        <div className="flex gap-2 rounded-xl border border-slate-200 bg-white p-1">
          <button
            onClick={() => setActiveTab("local")}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
              activeTab === "local" ? "bg-indigo-500 text-white" : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Cpu className="h-4 w-4" />
            本地模型
          </button>
          <button
            onClick={() => setActiveTab("cloud")}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
              activeTab === "cloud" ? "bg-indigo-500 text-white" : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Cloud className="h-4 w-4" />
            云端模型
          </button>
        </div>

        {activeTab === "local" ? (
          <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
            <div className="rounded-panel border border-slate-200/80 bg-white/90 px-5 py-5 shadow-soft">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-slate-950">本地模型</h2>
                  <p className="mt-1 text-sm text-slate-500">适合隐私资料，本地处理。推荐使用 Ollama。</p>
                </div>
                <Button onClick={() => addLocalProvider()} className="rounded-xl bg-slate-900 text-white hover:bg-slate-800">
                  <Plus className="mr-2 h-4 w-4" />
                  添加本地模型
                </Button>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <StatusCard title="Ollama 是否安装" value={runtimeStatus?.local.installed ? "已安装" : "未检测到"} active={Boolean(runtimeStatus?.local.installed)} />
                <StatusCard title="Ollama 服务是否启动" value={runtimeStatus?.local.reachable ? "已启动" : "未启动"} active={Boolean(runtimeStatus?.local.reachable)} />
              </div>

              <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-sm font-semibold text-slate-950">已安装模型</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {(runtimeStatus?.local.detected_models || []).length ? (
                    runtimeStatus?.local.detected_models.map((model) => (
                      <Badge key={model} className="rounded-full bg-white text-slate-700 hover:bg-white">
                        {model}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-sm text-slate-500">暂无已安装模型。请先安装 Ollama 并下载推荐模型。</span>
                  )}
                </div>
              </div>

              <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-4">
                <p className="text-sm font-semibold text-slate-950">本地模型池</p>
                <div className="mt-3 space-y-3">
                  {localProviders.length ? (
                    localProviders.map((provider) => (
                      <ProviderRow key={provider.id} provider={provider} onTest={() => testProvider(provider)} onUpdate={updateProvider} testing={verifyModel.isPending} />
                    ))
                  ) : (
                    <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500">
                      暂无本地模型配置。可以从右侧推荐模型开始。
                    </div>
                  )}
                </div>
              </div>
            </div>

            <aside className="sticky top-4 grid h-fit gap-5">
              <div className="rounded-panel border border-slate-200/80 bg-white/90 px-5 py-5 shadow-soft">
                <h2 className="text-lg font-semibold text-slate-950">推荐安装模型</h2>
                <div className="mt-4 space-y-3">
                  {localRecommendedModels.map((model) => (
                    <div key={model} className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                      <p className="text-sm font-semibold text-slate-950">{model}</p>
                      <p className="mt-1 text-xs text-slate-500">适合分类、摘要或语义检索。</p>
                      <Button
                        onClick={() => addLocalProvider(model)}
                        variant="outline"
                        className="mt-3 w-full rounded-xl border-slate-200 bg-white"
                      >
                        采用到模型池
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            </aside>
          </section>
        ) : null}

        {activeTab === "cloud" ? (
          <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
            <div className="rounded-panel border border-slate-200/80 bg-white/90 px-5 py-5 shadow-soft">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-slate-950">云端模型</h2>
                  <p className="mt-1 text-sm text-slate-500">配置 OpenAI / DeepSeek / 通义 / 豆包 / Kimi 等供应商入口。</p>
                </div>
                <Button onClick={() => addCloudProvider()} className="rounded-xl bg-slate-900 text-white hover:bg-slate-800">
                  <Plus className="mr-2 h-4 w-4" />
                  添加云端供应商
                </Button>
              </div>

              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {cloudProviders.map((preset) => (
                  <button
                    key={preset.provider}
                    type="button"
                    onClick={() => addCloudProvider(preset)}
                    className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-left transition hover:border-indigo-200 hover:bg-white"
                  >
                    <p className="text-sm font-semibold text-slate-950">{preset.label}</p>
                    <p className="mt-1 text-xs text-slate-500">默认模型：{preset.model}</p>
                  </button>
                ))}
              </div>

              <div className="mt-5 space-y-3">
                {remoteProviders.length ? (
                  remoteProviders.map((provider) => (
                    <div key={provider.id} className="rounded-2xl border border-slate-200 bg-white px-4 py-4">
                      <div className="grid gap-3 md:grid-cols-[1fr_1fr]">
                        <div>
                          <Label className="text-xs text-slate-500">供应商入口</Label>
                          <Input value={providerTitle(provider)} onChange={(event) => updateProvider(provider.id, { name: event.target.value, display_name: event.target.value })} />
                        </div>
                        <div>
                          <Label className="text-xs text-slate-500">默认模型选择</Label>
                          <Input value={provider.model} onChange={(event) => updateProvider(provider.id, { model: event.target.value })} />
                        </div>
                        <div>
                          <Label className="text-xs text-slate-500">API Key 配置</Label>
                          <Input
                            type="password"
                            value={apiKeyDrafts[provider.id] || ""}
                            placeholder={provider.has_api_key ? "已保存 API Key" : "粘贴 API Key"}
                            onChange={(event) => setApiKeyDrafts((current) => ({ ...current, [provider.id]: event.target.value }))}
                          />
                        </div>
                        <div>
                          <Label className="text-xs text-slate-500">Base URL</Label>
                          <Input value={provider.base_url} onChange={(event) => updateProvider(provider.id, { base_url: event.target.value })} />
                        </div>
                      </div>
                      <div className="mt-3 flex flex-wrap justify-end gap-2">
                        <Button variant="outline" onClick={() => saveApiKey(provider)} className="rounded-xl border-slate-200 bg-white">
                          <KeyRound className="mr-2 h-4 w-4" />
                          保存 Key
                        </Button>
                        <Button onClick={() => testProvider(provider)} className="rounded-xl bg-slate-900 text-white hover:bg-slate-800">
                          {verifyModel.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
                          测试连接
                        </Button>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-10 text-center text-sm text-slate-500">
                    暂无云端供应商。请选择上方供应商入口并填写 API Key。
                  </div>
                )}
              </div>
            </div>

            <aside className="sticky top-4 grid h-fit gap-5">
              <div className="rounded-panel border border-slate-200/80 bg-white/90 px-5 py-5 shadow-soft">
                <h2 className="text-lg font-semibold text-slate-950">推荐云端模型</h2>
                <div className="mt-4 space-y-3">
                  {cloudRecommendedModels.map((model) => (
                    <div key={model} className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
                      {model}
                    </div>
                  ))}
                </div>
              </div>
            </aside>
          </section>
        ) : null}

        <section className="rounded-panel border border-slate-200/80 bg-white/90 px-5 py-5 shadow-soft">
          <h2 className="text-lg font-semibold text-slate-950">分场景默认模型</h2>
          <p className="mt-1 text-sm text-slate-500">分类模型、摘要模型、OCR 辅助模型、AI 搜索模型可以分别设置默认入口。</p>
          <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {scenarioConfigs.map((scenario) => (
              <div key={scenario.key} className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
                <p className="text-sm font-semibold text-slate-950">{scenario.title}</p>
                <p className="mt-1 min-h-[40px] text-xs leading-5 text-slate-500">{scenario.description}</p>
                <select
                  className="mt-3 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                  value={String(settings.ai_routing[scenario.routingKey] || "")}
                  onChange={(event) =>
                    void saveRouting({
                      ...settings.ai_routing,
                      [scenario.routingKey]: event.target.value,
                    })
                  }
                >
                  <option value="">暂不指定</option>
                  {availableProviders.map((provider) => (
                    <option key={provider.id} value={provider.id}>
                      {providerTitle(provider)}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </section>
      </div>
    </PageShell>
  );
}

function StatusCard({ title, value, active }: { title: string; value: string; active: boolean }) {
  return (
    <div className={`rounded-2xl border px-4 py-4 ${active ? "border-emerald-200 bg-emerald-50" : "border-slate-200 bg-slate-50"}`}>
      <p className="text-sm font-semibold text-slate-950">{title}</p>
      <p className={`mt-2 text-sm ${active ? "text-emerald-700" : "text-slate-500"}`}>{value}</p>
    </div>
  );
}

function ProviderRow({
  provider,
  onUpdate,
  onTest,
  testing,
}: {
  provider: AiProviderConfig;
  onUpdate: (providerId: string, patch: Partial<AiProviderConfig>) => void;
  onTest: () => void;
  testing: boolean;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
      <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
        <div>
          <Label className="text-xs text-slate-500">显示名称</Label>
          <Input value={providerTitle(provider)} onChange={(event) => onUpdate(provider.id, { name: event.target.value, display_name: event.target.value })} />
        </div>
        <div>
          <Label className="text-xs text-slate-500">模型名称</Label>
          <Input value={provider.model} onChange={(event) => onUpdate(provider.id, { model: event.target.value })} />
        </div>
        <div className="flex items-end">
          <Button onClick={onTest} className="rounded-xl bg-slate-900 text-white hover:bg-slate-800">
            {testing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
            测试连接
          </Button>
        </div>
      </div>
    </div>
  );
}
