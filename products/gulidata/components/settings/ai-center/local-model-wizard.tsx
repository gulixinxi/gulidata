"use client";

import { useState } from "react";
import {
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Cpu,
  Download,
  Loader2,
  Play,
  Shield,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type {
  LocalModelDownloadTask,
  ModelRecommendation,
  ModelRuntimeStatus,
  OllamaInstallerDownloadTask,
  ResourceProfile,
} from "@/lib/api/settings";
import { HardwareStatusCard } from "./hardware-status-card";
import { ModelInstallProgress } from "./model-install-progress";
import { ModelRecommendCard } from "./model-recommend-card";
import { OllamaStatusCard } from "./ollama-status-card";

type WizardStep = "hardware" | "runtime" | "model" | "download" | "test";

interface LocalModelWizardProps {
  resourceProfile: ResourceProfile | undefined;
  runtimeStatus: ModelRuntimeStatus | undefined;
  modelRecommendation: ModelRecommendation | undefined;
  isLoadingProfile: boolean;
  isLoadingStatus: boolean;
  isLoadingRec: boolean;
  isDetecting: boolean;
  onDetect: () => void;
  onInstall: (modelId: string) => void;
  onTest: (modelId: string) => Promise<{ success: boolean; message: string; detail?: string }>;
  downloadingModel: string | null;
  downloadTask: LocalModelDownloadTask | undefined;
  onCloseDownload: () => void;
  onRetryDownload?: (taskId: string) => void;
  isRetryingDownload?: boolean;
  installerTask?: OllamaInstallerDownloadTask;
  onDownloadInstaller?: () => void;
  onRetryInstaller?: (taskId: string) => void;
  isDownloadingInstaller?: boolean;
  isRetryingInstaller?: boolean;
}

const STEPS: { key: WizardStep; label: string; icon: typeof Cpu }[] = [
  { key: "hardware", label: "检测硬件", icon: Cpu },
  { key: "runtime", label: "检测环境", icon: Sparkles },
  { key: "model", label: "选择模型", icon: Download },
  { key: "download", label: "下载模型", icon: Download },
  { key: "test", label: "测试启用", icon: Play },
];

export function LocalModelWizard({
  resourceProfile,
  runtimeStatus,
  modelRecommendation,
  isLoadingProfile,
  isLoadingRec,
  isDetecting,
  onDetect,
  onInstall,
  onTest,
  downloadingModel,
  downloadTask,
  onCloseDownload,
  onRetryDownload,
  isRetryingDownload,
  installerTask,
  onDownloadInstaller,
  onRetryInstaller,
  isDownloadingInstaller,
  isRetryingInstaller,
}: LocalModelWizardProps) {
  const detectedModels = runtimeStatus?.local?.detected_models || [];
  const alreadyConfigured = Boolean(runtimeStatus?.local?.reachable && detectedModels.length);
  const [currentStep, setCurrentStep] = useState<WizardStep>(alreadyConfigured ? "test" : "hardware");
  const [selectedModel, setSelectedModel] = useState<string | null>(detectedModels[0] || null);
  const [completedSteps, setCompletedSteps] = useState<Set<WizardStep>>(
    alreadyConfigured ? new Set(["hardware", "runtime", "model", "download"]) : new Set(),
  );
  const [isComplete, setIsComplete] = useState(false);
  const [testState, setTestState] = useState<{
    status: "idle" | "testing" | "success" | "error";
    message: string;
  }>({ status: "idle", message: "" });
  const isOllamaReady = runtimeStatus?.local?.reachable ?? false;
  const stepIndex = STEPS.findIndex((step) => step.key === currentStep);

  const goNext = () => {
    if (stepIndex < STEPS.length - 1) {
      setCompletedSteps((previous) => new Set([...previous, currentStep]));
      setCurrentStep(STEPS[stepIndex + 1].key);
    }
  };
  const goBack = () => {
    if (stepIndex > 0) setCurrentStep(STEPS[stepIndex - 1].key);
  };
  const finish = () => {
    setCompletedSteps((previous) => new Set([...previous, "test"]));
    setIsComplete(true);
  };
  const testSelectedModel = async () => {
    if (!selectedModel) return;
    setTestState({ status: "testing", message: `正在测试 ${selectedModel}，通常需要几秒钟...` });
    const result = await onTest(selectedModel);
    setTestState({
      status: result.success ? "success" : "error",
      message: result.detail || result.message,
    });
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-6 py-4">
        <div className="flex items-center gap-2">
          <Shield className="h-5 w-5 text-emerald-600" />
          <span className="text-sm font-semibold text-slate-900">
            {alreadyConfigured ? "本地模型管理" : "本地模型安装向导"}
          </span>
        </div>
        <div className="flex items-center gap-1">
          {STEPS.map((step, index) => {
            const Icon = step.icon;
            const isActive = step.key === currentStep;
            const isDone = completedSteps.has(step.key) || index < stepIndex;
            return (
              <div key={step.key} className="flex items-center gap-1">
                <div
                  className={
                    "flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium " +
                    (isDone
                      ? "bg-emerald-100 text-emerald-700"
                      : isActive
                        ? "bg-slate-900 text-white"
                        : "bg-slate-100 text-slate-400")
                  }
                >
                  <Icon className="h-3 w-3" />
                  {step.label}
                </div>
                {index < STEPS.length - 1 && <ChevronRight className="h-3 w-3 text-slate-300" />}
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-6">
        {currentStep === "hardware" && (
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">第一步：检测本机硬件</h3>
            <p className="text-xs text-slate-500">检测 GPU、内存、磁盘空间，确定适合的模型规格</p>
            <HardwareStatusCard profile={resourceProfile} isLoading={isLoadingProfile} />
            <div className="flex justify-end">
              <Button onClick={goNext} className="rounded-xl bg-slate-900 text-white hover:bg-slate-800">
                下一步 <ChevronRight className="ml-1 h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

        {currentStep === "runtime" && (
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">第二步：检测 Ollama 运行环境</h3>
            <p className="text-xs text-slate-500">检查 Ollama 是否已安装并正常运行</p>
            <OllamaStatusCard
              status={runtimeStatus?.local}
              onDetect={onDetect}
              isDetecting={isDetecting}
              installerTask={installerTask}
              onDownloadInstaller={onDownloadInstaller}
              onRetryInstaller={onRetryInstaller}
              isDownloadingInstaller={isDownloadingInstaller}
              isRetryingInstaller={isRetryingInstaller}
            />
            <div className="flex justify-between">
              <Button onClick={goBack} variant="outline" className="rounded-xl">
                <ArrowLeft className="mr-1 h-4 w-4" />上一步
              </Button>
              <Button onClick={goNext} disabled={!isOllamaReady} className="rounded-xl bg-slate-900 text-white hover:bg-slate-800">
                下一步 <ChevronRight className="ml-1 h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

        {currentStep === "model" && (
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">第三步：选择要使用的模型</h3>
            <p className="text-xs text-slate-500">选择已安装模型，或安装一个更适合当前硬件的模型</p>
            <ModelRecommendCard
              recommendation={modelRecommendation}
              isLoading={isLoadingRec}
              onSelect={setSelectedModel}
              onInstall={onInstall}
              downloadingModel={downloadingModel}
              detectedModels={detectedModels}
              hasGpu={resourceProfile?.gpu.present}
            />
            <div className="flex justify-between">
              <Button onClick={goBack} variant="outline" className="rounded-xl">
                <ArrowLeft className="mr-1 h-4 w-4" />上一步
              </Button>
              <Button
                onClick={goNext}
                disabled={!selectedModel || !detectedModels.includes(selectedModel)}
                className="rounded-xl bg-slate-900 text-white hover:bg-slate-800"
              >
                下一步 <ChevronRight className="ml-1 h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

        {currentStep === "download" && (
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">第四步：确认模型已下载</h3>
            <p className="text-xs text-slate-500">下载过程会显示进度；已安装模型可以直接继续</p>
            {downloadTask && (
              <ModelInstallProgress
                task={downloadTask}
                onClose={onCloseDownload}
                onRetry={onRetryDownload}
                isRetrying={isRetryingDownload}
              />
            )}
            {!downloadTask && selectedModel && detectedModels.includes(selectedModel) && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                {selectedModel} 已安装，无需重复下载
              </div>
            )}
            <div className="flex justify-between">
              <Button onClick={goBack} variant="outline" className="rounded-xl">
                <ArrowLeft className="mr-1 h-4 w-4" />上一步
              </Button>
              <Button
                onClick={goNext}
                disabled={!selectedModel || !detectedModels.includes(selectedModel)}
                className="rounded-xl bg-slate-900 text-white hover:bg-slate-800"
              >
                下一步 <ChevronRight className="ml-1 h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

        {currentStep === "test" && (
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">第五步：测试并启用</h3>
            <p className="text-xs text-slate-500">运行简单测试，确认模型可以正常推理</p>
            <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-slate-200 bg-white p-8">
              <div className="rounded-full bg-emerald-100 p-4">
                {isComplete ? <CheckCircle2 className="h-8 w-8 text-emerald-600" /> : <Play className="h-8 w-8 text-emerald-600" />}
              </div>
              <div className="text-center">
                <p className="text-sm font-medium text-slate-900">
                  {isComplete ? "本地模型配置完成" : "模型已准备就绪"}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {selectedModel} {isComplete ? "已验证并可用于本地任务" : "已在本地运行，可以开始测试"}
                </p>
              </div>
              {!isComplete && (
                <Button
                  onClick={() => void testSelectedModel()}
                  disabled={!selectedModel || testState.status === "testing"}
                  className="rounded-xl bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  {testState.status === "testing" ? (
                    <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                  ) : (
                    <Play className="mr-1 h-4 w-4" />
                  )}
                  {testState.status === "testing" ? "测试中..." : "测试模型"}
                </Button>
              )}
            </div>
            {testState.status !== "idle" && (
              <div
                className={
                  "flex items-start gap-2 rounded-xl border p-4 text-sm " +
                  (testState.status === "success"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : testState.status === "error"
                      ? "border-red-200 bg-red-50 text-red-700"
                      : "border-blue-200 bg-blue-50 text-blue-700")
                }
              >
                {testState.status === "testing" ? (
                  <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin" />
                ) : testState.status === "success" ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <div>
                  <p className="font-medium">
                    {testState.status === "testing"
                      ? "正在验证模型"
                      : testState.status === "success"
                        ? "模型测试成功"
                        : "模型测试失败"}
                  </p>
                  <p className="mt-1 text-xs opacity-90">{testState.message}</p>
                </div>
              </div>
            )}
            <div className="flex justify-between">
              <Button onClick={goBack} variant="outline" className="rounded-xl">
                <ArrowLeft className="mr-1 h-4 w-4" />上一步
              </Button>
              <Button onClick={finish} disabled={isComplete || testState.status !== "success"} className="rounded-xl bg-emerald-600 text-white hover:bg-emerald-700">
                {isComplete ? "已完成" : "完成向导"}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
