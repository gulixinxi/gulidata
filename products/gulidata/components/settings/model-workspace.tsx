"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, ChevronRight, Cpu, ExternalLink, HardDrive, Loader2, MemoryStick, Network, Plus, Sparkles, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { PageHero, PageShell } from "@/components/system/page-shell";
import { SectionCard } from "@/components/system/section-card";
import { StatCard } from "@/components/system/stat-card";
import {
  useModelRecommendation,
  useDownloadLocalModel,
  useLocalModelDownloadTask,
  useModelRuntimeStatus,
  useModelSetupState,
  useResourceProfile,
  useSettings,
  useUpdateModelSetupState,
  useUpdateSettings,
  useVerifyModelSetup,
} from "@/lib/api/settings";
import type { LocalModelDownloadTask, ModelSetupState, ModelRuntimeStatus } from "@/lib/api/settings";
import { defaultSettingsBundle } from "@/lib/settings";
import type { AiCapability, AiProviderConfig, AiRoutingConfig, SettingsBundle } from "@/lib/settings";

type AiRoutingTargetKey = "text_model_id" | "vision_model_id" | "video_model_id" | "embedding_model_id";
type SetupStrategy = "local" | "cloud" | "hybrid";
type SetupStep = "detect" | "runtime" | "download" | "verify" | "apply" | "trial";

interface SetupPlan {
  id: SetupStrategy;
  title: string;
  summary: string;
  fit: string;
  localModels: string[];
  cloudModels: string[];
  status: "not_ready" | "partial" | "ready";
}

const aiCapabilityOptions: Array<{ value: AiCapability; label: string }> = [
  { value: "text", label: "文本" },
  { value: "vision", label: "视觉" },
  { value: "video", label: "视频" },
  { value: "embedding", label: "向量" },
];

const aiCapabilityMeta: Record<
  AiCapability,
  {
    title: string;
    shortLabel: string;
    description: string;
    recommended: string;
    routingKey: AiRoutingTargetKey;
  }
> = {
  text: {
    title: "文本与知识",
    shortLabel: "文本模型",
    description: "用于文件摘要、标签、整理建议和自然语言搜索。",
    recommended: "DeepSeek / GPT-4o / Qwen",
    routingKey: "text_model_id",
  },
  vision: {
    title: "视觉与 OCR",
    shortLabel: "视觉模型",
    description: "用于图片理解、截图解析、票据和扫描件识别。",
    recommended: "Qwen-VL / GPT-4o",
    routingKey: "vision_model_id",
  },
  video: {
    title: "视频理解",
    shortLabel: "视频模型",
    description: "用于视频文件识别、内容摘要和关键片段分析。",
    recommended: "支持视频输入的多模态模型",
    routingKey: "video_model_id",
  },
  embedding: {
    title: "向量检索",
    shortLabel: "向量模型",
    description: "用于语义检索、相似内容发现和知识沉淀。",
    recommended: "本地向量 / text-embedding",
    routingKey: "embedding_model_id",
  },
};

const aiModelFilters: Array<{ value: "all" | AiCapability; label: string }> = [
  { value: "all", label: "全部" },
  { value: "text", label: "文本" },
  { value: "vision", label: "视觉" },
  { value: "video", label: "视频" },
  { value: "embedding", label: "向量" },
];

const setupStepOrder: SetupStep[] = ["detect", "runtime", "download", "verify", "apply", "trial"];

const setupStepCopy: Record<
  SetupStep,
  {
    title: string;
    summary: string;
    localAction: string;
    cloudAction: string;
  }
> = {
  detect: {
    title: "环境检测",
    summary: "先判断 GPU、内存、磁盘、网络，再决定推荐路径，避免建议和设备承载能力脱节。",
    localAction: "确认本机资源是否适合本地模型，并决定是轻量包还是标准包。",
    cloudAction: "确认当前网络稳定，适合直接接入云端模型。",
  },
  runtime: {
    title: "运行时准备",
    summary: "本地路径先解决运行时，云端路径先解决供应商和密钥，先把入口打通。",
    localAction: "安装并启动 Ollama，让本地模型调用有统一入口。",
    cloudAction: "准备 API Key 和访问地址，确保连接验证能直接命中真实服务。",
  },
  download: {
    title: "模型接入",
    summary: "用户不需要先理解模型生态，只需要按能力包完成下载或接入。",
    localAction: "下载推荐文本模型和向量模型，系统会写入模型池。",
    cloudAction: "采用推荐云端模型，系统会自动写入模型池并保留接入方式。",
  },
  verify: {
    title: "连接验证",
    summary: "真正可用的标准不是“已填写”，而是“已经可以完成一次最小推理”。",
    localAction: "检查运行时可达、模型已存在，并发送一次最小推理请求。",
    cloudAction: "使用已保存的 Key 和地址发送一次最小请求，确认模型真正可用。",
  },
  apply: {
    title: "写入系统",
    summary: "验证通过后再把模型绑定到默认能力路由，避免留下不可用配置。",
    localAction: "将验证通过的本地模型设为默认文本与向量模型。",
    cloudAction: "将验证通过的云端模型绑定到默认能力路由。",
  },
  trial: {
    title: "首次试跑",
    summary: "跑一次真实动作，确保配置不是停留在设置页，而是已经进入产品主链路。",
    localAction: "建议立即去做一次摘要或搜索试跑。",
    cloudAction: "建议立即去做一次云端摘要或搜索试跑。",
  },
};

function getErrorMessage(error: unknown, fallback: string) {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
}

function getProviderDisplayName(provider: AiProviderConfig) {
  return provider.display_name || provider.name || "未命名模型";
}

function getProgressWidthClass(progress: number) {
  if (progress >= 100) return "w-full";
  if (progress >= 90) return "w-11/12";
  if (progress >= 80) return "w-10/12";
  if (progress >= 70) return "w-9/12";
  if (progress >= 60) return "w-8/12";
  if (progress >= 50) return "w-6/12";
  if (progress >= 40) return "w-5/12";
  if (progress >= 30) return "w-4/12";
  if (progress >= 20) return "w-3/12";
  if (progress >= 10) return "w-2/12";
  if (progress > 0) return "w-1/12";
  return "w-0";
}

function formatBytes(bytes?: number) {
  if (!bytes || bytes <= 0) return "等待数据";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** index).toFixed(index >= 3 ? 1 : 0)} ${units[index]}`;
}

function formatEta(eta?: string | null) {
  if (!eta) return "正在估算";
  return eta.replace(/(\d+)h/i, "$1 小时 ").replace(/(\d+)m/i, "$1 分 ").replace(/(\d+)s/i, "$1 秒");
}

function canonicalProviderModel(provider: Pick<AiProviderConfig, "provider" | "model">) {
  const model = provider.model.trim().toLowerCase();
  if (provider.provider !== "local") return model;
  return model.replace(/^(qwen(?:2\.5|3))-(\d+(?:\.\d+)?b)$/i, "$1:$2");
}

function getSetupPlanStatus(strategy: SetupStrategy, draft: SettingsBundle, runtime?: ModelRuntimeStatus) {
  const localProviders = draft.ai_providers.filter((provider) => provider.provider === "local" && provider.enabled);
  const cloudProviders = draft.ai_providers.filter((provider) => provider.provider !== "local" && provider.enabled);

  if (strategy === "local") {
    if (runtime?.local.reachable && localProviders.length) return "ready";
    return localProviders.length ? "partial" : "not_ready";
  }

  if (strategy === "cloud") {
    return cloudProviders.some((provider) => provider.has_api_key || provider.api_key) ? "ready" : "not_ready";
  }

  if (runtime?.local.reachable && localProviders.length && cloudProviders.length) {
    return "ready";
  }

  return localProviders.length || cloudProviders.length ? "partial" : "not_ready";
}

function defaultSetupState(): ModelSetupState {
  return {
    strategy: "local",
    current_step: "detect",
    steps: {
      detect: { status: "active" },
      runtime: { status: "idle" },
      download: { status: "idle" },
      verify: { status: "idle" },
      apply: { status: "idle" },
      trial: { status: "idle" },
    },
    last_verification: null,
    active_download: null,
    candidate_provider_id: null,
    candidate_model: null,
    candidate_source: null,
    preferred_local_model: null,
    preferred_cloud_model: null,
  };
}

export function ModelWorkspace({
  mode = "page",
}: {
  mode?: "page" | "panel";
}) {
  const { data: settings } = useSettings();
  const updateSettings = useUpdateSettings();
  const { data: resourceProfile, isLoading: resourceLoading } = useResourceProfile();
  const { data: modelRec, isLoading: modelRecLoading } = useModelRecommendation();
  const { data: runtimeStatus, isLoading: runtimeLoading, refetch: refetchRuntimeStatus } = useModelRuntimeStatus();
  const { data: persistedSetup, isLoading: setupLoading } = useModelSetupState();
  const { data: activeDownloadTask } = useLocalModelDownloadTask(persistedSetup?.active_download?.task_id || null);
  const updateModelSetup = useUpdateModelSetupState();
  const verifyModelSetup = useVerifyModelSetup();
  const downloadLocalModel = useDownloadLocalModel();
  const [draft, setDraft] = useState<SettingsBundle>(defaultSettingsBundle);
  const [providerKeyDrafts, setProviderKeyDrafts] = useState<Record<string, string>>({});
  const [aiFilter, setAiFilter] = useState<"all" | AiCapability>("all");
  const [saveKind, setSaveKind] = useState<"idle" | "saving" | "success" | "error">("idle");
  const [saveMessage, setSaveMessage] = useState("模型配置会自动同步到服务端。");
  const [saveAt, setSaveAt] = useState<string | null>(null);

  useEffect(() => {
    if (settings) {
      setDraft(settings);
      setProviderKeyDrafts({});
    }
  }, [settings]);

  const setupState = persistedSetup || defaultSetupState();
  const currentStrategy = setupState.strategy || "local";
  const downloadTask = activeDownloadTask || persistedSetup?.active_download || null;
  const candidateProvider =
    draft.ai_providers.find((provider) => provider.id === persistedSetup?.candidate_provider_id) || null;

  const visibleAiProviders =
    aiFilter === "all"
      ? draft.ai_providers
      : draft.ai_providers.filter((provider) => provider.capabilities.includes(aiFilter));

  const routeCards = aiCapabilityOptions.map((item) => ({
    capability: item.value,
    meta: aiCapabilityMeta[item.value],
    selectedProviderId: draft.ai_routing[aiCapabilityMeta[item.value].routingKey],
  }));

  const setupPlans = useMemo<SetupPlan[]>(() => {
    const localModels = modelRec?.local_models || [];
    const cloudModels = modelRec?.cloud_models || [];

    return [
      {
        id: "local",
        title: "本地优先",
        summary: "适合重视隐私、网络不稳定、希望资料长期沉淀在本机的工作方式。",
        fit: "本地文本 + 本地向量，适合日常整理和知识沉淀。",
        localModels,
        cloudModels: [],
        status: getSetupPlanStatus("local", draft, runtimeStatus),
      },
      {
        id: "cloud",
        title: "云端优先",
        summary: "适合希望最快可用、不想下载模型、以多设备协同为主的团队。",
        fit: "云端文本 + 云端向量，适合快速接入和统一管理。",
        localModels: [],
        cloudModels,
        status: getSetupPlanStatus("cloud", draft, runtimeStatus),
      },
      {
        id: "hybrid",
        title: "混合策略",
        summary: "适合本地治理和云端复杂推理并存的团队，兼顾成本、速度和灵活性。",
        fit: "本地向量 + 云端文本，把重整理放本机，把复杂理解放云端。",
        localModels,
        cloudModels,
        status: getSetupPlanStatus("hybrid", draft, runtimeStatus),
      },
    ];
  }, [draft, modelRec, runtimeStatus]);

  const activePlan = setupPlans.find((plan) => plan.id === currentStrategy) || setupPlans[0];

  function patchDraft(patch: Partial<SettingsBundle>) {
    setDraft((current) => ({ ...current, ...patch }));
  }

  async function savePatch(patch: Partial<SettingsBundle>) {
    setSaveKind("saving");
    setSaveMessage("正在写入模型配置...");

    try {
      const bundle = await updateSettings.mutateAsync(patch);
      setDraft(bundle);
      setSaveKind("success");
      setSaveMessage("模型配置已同步到服务端。");
      setSaveAt(
        new Intl.DateTimeFormat("zh-CN", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }).format(new Date()),
      );
    } catch (error) {
      setSaveKind("error");
      setSaveMessage(getErrorMessage(error, "模型配置保存失败，请稍后再试。"));
    }
  }

  function patchAiProviders(ai_providers: AiProviderConfig[]) {
    patchDraft({
      ai_providers,
      system_config: {
        ...draft.system_config,
        ai_providers,
      },
    });
  }

  function patchAiRouting(ai_routing: AiRoutingConfig) {
    patchDraft({
      ai_routing,
      system_config: {
        ...draft.system_config,
        ai_routing,
      },
    });
    void savePatch({ ai_routing });
  }

  function setRoutingForCapability(capability: AiCapability, providerId: string) {
    const routingKey = aiCapabilityMeta[capability].routingKey;
    patchAiRouting({
      ...draft.ai_routing,
      [routingKey]: providerId,
    });
  }

  function providerLabel(providerId: string) {
    const provider = draft.ai_providers.find((item) => item.id === providerId);
    return provider?.display_name || provider?.name || "未指定";
  }

  function updateAiProvider(id: string, patch: Partial<AiProviderConfig>) {
    const ai_providers = draft.ai_providers.map((provider) =>
      provider.id === id ? { ...provider, ...patch } : provider,
    );
    patchAiProviders(ai_providers);
  }

  async function saveAiProvider(id: string) {
    const ai_providers = draft.ai_providers.map((provider) => {
      if (provider.id !== id) return provider;
      const keyDraft = providerKeyDrafts[id]?.trim();
      return keyDraft ? { ...provider, api_key: keyDraft } : { ...provider, api_key: undefined };
    });
    await savePatch({ ai_providers });
    setProviderKeyDrafts((current) => ({ ...current, [id]: "" }));
  }

  function addAiProvider(capability: AiCapability = "text") {
    const id = `model-${Date.now()}`;
    const capabilityCount = draft.ai_providers.filter((provider) =>
      provider.capabilities.includes(capability),
    ).length;
    const meta = aiCapabilityMeta[capability];
    const ai_providers: AiProviderConfig[] = [
      ...draft.ai_providers,
      {
        id,
        name: `${meta.shortLabel} ${capabilityCount + 1}`,
        display_name: `${meta.shortLabel} ${capabilityCount + 1}`,
        provider: "openai",
        base_url: "",
        model: "gpt-4o",
        api_key: null,
        has_api_key: false,
        enabled: true,
        capabilities: [capability],
        weight: 1,
      },
    ];
    patchAiProviders(ai_providers);
    void savePatch({ ai_providers });
  }

  async function updateSetupState(patch: Partial<ModelSetupState>) {
    try {
      await updateModelSetup.mutateAsync(patch);
    } catch (error) {
      setSaveKind("error");
      setSaveMessage(getErrorMessage(error, "模型安装步骤保存失败。"));
    }
  }

  function buildNextSteps(step: SetupStep, state: ModelSetupState) {
    const currentIndex = setupStepOrder.indexOf(step);
    const nextStep = setupStepOrder[currentIndex + 1];
    const steps = { ...state.steps };
    steps[step] = {
      ...(steps[step] || { status: "idle" }),
      status: "done",
      message: setupStepCopy[step].title,
      updated_at: new Date().toISOString(),
    };
    if (nextStep && (!steps[nextStep] || steps[nextStep].status === "idle")) {
      steps[nextStep] = {
        ...(steps[nextStep] || { status: "idle" }),
        status: "active",
        updated_at: new Date().toISOString(),
      };
    }
    return {
      current_step: nextStep || step,
      steps,
    };
  }

  function chooseStrategy(strategy: SetupStrategy) {
    const next = defaultSetupState();
    next.strategy = strategy;
    void updateSetupState(next);
  }

  function markStepDone(step: SetupStep) {
    void updateSetupState(buildNextSteps(step, setupState));
  }

  async function choosePreferredModel(model: string, source: "local" | "cloud") {
    await updateSetupState(
      source === "local"
        ? { preferred_local_model: model }
        : { preferred_cloud_model: model },
    );
    setSaveKind("success");
    setSaveMessage(`已将 ${model} 设为${source === "local" ? "本地" : "云端"}首选推荐。采用后才会接入系统。`);
  }

  async function detectRuntimeAndContinue() {
    setSaveKind("saving");
    setSaveMessage("正在重新检测 Ollama 运行时...");
    const result = await refetchRuntimeStatus();
    if (result.data?.local.reachable) {
      setSaveKind("success");
      setSaveMessage("Ollama 已连接，可以继续下载模型。");
      await updateSetupState(buildNextSteps("runtime", setupState));
      return;
    }

    setSaveKind("error");
    setSaveMessage(
      result.data?.local.installed
        ? "已检测到 Ollama，但服务尚未运行。请启动 Ollama 后重新检测。"
        : "尚未检测到 Ollama。请先下载安装并启动 Ollama，再重新检测。",
    );
  }

  async function applyRecommendedModel(model: string, source: "local" | "cloud") {
    const targetProvider = source === "local" ? "local" : "openai";
    const canonicalModel = canonicalProviderModel({ provider: targetProvider, model });
    const existingProvider = draft.ai_providers.find(
      (provider) => provider.provider === targetProvider && canonicalProviderModel(provider) === canonicalModel,
    );
    const providerId = existingProvider?.id || `recommended-${source}-${Date.now()}`;
    const displayName = source === "local" ? `本地推荐 · ${canonicalModel}` : `云端推荐 · ${canonicalModel}`;
    const nextProvider: AiProviderConfig = existingProvider
      ? {
          ...existingProvider,
          enabled: true,
          capabilities: Array.from(new Set([...existingProvider.capabilities, "text", "embedding"])),
        }
      : {
          id: providerId,
          name: displayName,
          display_name: displayName,
          provider: targetProvider,
          base_url: source === "local" ? "http://127.0.0.1:11434/v1" : "",
          model: canonicalModel,
          api_key: null,
          has_api_key: false,
          enabled: true,
          capabilities: ["text", "embedding"],
          weight: 1,
        };
    const ai_providers = existingProvider
      ? draft.ai_providers.map((provider) => (provider.id === providerId ? nextProvider : provider))
      : [...draft.ai_providers, nextProvider];
    patchDraft({
      ai_providers,
      system_config: {
        ...draft.system_config,
        ai_providers,
      },
    });
    await savePatch({ ai_providers });
    await updateSetupState({
      candidate_provider_id: providerId,
      candidate_model: canonicalModel,
      candidate_source: source,
    });
    if (source === "local") {
      try {
        const result = await downloadLocalModel.mutateAsync({ model: canonicalModel });
        setSaveKind("success");
        setSaveMessage(result.message);
      } catch (error) {
        setSaveKind("error");
        setSaveMessage(getErrorMessage(error, "本地模型下载失败，请检查 Ollama 和网络。"));
        return;
      }
    } else {
      await updateSetupState(buildNextSteps("download", setupState));
    }
  }

  async function applyVerifiedCandidate() {
    if (!candidateProvider) {
      setSaveKind("error");
      setSaveMessage("当前没有可应用的候选模型，请先完成接入与验证。");
      return;
    }

    const ai_routing = {
      ...draft.ai_routing,
      text_model_id: candidateProvider.id,
      embedding_model_id: candidateProvider.capabilities.includes("embedding")
        ? candidateProvider.id
        : draft.ai_routing.embedding_model_id,
    };

    patchDraft({
      ai_model: candidateProvider.model,
      ai_routing,
      system_config: {
        ...draft.system_config,
        ai_model: candidateProvider.model,
        ai_routing,
      },
    });
    await savePatch({
      ai_model: candidateProvider.model,
      ai_routing,
    });
    await updateSetupState({
      ...buildNextSteps("apply", setupState),
      candidate_provider_id: candidateProvider.id,
      candidate_model: candidateProvider.model,
      candidate_source: persistedSetup?.candidate_source || null,
    });
    setSaveKind("success");
    setSaveMessage(`已将 ${candidateProvider.model} 写入系统默认路由。`);
  }

  function setDefaultProvider(provider: AiProviderConfig) {
    const ai_routing = { ...draft.ai_routing };
    provider.capabilities.forEach((capability) => {
      const routingKey = aiCapabilityMeta[capability].routingKey;
      ai_routing[routingKey] = provider.id;
    });
    patchAiRouting(ai_routing);
  }

  function removeAiProvider(id: string) {
    if (draft.ai_providers.length <= 1) {
      setSaveKind("error");
      setSaveMessage("至少保留一个 AI 模型配置。");
      return;
    }
    const ai_providers = draft.ai_providers.filter((provider) => provider.id !== id);
    const fallbackId = ai_providers[0]?.id || "primary";
    const ai_routing = {
      text_model_id: draft.ai_routing.text_model_id === id ? fallbackId : draft.ai_routing.text_model_id,
      vision_model_id: draft.ai_routing.vision_model_id === id ? fallbackId : draft.ai_routing.vision_model_id,
      video_model_id: draft.ai_routing.video_model_id === id ? fallbackId : draft.ai_routing.video_model_id,
      embedding_model_id: draft.ai_routing.embedding_model_id === id ? fallbackId : draft.ai_routing.embedding_model_id,
      rotation_enabled: draft.ai_routing.rotation_enabled,
    };
    patchDraft({
      ai_providers,
      ai_routing,
      system_config: {
        ...draft.system_config,
        ai_providers,
        ai_routing,
      },
    });
    void savePatch({ ai_providers, ai_routing });
  }

  function toggleCapability(provider: AiProviderConfig, capability: AiCapability) {
    const exists = provider.capabilities.includes(capability);
    const capabilities = exists
      ? provider.capabilities.filter((item) => item !== capability)
      : [...provider.capabilities, capability];
    updateAiProvider(provider.id, { capabilities: capabilities.length ? capabilities : ["text"] });
  }

  async function verifyActivePlan() {
    const provider =
      currentStrategy === "cloud"
        ? draft.ai_providers.find((item) => item.id === draft.ai_routing.text_model_id)
        : candidateProvider ||
          draft.ai_providers.find((item) => item.provider === "local" && item.enabled) ||
          draft.ai_providers.find((item) => item.id === draft.ai_routing.text_model_id);

    if (!provider) {
      setSaveKind("error");
      setSaveMessage("当前没有可验证的模型，请先采用一个推荐模型。");
      return;
    }

    try {
      const result = await verifyModelSetup.mutateAsync({
        source: currentStrategy === "cloud" ? "cloud" : "local",
        provider: provider.provider,
        provider_id: provider.id,
        model: provider.model,
        base_url: provider.base_url,
        api_key: providerKeyDrafts[provider.id] || undefined,
      } as never);
      setSaveKind("success");
      setSaveMessage(result.message);
      if (result.success) {
        await updateSetupState(buildNextSteps("verify", setupState));
      }
    } catch (error) {
      setSaveKind("error");
      setSaveMessage(getErrorMessage(error, "模型验证失败，请检查运行时、密钥或网络。"));
    }
  }

  const localRuntimeReady = Boolean(runtimeStatus?.local.reachable);
  const cloudRuntimeReady = Boolean(runtimeStatus?.cloud.ready);
  const progressDone = setupStepOrder.filter((step) => setupState.steps?.[step]?.status === "done").length;
  const isDownloadActive = downloadTask?.status === "queued" || downloadTask?.status === "running";
  const downloadProgress = downloadTask?.progress ?? 0;
  const downloadLogLines = downloadTask?.logs?.slice(-3) || [];

  function formatDownloadStatus(task: LocalModelDownloadTask | null) {
    if (!task) return null;
    if (task.status === "queued") return `已创建下载任务，等待拉取 ${task.model}`;
    if (task.status === "running") return `正在下载 ${task.model} · ${task.progress}%`;
    if (task.status === "done") return `${task.model} 已下载完成`;
    return `${task.model} 下载失败`;
  }

  const shellContent = (
    <div className="flex flex-col gap-5">
      <PageHero
        eyebrow={
          <>
            <Wand2 className="h-4 w-4" />
            AI 模型配置向导
          </>
        }
        title="按步骤完成本地模型、云端模型和默认能力配置"
        description="推荐本地或云端模型、安装运行时、验证连接并将结果写入系统默认路由。"
        actions={
          <>
            {mode === "panel" ? (
              <Link
                href="/settings/models"
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
              >
                进入配置向导
                <ChevronRight className="h-4 w-4" />
              </Link>
            ) : null}
            <Link
              href="/ai/models"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              返回模型配置
            </Link>
          </>
        }
      />

      <SectionCard title="配置同步" description="模型配置、安装步骤和验证结果都会统一写回服务端。">
        <div
          className={`rounded-2xl border px-4 py-4 text-sm ${
            saveKind === "saving"
              ? "border-blue-200 bg-blue-50 text-blue-800"
              : saveKind === "error"
                ? "border-rose-200 bg-rose-50 text-rose-700"
                : "border-emerald-200 bg-emerald-50 text-emerald-700"
          }`}
        >
          {saveKind === "saving" ? (
            <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
          ) : saveKind === "error" ? (
            <AlertCircle className="mr-2 inline h-4 w-4" />
          ) : (
            <CheckCircle2 className="mr-2 inline h-4 w-4" />
          )}
          {saveMessage}
        </div>
        <div className="mt-3 text-xs text-slate-500">
          {saveAt ? `最近一次同步完成于 ${saveAt}` : "修改模型配置和安装步骤后会自动保存。"}
        </div>
      </SectionCard>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard label="当前文本模型" value={providerLabel(draft.ai_routing.text_model_id)} hint="默认摘要与整理模型" />
        <StatCard label="当前向量模型" value={providerLabel(draft.ai_routing.embedding_model_id)} hint="默认语义检索模型" />
        <StatCard label="本地运行时" value={runtimeLoading ? "检测中" : localRuntimeReady ? "已连接" : "未就绪"} hint="Ollama 实时状态" />
        <StatCard label="云端接入" value={runtimeLoading ? "检测中" : cloudRuntimeReady ? "已就绪" : "待配置"} hint="云端供应商可用性" />
      </section>

      <div className="grid gap-5 xl:grid-cols-[360px_minmax(0,1fr)]">
        <SectionCard title="推荐方案" description="先决定走哪条策略，再让运行时准备、验证和默认路由保持一致。">
          <div className="space-y-3">
            {setupPlans.map((plan) => {
              const isActive = plan.id === activePlan.id;
              return (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => chooseStrategy(plan.id)}
                  className={`w-full rounded-2xl border px-4 py-4 text-left transition ${
                    isActive
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 bg-white text-slate-900 hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold">{plan.title}</div>
                      <p className={`mt-1 text-xs leading-5 ${isActive ? "text-slate-200" : "text-slate-500"}`}>{plan.summary}</p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                        plan.status === "ready"
                          ? isActive
                            ? "bg-white/15 text-white"
                            : "bg-emerald-100 text-emerald-700"
                          : plan.status === "partial"
                            ? isActive
                              ? "bg-white/15 text-white"
                              : "bg-amber-100 text-amber-700"
                            : isActive
                              ? "bg-white/15 text-white"
                              : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {plan.status === "ready" ? "已可用" : plan.status === "partial" ? "部分完成" : "未配置"}
                    </span>
                  </div>
                  <div className={`mt-3 text-xs ${isActive ? "text-slate-200" : "text-slate-500"}`}>{plan.fit}</div>
                  <div className={`mt-4 flex items-center text-xs font-medium ${isActive ? "text-white" : "text-slate-700"}`}>
                    开始配置
                    <ChevronRight className="ml-1 h-3.5 w-3.5" />
                  </div>
                </button>
              );
            })}
          </div>
        </SectionCard>

        <SectionCard title={`${activePlan.title}配置助手`} description="每一步都有真实状态、下一步动作和可追溯的验证结果。">
          <div className="mb-5 rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-4">
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
              <span className="rounded-full bg-white px-2.5 py-1 font-medium text-slate-700">
                已完成 {progressDone}/{setupStepOrder.length} 步
              </span>
              {modelRec?.reasoning ? <span>推理依据：{modelRec.reasoning}</span> : null}
              {candidateProvider ? <span>当前候选：{candidateProvider.model}</span> : null}
              {downloadTask ? <span>{formatDownloadStatus(downloadTask)}</span> : null}
              {persistedSetup?.last_verification?.message ? (
                <span>最近验证：{String(persistedSetup.last_verification.message)}</span>
              ) : null}
            </div>
          </div>

          <div className="space-y-3">
            {setupStepOrder.map((step) => {
              const state = setupState.steps?.[step];
              const status = state?.status || "idle";
              const copy = setupStepCopy[step];
              const isLocalLike = activePlan.id !== "cloud";
              return (
                <div
                  key={step}
                  className={`rounded-2xl border px-4 py-4 ${
                    status === "active"
                      ? "border-slate-900 bg-slate-900 text-white"
                      : status === "done"
                        ? "border-emerald-200 bg-emerald-50"
                        : status === "error"
                          ? "border-rose-200 bg-rose-50"
                          : "border-slate-200 bg-white"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className={`text-sm font-semibold ${status === "active" ? "text-white" : "text-slate-900"}`}>{copy.title}</div>
                      <p className={`mt-1 text-xs leading-5 ${status === "active" ? "text-slate-200" : "text-slate-500"}`}>{copy.summary}</p>
                      <p className={`mt-2 text-xs ${status === "active" ? "text-slate-100" : "text-slate-700"}`}>
                        {isLocalLike ? copy.localAction : copy.cloudAction}
                      </p>
                      {state?.message ? (
                        <p className={`mt-2 text-xs ${status === "active" ? "text-slate-200" : "text-slate-500"}`}>{state.message}</p>
                      ) : null}
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                        status === "done"
                          ? "bg-emerald-100 text-emerald-700"
                          : status === "active"
                            ? "bg-white/15 text-white"
                            : status === "error"
                              ? "bg-rose-100 text-rose-700"
                              : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {status === "done" ? "已完成" : status === "active" ? "进行中" : status === "error" ? "需处理" : "待处理"}
                    </span>
                  </div>

                  {status === "active" || status === "error" ? (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {step === "runtime" && isLocalLike ? (
                        <div className="flex min-w-0 flex-1 flex-col gap-3">
                          <div className="rounded-xl bg-white/10 px-3 py-3 text-xs text-slate-100">
                            <div className="font-medium">
                              {runtimeStatus?.local.reachable
                                ? "Ollama 服务已连接"
                                : runtimeStatus?.local.installed
                                  ? "已检测到 Ollama，等待服务启动"
                                  : "尚未检测到 Ollama"}
                            </div>
                            <div className="mt-1 text-slate-300">
                              {runtimeStatus?.local.executable_path
                                ? `安装位置：${runtimeStatus.local.executable_path}`
                                : runtimeStatus?.local.installed
                                  ? `服务地址：${runtimeStatus.local.base_url}`
                                  : "安装包由浏览器下载；安装并启动 Ollama 后，返回此处重新检测。"}
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {!runtimeStatus?.local.installed ? (
                              <a
                                href={runtimeStatus?.local.download_url || "https://ollama.com/download"}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-medium text-slate-900"
                              >
                                下载 Ollama
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                            ) : null}
                            {runtimeStatus?.local.installed && !runtimeStatus.local.reachable ? (
                              <code className="rounded-xl bg-white px-3 py-2 text-xs text-slate-700">
                                {runtimeStatus.local.serve_command || "ollama serve"}
                              </code>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => void detectRuntimeAndContinue()}
                              disabled={runtimeLoading}
                              className="rounded-xl bg-white px-3 py-2 text-xs font-medium text-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              {runtimeLoading ? "检测中..." : "重新检测并继续"}
                            </button>
                          </div>
                        </div>
                      ) : null}
                      {step === "download" ? (
                        <div className="flex min-w-0 flex-1 flex-col gap-3">
                          <div className="flex flex-wrap gap-2">
                            {(isLocalLike ? activePlan.localModels : activePlan.cloudModels).slice(0, 2).map((model) => (
                              <button
                                key={model}
                                type="button"
                                onClick={() => void applyRecommendedModel(model, isLocalLike ? "local" : "cloud")}
                                disabled={downloadLocalModel.isPending || isDownloadActive}
                                className="rounded-xl bg-white px-3 py-2 text-xs font-medium text-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                {isLocalLike && isDownloadActive && downloadTask?.model === model
                                  ? `下载中 ${downloadProgress}%`
                                  : `接入 ${model}`}
                              </button>
                            ))}
                          </div>
                          {isLocalLike && downloadTask ? (
                            <div className="rounded-2xl bg-white/10 px-3 py-3 text-xs text-slate-100">
                              <div className="flex items-center justify-between gap-3">
                                <span>{downloadTask.current_phase || formatDownloadStatus(downloadTask)}</span>
                                <span>{downloadProgress}%</span>
                              </div>
                              <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/20">
                                <div
                                  className={`h-full rounded-full bg-white transition-all ${getProgressWidthClass(downloadProgress)}`}
                                />
                              </div>
                              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                                <div>
                                  <div className="text-[11px] text-slate-300">下载体积</div>
                                  <div className="mt-1 font-medium">
                                    {formatBytes(downloadTask.downloaded_bytes)} / {formatBytes(downloadTask.total_bytes)}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-[11px] text-slate-300">实时速度</div>
                                  <div className="mt-1 font-medium">
                                    {downloadTask.speed_bytes_per_second
                                      ? `${formatBytes(downloadTask.speed_bytes_per_second)}/s`
                                      : "正在估算"}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-[11px] text-slate-300">预计剩余</div>
                                  <div className="mt-1 font-medium">{formatEta(downloadTask.eta)}</div>
                                </div>
                              </div>
                              {downloadTask.detail ? (
                                <div className="mt-2 text-[11px] text-slate-200">{downloadTask.detail}</div>
                              ) : null}
                              {downloadLogLines.length ? (
                                <div className="mt-2 space-y-1 text-[11px] text-slate-300">
                                  {downloadLogLines.map((line) => (
                                    <div key={line} className="truncate">
                                      {line}
                                    </div>
                                  ))}
                                </div>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                      {step === "verify" ? (
                        <button
                          type="button"
                          onClick={() => void verifyActivePlan()}
                          disabled={verifyModelSetup.isPending}
                          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {verifyModelSetup.isPending ? "验证中..." : status === "error" ? "重新验证" : "开始验证"}
                        </button>
                      ) : null}
                      {step === "apply" ? (
                        <button
                          type="button"
                          onClick={() => void applyVerifiedCandidate()}
                          disabled={!candidateProvider}
                          className="rounded-xl bg-white px-3 py-2 text-xs font-medium text-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {candidateProvider ? `应用 ${candidateProvider.model}` : "等待候选模型"}
                        </button>
                      ) : null}
                      {!["runtime", "download", "verify", "apply"].includes(step) ? (
                        <button
                          type="button"
                          onClick={() => markStepDone(step)}
                          className="rounded-xl bg-white px-3 py-2 text-xs font-medium text-slate-900"
                        >
                          {step === "detect" ? "检测完成，下一步" : "完成首次试跑"}
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </SectionCard>
      </div>

      <SectionCard title="资源判断" description="推荐之前先看设备约束；运行时状态和资源状态一起决定推荐是否可执行。">
        {resourceLoading ? (
          <div className="flex h-24 items-center justify-center rounded-2xl border border-slate-200 bg-white">
            <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
          </div>
        ) : resourceProfile ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                <Sparkles className="h-4 w-4 text-indigo-500" />
                GPU 状态
              </div>
              <div className="mt-3 text-base font-semibold text-slate-950">
                {resourceProfile.gpu.present ? resourceProfile.gpu.name || "已检测到显卡" : "未检测到独立显卡"}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {resourceProfile.gpu.present ? `${resourceProfile.gpu.memoryGB}GB 显存` : "将默认以 CPU 路径推理"}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                <Cpu className="h-4 w-4 text-emerald-500" />
                CPU 状态
              </div>
              <div className="mt-3 truncate text-base font-semibold text-slate-950">{resourceProfile.cpu.model}</div>
              <div className="mt-1 text-xs text-slate-500">
                {resourceProfile.cpu.cores || "未知"} 核心 · 当前负载{" "}
                {resourceProfile.cpu.loadPercent > 0 ? `${resourceProfile.cpu.loadPercent}%` : "未获取"}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                <MemoryStick className="h-4 w-4 text-amber-500" />
                内存状态
              </div>
              <div className="mt-3 text-base font-semibold text-slate-950">{resourceProfile.memory.totalGB.toFixed(1)}GB 总内存</div>
              <div className="mt-1 text-xs text-slate-500">
                可用 {resourceProfile.memory.availableGB.toFixed(1)}GB · {resourceProfile.memory.percentUsed}% 已用
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                <HardDrive className="h-4 w-4 text-rose-500" />
                磁盘状态
              </div>
              <div className="mt-3 text-base font-semibold text-slate-950">
                {resourceProfile.disk.totalGB > 0 ? `${resourceProfile.disk.totalGB.toFixed(0)}GB 总空间` : "总空间未获取"}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                可用 {resourceProfile.disk.freeGB.toFixed(1)}GB
                {resourceProfile.disk.usedPercent > 0 ? ` · ${resourceProfile.disk.usedPercent}% 已用` : ""}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex h-24 items-center justify-center rounded-2xl border border-slate-200 bg-white text-sm text-slate-500">
            无法获取资源状态
          </div>
        )}
      </SectionCard>

      <SectionCard title="运行时状态" description="本地运行时和云端接入状态来自真实接口，不再依赖手动假设。">
        {runtimeLoading || setupLoading ? (
          <div className="flex h-24 items-center justify-center rounded-2xl border border-slate-200 bg-white">
            <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4">
              <div className="text-sm font-semibold text-slate-900">本地运行时</div>
              <div className="mt-2 text-xs text-slate-500">统一检测 Ollama 是否已安装、是否可达、当前已拉取哪些模型。</div>
              <div className="mt-4 space-y-2 text-sm">
                <div>安装状态：{runtimeStatus?.local.installed ? "已安装" : "未安装"}</div>
                <div>连通状态：{runtimeStatus?.local.reachable ? "已连接" : "不可达"}</div>
                <div>检测位置：{runtimeStatus?.local.executable_path || "未发现命令路径"}</div>
                <div>地址：{runtimeStatus?.local.base_url || "http://127.0.0.1:11434"}</div>
                <div>模型：{runtimeStatus?.local.detected_models?.length ? runtimeStatus.local.detected_models.join("，") : "暂无已检测模型"}</div>
                {runtimeStatus?.local.error ? <div className="text-rose-600">错误：{runtimeStatus.local.error}</div> : null}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4">
              <div className="text-sm font-semibold text-slate-900">云端接入</div>
              <div className="mt-2 text-xs text-slate-500">按服务端已保存的配置判断哪些云端供应商已经具备可验证条件。</div>
              <div className="mt-4 space-y-2 text-sm">
                <div>总体状态：{runtimeStatus?.cloud.ready ? "已具备验证条件" : "仍需补全 API Key 或地址"}</div>
                {(runtimeStatus?.cloud.configured_providers || []).slice(0, 3).map((provider) => (
                  <div key={provider.id}>
                    {provider.name} · {provider.provider} · {provider.has_api_key ? "已保存 Key" : "缺少 Key"}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </SectionCard>

      <SectionCard title="模型推荐列表" description="推荐卡负责决策方向，这里保留实际模型清单，便于用户直接采用。">
        {modelRecLoading ? (
          <div className="flex h-24 items-center justify-center rounded-2xl border border-slate-200 bg-white">
            <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
          </div>
        ) : modelRec ? (
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="mb-3 text-xs font-medium text-slate-500">推荐本地模型</div>
              <div className="space-y-2">
                {(modelRec.local_models || []).map((model) => {
                  const recommended = model === (persistedSetup?.preferred_local_model || modelRec.primary_local);
                  const inUse = draft.ai_providers.some((provider) => provider.model === model);
                  return (
                    <div
                      key={model}
                      className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm ${
                        recommended
                          ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                          : "border-slate-200 bg-white text-slate-700"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium">{model}</p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {recommended ? "首选推荐" : "可选本地模型"}{inUse ? " · 已在模型池" : ""}
                        </p>
                      </div>
                      <div className="flex shrink-0 gap-2">
                        {!recommended ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-8 rounded-lg border-slate-200 bg-white text-xs"
                            onClick={() => void choosePreferredModel(model, "local")}
                          >
                            设为首选
                          </Button>
                        ) : null}
                        <Button
                            type="button"
                            size="sm"
                            variant={recommended ? "default" : "outline"}
                            className={`h-8 rounded-lg text-xs ${recommended ? "bg-slate-900 text-white hover:bg-slate-800" : "border-slate-200 bg-white"}`}
                            onClick={() => void applyRecommendedModel(model, "local")}
                            disabled={isDownloadActive}
                          >
                            {isDownloadActive && downloadTask?.model === model ? `下载中 ${downloadProgress}%` : "采用"}
                          </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="mb-3 text-xs font-medium text-slate-500">推荐云端模型</div>
              {modelRec.system_info?.network_connected ? (
                <div className="space-y-2">
                  {(modelRec.cloud_models || []).map((model) => {
                    const recommended = model === (persistedSetup?.preferred_cloud_model || modelRec.primary_cloud);
                    const inUse = draft.ai_providers.some((provider) => provider.model === model);
                    return (
                      <div
                        key={model}
                        className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm ${
                          recommended
                            ? "border-blue-200 bg-blue-50 text-blue-700"
                            : "border-slate-200 bg-white text-slate-700"
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium">{model}</p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {recommended ? "首选推荐" : "可选云端模型"}{inUse ? " · 已在模型池" : ""}
                          </p>
                        </div>
                        <div className="flex shrink-0 gap-2">
                          {!recommended ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-8 rounded-lg border-slate-200 bg-white text-xs"
                              onClick={() => void choosePreferredModel(model, "cloud")}
                            >
                              设为首选
                            </Button>
                          ) : null}
                          <Button
                            type="button"
                            size="sm"
                            variant={recommended ? "default" : "outline"}
                            className={`h-8 rounded-lg text-xs ${recommended ? "bg-slate-900 text-white hover:bg-slate-800" : "border-slate-200 bg-white"}`}
                            onClick={() => void applyRecommendedModel(model, "cloud")}
                          >
                            采用
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-xl bg-white px-3 py-3 text-sm text-slate-400">
                  <Network className="h-3.5 w-3.5" />
                  网络未连接，暂不推荐云端模型。
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4 text-sm text-slate-500">
            暂时无法生成模型推荐。
          </div>
        )}
      </SectionCard>

      <SectionCard title="默认能力路由" description="先选默认能力路由，再管理底层模型池。这样用户先理解“系统用谁”，再理解“池子里有哪些”。">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {routeCards.map(({ capability, meta, selectedProviderId }) => (
            <div key={capability} className="rounded-2xl border border-slate-200 bg-white px-4 py-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-slate-950">{meta.title}</div>
                  <div className="mt-1 text-xs text-slate-500">{meta.description}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setAiFilter(capability)}
                  className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-200"
                >
                  筛选
                </button>
              </div>
              <div className="mt-3 text-xs text-slate-500">当前默认</div>
              <div className="mt-1 truncate text-sm font-medium text-slate-900">{providerLabel(String(selectedProviderId))}</div>
              <div className="mt-3">
                <select
                  aria-label={`${meta.title}默认模型`}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                  value={String(selectedProviderId)}
                  onChange={(event) => setRoutingForCapability(capability, event.target.value)}
                >
                  {draft.ai_providers.map((provider) => (
                    <option key={provider.id} value={provider.id}>
                      {provider.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ))}
        </div>
      </SectionCard>

      <SectionCard title="模型池" description="模型池只负责维护模型配置。推荐、验证和安装步骤的状态已经独立出去。">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {aiModelFilters.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setAiFilter(item.value)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  aiFilter === item.value ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {aiCapabilityOptions.map((item) => (
              <Button
                key={item.value}
                onClick={() => addAiProvider(item.value)}
                variant="outline"
                className="rounded-xl border-slate-200 bg-white"
              >
                <Plus className="mr-2 h-4 w-4" />
                新增{aiCapabilityMeta[item.value].shortLabel}
              </Button>
            ))}
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <div className="min-w-[1400px] rounded-2xl border border-slate-200 bg-white">
            <div className="grid grid-cols-[220px_140px_150px_260px_240px_80px_240px] border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs font-medium text-slate-500">
              <div>内容类型</div>
              <div>Provider</div>
              <div>Model</div>
              <div>API Key</div>
              <div>Base URL</div>
              <div className="text-center">状态</div>
              <div className="text-right">操作</div>
            </div>

            <div className="divide-y divide-slate-200">
              {visibleAiProviders.map((provider) => {
                const displayName = getProviderDisplayName(provider);
                return (
                  <div key={provider.id} className="px-4 py-4">
                    <div className="grid items-start gap-4 grid-cols-[220px_140px_150px_260px_240px_80px_240px]">
                      <div className="space-y-2">
                        <div className="flex flex-wrap gap-1.5">
                          {aiCapabilityOptions.map((item) => {
                            const checked = provider.capabilities.includes(item.value);
                            return (
                              <button
                                key={item.value}
                                type="button"
                                onClick={() => toggleCapability(provider, item.value)}
                                className={`rounded-full border px-2 py-0.5 text-[10px] font-medium transition ${
                                  checked
                                    ? "border-slate-900 bg-slate-900 text-white"
                                    : "border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:bg-slate-50"
                                }`}
                              >
                                {item.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor={`${provider.id}-provider`} className="sr-only">
                          Provider
                        </Label>
                        <select
                          id={`${provider.id}-provider`}
                          className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm"
                          value={provider.provider}
                          onChange={(event) => updateAiProvider(provider.id, { provider: event.target.value })}
                        >
                          <option value="openai">OpenAI</option>
                          <option value="deepseek">DeepSeek</option>
                          <option value="qwen">Qwen</option>
                          <option value="zhipu">智谱</option>
                          <option value="local">Local</option>
                          <option value="custom">自定义</option>
                        </select>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor={`${provider.id}-model`} className="sr-only">
                          Model
                        </Label>
                        <Input
                          id={`${provider.id}-model`}
                          placeholder="gpt-4o"
                          className="h-9 text-sm"
                          value={provider.model}
                          onChange={(event) => updateAiProvider(provider.id, { model: event.target.value })}
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor={`${provider.id}-api-key`} className="sr-only">
                          API Key
                        </Label>
                        <Input
                          id={`${provider.id}-api-key`}
                          type="password"
                          placeholder={provider.has_api_key ? "已保存" : "粘贴 Key"}
                          className="h-9 text-sm"
                          value={providerKeyDrafts[provider.id] || ""}
                          onChange={(event) =>
                            setProviderKeyDrafts((current) => ({ ...current, [provider.id]: event.target.value }))
                          }
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor={`${provider.id}-base-url`} className="sr-only">
                          Base URL
                        </Label>
                        <Input
                          id={`${provider.id}-base-url`}
                          placeholder="https://api.openai.com/v1"
                          className="h-9 text-sm"
                          value={provider.base_url}
                          onChange={(event) => updateAiProvider(provider.id, { base_url: event.target.value })}
                        />
                      </div>

                      <div className="flex h-full items-center justify-center">
                        <Switch
                          checked={provider.enabled}
                          onCheckedChange={(checked) => updateAiProvider(provider.id, { enabled: checked })}
                        />
                      </div>

                      <div className="flex items-start justify-end gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-8 rounded-md border-slate-200 bg-white px-2 text-xs"
                          onClick={() => setDefaultProvider(provider)}
                        >
                          默认
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-8 rounded-md border-rose-200 bg-white text-rose-600 hover:border-rose-300 hover:bg-rose-50 text-xs"
                          onClick={() => removeAiProvider(provider.id)}
                        >
                          删除
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          className="h-8 rounded-md bg-slate-900 text-white hover:bg-slate-800 text-xs px-3"
                          onClick={() => void saveAiProvider(provider.id)}
                        >
                          保存
                        </Button>
                      </div>
                    </div>

                    <details className="mt-4">
                      <summary className="cursor-pointer list-none text-xs font-medium text-slate-500">高级设置</summary>
                      <div className="mt-3 grid gap-3 grid-cols-[1fr_100px]">
                        <div className="space-y-2">
                          <Label htmlFor={`${provider.id}-display-name`}>显示名称</Label>
                          <Input
                            id={`${provider.id}-display-name`}
                            placeholder={displayName}
                            value={provider.display_name || provider.name}
                            onChange={(event) =>
                              updateAiProvider(provider.id, {
                                display_name: event.target.value,
                                name: event.target.value,
                              })
                            }
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor={`${provider.id}-weight`}>权重</Label>
                          <Input
                            id={`${provider.id}-weight`}
                            type="number"
                            min="1"
                            step="1"
                            value={provider.weight}
                            onChange={(event) =>
                              updateAiProvider(provider.id, { weight: Number(event.target.value) || 1 })
                            }
                          />
                        </div>
                      </div>
                    </details>
                  </div>
                );
              })}
            </div>

            {!visibleAiProviders.length ? (
              <div className="border-t border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500">
                当前筛选条件下没有模型。
              </div>
            ) : null}
          </div>
        </div>

        <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">策略与能力开关</h3>
              <p className="mt-1 text-xs text-slate-500">系统层的 AI 行为开关收敛在这里，不再散落到不同页面。</p>
            </div>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-4">
              <div>
                <div className="text-sm font-medium text-slate-900">同能力轮换</div>
                <div className="mt-1 text-xs text-slate-500">同类型模型启用轮换</div>
              </div>
              <Switch
                checked={draft.ai_routing.rotation_enabled}
                onCheckedChange={(checked) => patchAiRouting({ ...draft.ai_routing, rotation_enabled: checked })}
              />
            </div>
            <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-4">
              <div>
                <div className="text-sm font-medium text-slate-900">语义检索</div>
                <div className="mt-1 text-xs text-slate-500">控制向量检索能力</div>
              </div>
              <Switch
                checked={draft.embedding_preferences.enabled}
                onCheckedChange={(checked) => {
                  const embedding_preferences = {
                    ...draft.embedding_preferences,
                    enabled: checked,
                  };
                  patchDraft({ embedding_preferences });
                  void savePatch({ embedding_preferences });
                }}
              />
            </div>
            <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-4">
              <div>
                <div className="text-sm font-medium text-slate-900">自动整理建议</div>
                <div className="mt-1 text-xs text-slate-500">生成整理建议与规则</div>
              </div>
              <Switch
                checked={draft.auto_archive}
                onCheckedChange={(checked) => {
                  patchDraft({
                    auto_archive: checked,
                    system_config: {
                      ...draft.system_config,
                      auto_archive: checked,
                    },
                  });
                  void savePatch({ auto_archive: checked });
                }}
              />
            </div>
            <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-4">
              <div>
                <div className="text-sm font-medium text-slate-900">分析实体</div>
                <div className="mt-1 text-xs text-slate-500">抽取实体线索</div>
              </div>
              <Switch
                checked={draft.extraction_preferences.include_entities}
                onCheckedChange={(checked) => {
                  const extraction_preferences = {
                    ...draft.extraction_preferences,
                    include_entities: checked,
                  };
                  patchDraft({ extraction_preferences });
                  void savePatch({ extraction_preferences });
                }}
              />
            </div>
          </div>
        </div>
      </SectionCard>
    </div>
  );

  if (mode === "panel") {
    return shellContent;
  }

  return <PageShell>{shellContent}</PageShell>;
}
