"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useSettings, useUpdateSettings } from "@/lib/api/settings";
import { openExternalUrl } from "@/lib/runtime/local-shell";
import { defaultStoredOnboardingState, readStoredOnboardingState, requestOnboardingOpen, writeStoredOnboardingState } from "@/lib/onboarding-storage";
import { PageShell } from "@/components/system/page-shell";
import { SettingsPageHeader } from "@/components/settings/SettingsPageHeader";
import { WorkspaceSettingsCard } from "@/components/settings/WorkspaceSettingsCard";
import { AiSettingsCard } from "@/components/settings/AiSettingsCard";
import { DirectoryScanSettingsCard } from "@/components/settings/DirectoryScanSettingsCard";
import { AppearanceSearchSettingsCard } from "@/components/settings/AppearanceSearchSettingsCard";
import { AboutSupportSettingsCard } from "@/components/settings/AboutSupportSettingsCard";
import { OnboardingTestActions } from "@/components/settings/OnboardingTestActions";
import { SettingsStatusPanel } from "@/components/settings/SettingsStatusPanel";
import { SafetyNotice } from "@/components/common/status/SafetyNotice";

export default function SettingsPage() {
  const router = useRouter();
  const { data: settings } = useSettings();
  const updateSettings = useUpdateSettings();
  const [supportMessage, setSupportMessage] = useState("客服信息仅用于售后反馈和谷粒系产品服务。");

  async function copyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      setSupportMessage(`${label}已复制。`);
    } catch {
      setSupportMessage(`复制失败，请手动复制：${text}`);
    }
  }

  async function openSupportUrl(url: string, fallbackMessage: string) {
    const result = await openExternalUrl(url);
    setSupportMessage(result.ok ? fallbackMessage : result.message || "打开失败，请检查本机默认应用。");
  }

  function reopenOnboarding() {
    const stored = readStoredOnboardingState() || defaultStoredOnboardingState;
    const nextStep = stored.completed ? "choose_mode" : "current";
    requestOnboardingOpen(nextStep);
    void updateSettings.mutateAsync({ onboarding_state: stored }).catch(() => undefined);
    setSupportMessage("已重新打开首次使用引导，返回首页后将恢复到上次步骤。");
    router.push("/");
  }

  function resetOnboardingForTest() {
    requestOnboardingOpen("choose_mode");
    writeStoredOnboardingState(defaultStoredOnboardingState);
    void updateSettings.mutateAsync({ onboarding_state: defaultStoredOnboardingState }).catch(() => undefined);
    setSupportMessage("已重置引导状态，仅用于测试。返回首页后会重新进入新用户状态。");
    router.push("/");
  }

  return (
    <PageShell>
      <div className="flex flex-col gap-4 pb-6">
        <SettingsPageHeader onOpenOnboarding={reopenOnboarding} />

        <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs leading-5 text-slate-500">
          {supportMessage}
        </div>

        <section className="grid gap-4 xl:grid-cols-2">
          <div className="flex flex-col gap-4">
            <WorkspaceSettingsCard settings={settings} />
            <OnboardingTestActions onReopen={reopenOnboarding} onReset={resetOnboardingForTest} />
          </div>
          <SettingsStatusPanel settings={settings} />
        </section>

        <section className="grid gap-4 xl:grid-cols-2">
          <AiSettingsCard settings={settings} onRefreshRuntime={() => router.refresh()} />
          <DirectoryScanSettingsCard settings={settings} />
        </section>

        <section className="grid gap-4 xl:grid-cols-2">
          <AppearanceSearchSettingsCard settings={settings} />
          <AboutSupportSettingsCard onCopyText={copyText} onOpenUrl={openSupportUrl} />
        </section>

        <SafetyNotice
          title="安全提示"
          compact
          items={[
            "当前只是预览，不会移动文件。",
            "确认后才会归档。",
            "默认不删除原文件。",
            "移动、复制、重命名前会生成整理记录。",
            "已开启回滚记录，可查看整理历史。",
            "本地兜底 / 演示建议不会伪装成真实执行。",
          ]}
        />
      </div>
    </PageShell>
  );
}
