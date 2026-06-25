import type { SettingsBundle } from "@/lib/settings";
import { SettingsSectionCard } from "@/components/settings/SettingsSectionCard";
import { StatusBadge } from "@/components/common/status/StatusBadge";
import { StatusBadgeGroup } from "@/components/common/status/StatusBadgeGroup";
import { SafetyNotice } from "@/components/common/status/SafetyNotice";

export function WorkspaceSettingsCard({ settings }: { settings?: SettingsBundle }) {
  const rollbackEnabled = settings?.onboarding_state?.safetyMode?.rollbackEnabled;

  return (
    <SettingsSectionCard title="工作空间" description="统一管理安全模式、资料库路径、归档策略和回滚记录。">
      <div className="grid grid-cols-1 sm:grid-cols-2">
        <div className="flex min-h-[72px] flex-col justify-center border-b border-r border-slate-100 px-4">
          <p className="text-xs font-medium text-slate-500">默认空间</p>
          <p className="mt-1 text-[13px] font-semibold text-slate-900">{settings?.workspace_name || "默认空间"}</p>
        </div>
        <div className="flex min-h-[72px] flex-col justify-center border-b border-slate-100 px-4">
          <p className="text-xs font-medium text-slate-500">资料库路径</p>
          <p className="mt-1 text-[13px] font-semibold text-slate-900">{settings?.home_page || "/assets"}</p>
        </div>
        <div className="flex min-h-[72px] flex-col justify-center border-b border-r border-slate-100 px-4">
          <p className="text-xs font-medium text-slate-500">默认不删除原文件</p>
          <p className="mt-1 text-[13px] font-semibold text-slate-900">是</p>
        </div>
        <div className="flex min-h-[72px] flex-col justify-center border-b border-slate-100 px-4">
          <p className="text-xs font-medium text-slate-500">确认后才会归档</p>
          <p className="mt-1 text-[13px] font-semibold text-slate-900">{settings?.auto_archive ? "自动归档已开启" : "确认后归档"}</p>
        </div>
        <div className="flex min-h-[72px] flex-col justify-center border-r border-slate-100 px-4">
          <p className="text-xs font-medium text-slate-500">回滚记录</p>
          <p className="mt-1 text-[13px] font-semibold text-slate-900">
            {rollbackEnabled === true ? "已开启" : rollbackEnabled === false ? "未开启" : "待配置"}
          </p>
        </div>
        <div className="flex min-h-[72px] flex-col justify-center px-4">
          <p className="text-xs font-medium text-slate-500">状态说明</p>
          <p className="mt-1 text-[13px] font-semibold text-slate-900">整理记录可帮助你回看和回滚</p>
        </div>
      </div>
      <div className="border-t border-slate-100 px-4 py-3">
        <StatusBadgeGroup>
          <StatusBadge variant="safe">默认不删除原文件</StatusBadge>
          <StatusBadge variant="safe">确认后才会归档</StatusBadge>
          <StatusBadge variant={rollbackEnabled ? "safe" : "muted"}>回滚记录：{rollbackEnabled ? "已开启" : "未开启"}</StatusBadge>
          <StatusBadge variant="muted">资料库路径：{settings?.home_page || "/assets"}</StatusBadge>
        </StatusBadgeGroup>
        <SafetyNotice compact className="mt-3" title="安全提示" />
      </div>
    </SettingsSectionCard>
  );
}
