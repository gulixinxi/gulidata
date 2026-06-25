import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { SettingsBundle } from "@/lib/settings";
import { SettingsSectionCard } from "@/components/settings/SettingsSectionCard";
import { RefreshCw } from "lucide-react";

export function AiSettingsCard({
  settings,
  onRefreshRuntime,
}: {
  settings?: SettingsBundle;
  onRefreshRuntime: () => void;
}) {
  const aiEnabled = Boolean(settings?.has_ai_api_key || settings?.ai_providers?.some((provider) => provider.enabled));
  const localEnabled = Boolean(settings?.ai_providers?.some((provider) => provider.provider === "local" && provider.enabled));

  return (
    <SettingsSectionCard title="AI 设置" description="统一管理当前 AI 模式、默认模型、本地 Ollama 和隐私边界。">
      <div className="grid grid-cols-1 sm:grid-cols-2">
        <div className="flex min-h-[72px] flex-col justify-center border-b border-r border-slate-100 px-4">
          <p className="text-xs font-medium text-slate-500">当前 AI 模式</p>
          <p className="mt-1 text-[13px] font-semibold text-slate-900">{aiEnabled ? "云端 / 本地可用" : "暂不使用 AI"}</p>
        </div>
        <div className="flex min-h-[72px] flex-col justify-center border-b border-slate-100 px-4">
          <p className="text-xs font-medium text-slate-500">当前模型</p>
          <p className="mt-1 text-[13px] font-semibold text-slate-900">{settings?.ai_model || "未设置默认模型"}</p>
        </div>
        <div className="flex min-h-[72px] flex-col justify-center border-b border-r border-slate-100 px-4">
          <p className="text-xs font-medium text-slate-500">云端模型入口</p>
          <p className="mt-1 text-[13px] font-semibold text-slate-900">DeepSeek / OpenAI / Gemini / 通义</p>
        </div>
        <div className="flex min-h-[72px] flex-col justify-center border-b border-slate-100 px-4">
          <p className="text-xs font-medium text-slate-500">本地 Ollama</p>
          <p className="mt-1 text-[13px] font-semibold text-slate-900">{localEnabled ? "本地模型已启用" : "可接入本机 Ollama"}</p>
        </div>
        <div className="flex min-h-[72px] flex-col justify-center border-r border-slate-100 px-4">
          <p className="text-xs font-medium text-slate-500">没有模型也可以先用基础规则整理</p>
          <p className="mt-1 text-[13px] font-semibold text-slate-900">先用规则整理，之后再补模型</p>
        </div>
        <div className="flex min-h-[72px] flex-col justify-center px-4">
          <p className="text-xs font-medium text-slate-500">本地模型适合隐私资料</p>
          <p className="mt-1 text-[13px] font-semibold text-slate-900">{localEnabled ? "本地模型已启用" : "可接入本机 Ollama"}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2 border-t border-slate-100 px-4 py-3">
        <Button variant="outline" size="sm" className="h-8 px-2 text-xs" onClick={onRefreshRuntime}>
          <RefreshCw className="mr-1 h-3.5 w-3.5" />
          重新检测本机配置
        </Button>
        <Button variant="outline" size="sm" className="h-8 px-2 text-xs" asChild>
          <Link href="/ai/overview">打开 AI 设置</Link>
        </Button>
        <Button variant="ghost" size="sm" className="h-8 px-2 text-xs" asChild>
          <Link href="/ai/models">模型配置</Link>
        </Button>
        <Button variant="ghost" size="sm" className="h-8 px-2 text-xs" asChild>
          <Link href="/ai/privacy">隐私模式</Link>
        </Button>
      </div>
    </SettingsSectionCard>
  );
}
