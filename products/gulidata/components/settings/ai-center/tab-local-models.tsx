"use client";

import { useEffect, useState } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  Bot,
  CheckCircle2,
  Cpu,
  Database,
  Download,
  FolderOpen,
  Gauge,
  HardDrive,
  Loader2,
  MemoryStick,
  MoreHorizontal,
  Play,
  RefreshCw,
  ShieldCheck,
  Star,
  Trash2,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  useDownloadLocalModel,
  useDownloadOllamaInstaller,
  useLocalModelDownloadTask,
  useModelRecommendation,
  useModelRuntimeStatus,
  useModelSetupState,
  useOllamaInstallerDownloadTask,
  useRetryLocalModelDownload,
  useRetryOllamaInstallerDownload,
  useResourceProfile,
  useUpdateModelSetupState,
  useVerifyModelSetup,
} from "@/lib/api/settings";
import { LocalModelWizard } from "./local-model-wizard";
import { LOCAL_MODELS, type LocalModelDef } from "./model-recommend-card";

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

function formatGB(value?: number | null) {
  return value ? `${Number(value.toFixed(1))}GB` : "未获取";
}

const TIER_STYLE: Record<LocalModelDef["tier"], { label: string; className: string }> = {
  fast: { label: "快速", className: "bg-blue-50 text-blue-700" },
  balanced: { label: "均衡", className: "bg-emerald-50 text-emerald-700" },
  quality: { label: "高质量", className: "bg-violet-50 text-violet-700" },
};

function modelDescription(modelId: string) {
  return LOCAL_MODELS.find((model) => model.id === modelId)?.description || "已安装的本地推理模型";
}

export function TabLocalModels() {
  const [showWizard, setShowWizard] = useState(false);
  const [selectedModel, setSelectedModel] = useState<string | null>(null);
  const [ollamaInstallerTaskId, setOllamaInstallerTaskId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState("运行状态来自本机 Ollama 与 GuliData 后端。");
  const resourceProfile = useResourceProfile();
  const runtimeStatus = useModelRuntimeStatus();
  const modelRecommendation = useModelRecommendation();
  const modelSetup = useModelSetupState();
  const updateModelSetup = useUpdateModelSetupState();
  const downloadModel = useDownloadLocalModel();
  const retryDownload = useRetryLocalModelDownload();
  const downloadOllamaInstaller = useDownloadOllamaInstaller();
  const retryOllamaInstaller = useRetryOllamaInstallerDownload();
  const verifyModel = useVerifyModelSetup();
  const downloadTask = useLocalModelDownloadTask(downloadModel.data?.task?.task_id);
  const ollamaInstallerTask = useOllamaInstallerDownloadTask(ollamaInstallerTaskId);

  const installedModels = runtimeStatus.data?.local.detected_models || [];
  const defaultModel = modelSetup.data?.preferred_local_model || installedModels[0] || null;
  const isOllamaReady = runtimeStatus.data?.local.reachable ?? false;
  const isRuntimeDetecting = runtimeStatus.isLoading || (runtimeStatus.isFetching && !runtimeStatus.data);
  const downloadingModel =
    downloadModel.isPending || downloadTask.data?.status === "queued" || downloadTask.data?.status === "running"
      ? selectedModel
      : null;

  useEffect(() => {
    if (!runtimeStatus.data || runtimeStatus.isFetching) return;
    const modelCount = runtimeStatus.data.local.detected_models.length;
    setStatusMessage(
      runtimeStatus.data.local.reachable
        ? `检测完成：Ollama 已连接，发现 ${modelCount} 个本地模型。`
        : "检测完成：Ollama 当前未连接，请检查服务状态。",
    );
  }, [runtimeStatus.data, runtimeStatus.isFetching]);

  async function refreshDetection() {
    setStatusMessage("正在刷新 Ollama、硬件和模型状态...");
    try {
      const [runtime] = await Promise.all([
        runtimeStatus.refetch(),
        resourceProfile.refetch(),
        modelRecommendation.refetch(),
        modelSetup.refetch(),
      ]);
      setStatusMessage(
        runtime.data?.local.reachable
          ? `检测完成：Ollama 已连接，发现 ${runtime.data.local.detected_models.length} 个本地模型。`
          : "检测完成：Ollama 当前未连接，请检查服务状态。",
      );
    } catch (error) {
      setStatusMessage(errorMessage(error, "刷新检测失败，请确认桌面端后端服务已启动。"));
    }
  }

  async function installModel(model: string) {
    setSelectedModel(model);
    setStatusMessage(`正在创建 ${model} 下载任务...`);
    try {
      const result = await downloadModel.mutateAsync({ model });
      setStatusMessage(result.message);
    } catch (error) {
      setStatusMessage(errorMessage(error, "模型安装失败，请检查 Ollama 和网络状态。"));
    }
  }

  async function retryModelDownload(taskId: string) {
    setStatusMessage("正在重新创建模型下载任务...");
    try {
      const result = await retryDownload.mutateAsync({ taskId });
      setSelectedModel(result.task?.model || selectedModel);
      setStatusMessage(result.message);
    } catch (error) {
      setStatusMessage(errorMessage(error, "模型重试下载失败，请检查 Ollama 和网络状态。"));
    }
  }

  async function downloadInstaller() {
    setStatusMessage("正在创建 Ollama 安装包下载任务...");
    try {
      const result = await downloadOllamaInstaller.mutateAsync({
        downloadUrl: runtimeStatus.data?.local.download_url,
      });
      setOllamaInstallerTaskId(result.task?.task_id || null);
      setStatusMessage(result.message);
    } catch (error) {
      setStatusMessage(errorMessage(error, "Ollama 安装包下载失败，请检查网络或打开官网下载。"));
    }
  }

  async function retryInstaller(taskId: string) {
    setStatusMessage("正在重新下载 Ollama 安装包...");
    try {
      const result = await retryOllamaInstaller.mutateAsync({ taskId });
      setOllamaInstallerTaskId(result.task?.task_id || taskId);
      setStatusMessage(result.message);
    } catch (error) {
      setStatusMessage(errorMessage(error, "Ollama 安装包重试失败，请检查网络或打开官网下载。"));
    }
  }

  async function testModel(model: string) {
    setSelectedModel(model);
    setStatusMessage(`正在测试 ${model}，通常需要几秒钟...`);
    try {
      const result = await verifyModel.mutateAsync({
        source: "local",
        provider: "local",
        model,
        base_url: runtimeStatus.data?.local.base_url,
      });
      setStatusMessage(result.success ? `${model} 测试成功，可以正常推理。` : result.message);
      return { success: result.success, message: result.message, detail: result.detail };
    } catch (error) {
      const message = errorMessage(error, "模型测试失败，请确认模型已经下载完成。");
      setStatusMessage(message);
      return { success: false, message };
    }
  }

  async function setDefaultModel(model: string) {
    setStatusMessage(`正在将 ${model} 设为默认本地模型...`);
    try {
      await updateModelSetup.mutateAsync({ preferred_local_model: model });
      setStatusMessage(`${model} 已设为默认本地模型。`);
    } catch (error) {
      setStatusMessage(errorMessage(error, "设置默认模型失败。"));
    }
  }

  if (showWizard) {
    return (
      <LocalModelWizard
        resourceProfile={resourceProfile.data}
        runtimeStatus={runtimeStatus.data}
        modelRecommendation={modelRecommendation.data}
        isLoadingProfile={resourceProfile.isLoading}
        isLoadingStatus={runtimeStatus.isLoading}
        isLoadingRec={modelRecommendation.isLoading}
        isDetecting={runtimeStatus.isFetching}
        onDetect={() => void refreshDetection()}
        onInstall={(modelId) => void installModel(modelId)}
        onTest={testModel}
        downloadingModel={downloadingModel}
        downloadTask={downloadTask.data || downloadModel.data?.task}
        onCloseDownload={() => setShowWizard(false)}
        onRetryDownload={(taskId) => void retryModelDownload(taskId)}
        isRetryingDownload={retryDownload.isPending}
        installerTask={ollamaInstallerTask.data || downloadOllamaInstaller.data?.task}
        onDownloadInstaller={() => void downloadInstaller()}
        onRetryInstaller={(taskId) => void retryInstaller(taskId)}
        isDownloadingInstaller={downloadOllamaInstaller.isPending}
        isRetryingInstaller={retryOllamaInstaller.isPending}
      />
    );
  }

  const summaryItems = [
    {
      label: "Ollama 状态",
      value: isRuntimeDetecting ? "检测中" : isOllamaReady ? "已连接" : "未连接",
      detail: isRuntimeDetecting ? "正在连接本机 Ollama" : runtimeStatus.data?.local.base_url || "等待检测",
      icon: Bot,
      active: isOllamaReady,
    },
    {
      label: "已安装模型",
      value: isRuntimeDetecting ? "检测中" : `${installedModels.length} 个`,
      detail: isRuntimeDetecting ? "正在读取 Ollama 模型列表" : defaultModel ? `默认：${defaultModel}` : "尚未设置默认模型",
      icon: Database,
      active: installedModels.length > 0,
    },
    {
      label: "GPU",
      value: resourceProfile.data?.gpu.present ? resourceProfile.data.gpu.name : "未检测到",
      detail: resourceProfile.data?.gpu.present ? `显存 ${formatGB(resourceProfile.data.gpu.memoryGB)}` : "优先使用轻量模型",
      icon: Gauge,
      active: resourceProfile.data?.gpu.present ?? false,
    },
    {
      label: "CPU",
      value: resourceProfile.data?.cpu.model || `${resourceProfile.data?.cpu.cores || 0} 核心`,
      detail: resourceProfile.data?.cpu.model ? `${resourceProfile.data.cpu.cores} 核心` : "型号未获取",
      icon: Cpu,
      active: true,
    },
    {
      label: "内存",
      value: formatGB(resourceProfile.data?.memory.totalGB),
      detail: `可用 ${formatGB(resourceProfile.data?.memory.availableGB)}`,
      icon: MemoryStick,
      active: true,
    },
    {
      label: "模型目录",
      value: "~/.ollama/models",
      detail: runtimeStatus.data?.local.executable_path ?? "Ollama 默认模型目录",
      icon: FolderOpen,
      active: true,
    },
  ];

  return (
    <div className="flex flex-col gap-3">
      <section className="flex min-h-[78px] flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-950">本地模型</h1>
          <p className="mt-1 text-sm text-slate-500">安装和管理本地 AI 模型，保护数据隐私。</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void refreshDetection()}
            disabled={runtimeStatus.isFetching}
          >
            <RefreshCw className={`mr-1.5 h-4 w-4 ${runtimeStatus.isFetching ? "animate-spin" : ""}`} />
            刷新检测
          </Button>
          <Button size="sm" onClick={() => setShowWizard(true)} className="bg-slate-900 text-white hover:bg-slate-800">
            <Wrench className="mr-1.5 h-4 w-4" />
            管理模型
          </Button>
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {summaryItems.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="flex h-[72px] min-w-0 flex-col justify-center border-b border-r border-slate-100 px-4">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                  <Icon className={`h-3.5 w-3.5 ${item.active ? "text-emerald-600" : "text-slate-400"}`} />
                  {item.label}
                </div>
                <p className="mt-1 truncate text-[13px] font-semibold text-slate-900" title={item.value ?? ""}>{item.value}</p>
                <p className="mt-0.5 truncate text-xs text-slate-400" title={item.detail ?? ""}>{item.detail}</p>
              </div>
            );
          })}
        </div>
        <div className="border-t border-slate-100 bg-slate-50/60 px-3 py-1.5 text-xs text-slate-500">{statusMessage}</div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2">
        <div className="flex items-center gap-2 text-sm text-emerald-800">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span><strong>隐私保护：</strong>合同、报价单、客户资料、内部文档优先本地处理，不上传云端。</span>
        </div>
        <Button variant="ghost" size="sm" onClick={() => setStatusMessage("当前策略：敏感资料优先使用本地模型处理。")} className="h-7 text-emerald-700 hover:bg-emerald-100">
          查看策略
        </Button>
      </div>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
          <h2 className="text-sm font-semibold text-slate-900">已安装模型</h2>
          <span className="text-xs text-slate-400">{installedModels.length} 个模型</span>
        </div>
        {isRuntimeDetecting ? (
          <div className="flex items-center justify-center gap-2 px-4 py-6 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            正在检测本机 Ollama 与已安装模型...
          </div>
        ) : installedModels.length === 0 ? (
          <div className="px-4 py-6 text-center text-sm text-slate-500">暂无已安装模型，请从推荐列表中选择安装。</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {installedModels.map((model) => {
              const isDefault = defaultModel === model;
              const isTesting = verifyModel.isPending && selectedModel === model;
              return (
                <div key={model} className="grid min-h-[58px] items-center gap-3 px-4 py-2 md:grid-cols-[minmax(220px,1fr)_auto_auto]">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-semibold text-slate-900">{model}</p>
                      {isDefault && <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-xs font-medium text-emerald-700">默认</span>}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-slate-500">{modelDescription(model)}</p>
                  </div>
                  <span className="flex w-fit items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 text-xs font-medium text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />已安装
                  </span>
                  <div className="flex flex-wrap justify-end gap-1.5">
                    <Button variant="outline" size="sm" onClick={() => void testModel(model)} disabled={isTesting} className="h-7 px-2 text-xs">
                      {isTesting ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : <Play className="mr-1 h-3 w-3" />}测试
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => void setDefaultModel(model)} disabled={isDefault || updateModelSetup.isPending} className="h-7 px-2 text-xs">
                      <Star className="mr-1 h-3 w-3" />{isDefault ? "当前默认" : "设为默认"}
                    </Button>
                    <DropdownMenu.Root>
                      <DropdownMenu.Trigger asChild>
                        <Button variant="ghost" size="icon" className="h-7 w-7" title="更多操作">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenu.Trigger>
                      <DropdownMenu.Portal>
                        <DropdownMenu.Content align="end" sideOffset={4} className="z-50 min-w-32 rounded-lg border border-slate-200 bg-white p-1 shadow-lg">
                          <DropdownMenu.Item disabled className="flex cursor-not-allowed items-center gap-2 rounded px-2 py-1.5 text-xs text-slate-400 outline-none">
                            <Trash2 className="h-3.5 w-3.5" />删除模型
                          </DropdownMenu.Item>
                        </DropdownMenu.Content>
                      </DropdownMenu.Portal>
                    </DropdownMenu.Root>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
          <h2 className="text-sm font-semibold text-slate-900">本地模型推荐</h2>
          <span className="text-xs text-slate-400">{LOCAL_MODELS.length} 个可选模型</span>
        </div>
        <div className="overflow-x-auto">
          <div className="min-w-[1050px]">
            <div className="grid grid-cols-[220px_88px_minmax(220px,1fr)_180px_90px_190px] gap-3 border-b border-slate-200 bg-slate-50/70 px-4 py-2 text-xs font-medium text-slate-500">
              <span>模型名称</span><span>推荐等级</span><span>适用场景</span><span>规格要求</span><span>状态</span><span className="text-right">操作</span>
            </div>
            <div className="divide-y divide-slate-100">
              {LOCAL_MODELS.map((model) => {
                const tier = TIER_STYLE[model.tier];
                const isInstalled = installedModels.includes(model.id);
                const isDefault = defaultModel === model.id;
                const isDownloading = downloadingModel === model.id;
                const isTesting = verifyModel.isPending && selectedModel === model.id;
                return (
                  <div key={model.id} className="grid min-h-[64px] grid-cols-[220px_88px_minmax(220px,1fr)_180px_90px_190px] items-center gap-3 px-4 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{model.name}</p>
                      <p className="mt-0.5 truncate text-xs text-slate-500">{model.description}</p>
                    </div>
                    <div><span className={`rounded px-1.5 py-0.5 text-xs ${tier.className}`}>{tier.label}</span></div>
                    <div className="flex min-w-0 flex-wrap items-center gap-1">
                      {model.bestFor.map((tag) => <span key={tag} className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">{tag}</span>)}
                    </div>
                    <div className="text-xs leading-5 text-slate-500">
                      <span>{model.size} · 内存 ≥{model.minMemoryGB}GB</span>
                      <span className="block">{model.minVRAMGB > 0 ? `显存 ≥${model.minVRAMGB}GB` : "无需独立显卡"}</span>
                    </div>
                    <div>
                      <span className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium ${isDefault ? "bg-emerald-100 text-emerald-700" : isInstalled ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                        {isDefault ? "默认" : isInstalled ? "已安装" : "未安装"}
                      </span>
                    </div>
                    <div className="flex justify-end gap-1.5">
                      {isInstalled ? (
                        <>
                          <Button variant="outline" size="sm" onClick={() => void testModel(model.id)} disabled={isTesting} className="h-7 px-2 text-xs">
                            {isTesting ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : <Play className="mr-1 h-3 w-3" />}测试
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => void setDefaultModel(model.id)} disabled={isDefault || updateModelSetup.isPending} className="h-7 px-2 text-xs">
                            <Star className="mr-1 h-3 w-3" />{isDefault ? "当前默认" : "设为默认"}
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button size="sm" onClick={() => void installModel(model.id)} disabled={isDownloading} className="h-7 bg-slate-900 px-2 text-xs text-white hover:bg-slate-800">
                            {isDownloading ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : <Download className="mr-1 h-3 w-3" />}{isDownloading ? "安装中" : "安装"}
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => setStatusMessage(`${model.name}：${model.description}；体积 ${model.size}，内存要求 ≥${model.minMemoryGB}GB。`)} className="h-7 px-2 text-xs">详情</Button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {downloadTask.data && (
        <div className="flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-700">
          <HardDrive className="h-3.5 w-3.5" />
          {downloadTask.data.message || `${downloadTask.data.model} 下载任务：${downloadTask.data.status}`}
        </div>
      )}
    </div>
  );
}
