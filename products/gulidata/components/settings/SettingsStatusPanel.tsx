import type { SettingsBundle } from "@/lib/settings";
import { SettingsSectionCard } from "@/components/settings/SettingsSectionCard";
import { StatusBadge } from "@/components/common/status/StatusBadge";
import { StatusBadgeGroup } from "@/components/common/status/StatusBadgeGroup";

export function SettingsStatusPanel({ settings }: { settings?: SettingsBundle }) {
  const rollbackEnabled = settings?.onboarding_state?.safetyMode?.rollbackEnabled;
  const aiEnabled = Boolean(settings?.has_ai_api_key || settings?.ai_providers?.some((provider) => provider.enabled));

  return (
    <SettingsSectionCard title="当前状态" description="展示当前系统摘要，方便快速确认配置是否到位。">
      <div className="grid grid-cols-1 sm:grid-cols-2">
        <div className="flex min-h-[72px] flex-col justify-center border-b border-r border-slate-100 px-4">
          <p className="text-xs font-medium text-slate-500">工作空间</p>
          <p className="mt-1 text-[13px] font-semibold text-slate-900">{settings?.workspace_name || "默认空间"}</p>
        </div>
        <div className="flex min-h-[72px] flex-col justify-center border-b border-slate-100 px-4">
          <p className="text-xs font-medium text-slate-500">AI 模式</p>
          <p className="mt-1 text-[13px] font-semibold text-slate-900">{aiEnabled ? "云端 / 本地可用" : "暂不使用 AI"}</p>
        </div>
        <div className="flex min-h-[72px] flex-col justify-center border-b border-r border-slate-100 px-4">
          <p className="text-xs font-medium text-slate-500">当前模型</p>
          <p className="mt-1 text-[13px] font-semibold text-slate-900">{settings?.ai_model || "未设置，暂用基础规则"}</p>
        </div>
        <div className="flex min-h-[72px] flex-col justify-center border-b border-slate-100 px-4">
          <p className="text-xs font-medium text-slate-500">资料库路径</p>
          <p className="mt-1 text-[13px] font-semibold text-slate-900">{settings?.home_page || "/assets"}</p>
        </div>
        <div className="flex min-h-[72px] flex-col justify-center border-r border-slate-100 px-4">
          <p className="text-xs font-medium text-slate-500">回滚状态</p>
          <p className="mt-1 text-[13px] font-semibold text-slate-900">{rollbackEnabled ? "已开启" : "未开启"}</p>
        </div>
        <div className="flex min-h-[72px] flex-col justify-center px-4">
          <p className="text-xs font-medium text-slate-500">安全模式</p>
          <p className="mt-1 text-[13px] font-semibold text-slate-900">默认不删除原文件</p>
        </div>
      </div>
      <div className="border-t border-slate-100 px-4 py-3">
        <StatusBadgeGroup>
          <StatusBadge variant="muted">工作空间：{settings?.workspace_name || "默认空间"}</StatusBadge>
          <StatusBadge variant={aiEnabled ? "mode" : "muted"}>AI 模式：{aiEnabled ? "云端 / 本地可用" : "暂不使用 AI"}</StatusBadge>
          <StatusBadge variant="muted">当前模型：{settings?.ai_model || "未设置，暂用基础规则"}</StatusBadge>
          <StatusBadge variant="muted">回滚状态：{rollbackEnabled ? "已开启" : "未开启"}</StatusBadge>
        </StatusBadgeGroup>
      </div>
    </SettingsSectionCard>
  );
}
