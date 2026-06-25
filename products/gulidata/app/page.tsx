"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Boxes, CheckCircle2, FileSearch, FolderOpen, Sparkles, Wand2, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/system/empty-state";
import { PageShell } from "@/components/system/page-shell";
import { SafetyNotice } from "@/components/common/status/SafetyNotice";
import { StatusBadge } from "@/components/common/status/StatusBadge";
import { StatusBadgeGroup } from "@/components/common/status/StatusBadgeGroup";
import { useDashboardHomeData } from "@/lib/api/dashboard";
import { useSettings } from "@/lib/api/settings";
import { useRules } from "@/lib/api/rules";
import { OnboardingWizard } from "@/components/onboarding/OnboardingWizard";
import { useOnboardingState } from "@/hooks/useOnboardingState";
import { useSetupStatus } from "@/hooks/useSetupStatus";
import {
  consumeOnboardingOpenRequest,
  getOnboardingClassificationLabel,
  getOnboardingDirectoryDisplayLabel,
  getOnboardingStepByModelMode,
  onboardingStepMeta,
  type OnboardingStepId,
  type StoredOnboardingState,
} from "@/lib/onboarding-storage";
import {
  organizeLocalDataChangedEvent,
  readLocalAssets,
  readOrganizeHistory,
  summarizeRecentOrganize,
} from "@/lib/organize-history";
import type { FileAsset, OrganizeRecord } from "@/lib/types/files";

function metricTone(index: number) {
  return ["bg-indigo-50 text-indigo-600", "bg-emerald-50 text-emerald-600", "bg-amber-50 text-amber-600", "bg-violet-50 text-violet-600"][index % 4];
}

type QuickEntry = { label: string; href: string; icon: LucideIcon };
type ActivityCard = {
  id: string;
  title: string;
  description: string;
  time: string;
  badge: string;
};

export default function DashboardPage() {
  const { data: dashboard, isLoading } = useDashboardHomeData();
  const { data: settings } = useSettings();
  const { data: rules = [] } = useRules();
  const { state: onboardingState, persist, isReady: onboardingReady } = useOnboardingState();
  const setupStatus = useSetupStatus(onboardingState);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState<OnboardingStepId>(onboardingState.currentStep || "choose_mode");
  const [localAssets, setLocalAssets] = useState<FileAsset[]>([]);
  const [localRecords, setLocalRecords] = useState<OrganizeRecord[]>([]);
  const autoOpenedRef = useRef(false);
  const requestedOpenRef = useRef(false);

  useEffect(() => {
    setWizardStep(onboardingState.currentStep || "choose_mode");
  }, [onboardingState.currentStep]);

  useEffect(() => {
    const sync = () => {
      setLocalAssets(readLocalAssets());
      setLocalRecords(readOrganizeHistory(8));
    };
    sync();
    window.addEventListener(organizeLocalDataChangedEvent, sync);
    return () => window.removeEventListener(organizeLocalDataChangedEvent, sync);
  }, []);

  useEffect(() => {
    if (!onboardingReady) return;
    if (requestedOpenRef.current) return;

    const requestedStep = consumeOnboardingOpenRequest();
    if (requestedStep) {
      requestedOpenRef.current = true;
      autoOpenedRef.current = true;
      setWizardStep(requestedStep === "current" ? onboardingState.currentStep || "choose_mode" : requestedStep);
      setWizardOpen(true);
      return;
    }

    if (onboardingState.completed || setupStatus.completed || autoOpenedRef.current) return;
    autoOpenedRef.current = true;
    setWizardStep(onboardingState.currentStep || "choose_mode");
    setWizardOpen(true);
  }, [onboardingReady, onboardingState.completed, onboardingState.currentStep, setupStatus.completed]);

  const pendingFiles = dashboard?.summary?.pendingFiles || 0;
  const archivedFiles = (dashboard?.summary?.archivedFiles || 0) + localAssets.length;
  const localOrganizeSummary = useMemo(() => summarizeRecentOrganize(localRecords), [localRecords]);
  const searchableCount = useMemo(() => {
    const archiveActivityCount = dashboard?.activities?.filter((item) => item.action === "archive").length || 0;
    return archivedFiles || archiveActivityCount || localAssets.length;
  }, [archivedFiles, dashboard?.activities, localAssets.length]);
  const enabledRuleCount = rules.filter((rule) => rule.enabled).length;
  const recentActivities = useMemo(() => {
    const localActivities: ActivityCard[] = localRecords.slice(0, 4).map((record) => ({
      id: record.id,
      title: record.action === "skip" ? "风险项跳过" : record.fallback ? "演示建议" : "本地记录",
      description: record.fallback
        ? `${record.fileName} 生成了本地演示整理记录，未移动真实文件。`
        : record.action === "skip"
          ? `${record.fileName} 因风险或人工选择被保留原位。`
          : `${record.fileName} 已按 ${record.category} 写入整理记录。`,
      time: "本地记录",
      badge: record.fallback ? "演示建议" : record.action === "skip" ? "风险项跳过" : "本地记录",
    }));
    const remoteActivities: ActivityCard[] = (dashboard?.activities || []).slice(0, 4).map((item, idx) => ({
      id: `${item.action}-${item.time}-${idx}`,
      title:
        item.action === "archive"
          ? "已真实整理"
          : item.action === "scan"
            ? "扫描完成"
            : item.action === "rule"
              ? "规则推荐"
              : "整理动作",
      description: item.description || "系统已生成整理记录。",
      time: item.time || "刚刚",
      badge:
        item.action === "archive"
          ? "已真实整理"
          : item.action === "scan"
            ? "扫描完成"
            : item.action === "rule"
              ? "规则推荐"
              : "整理动作",
    }));
    return [...remoteActivities, ...localActivities].slice(0, 4);
  }, [dashboard?.activities, localRecords]);
  const currentStepMeta =
    onboardingState.currentStep === "completed"
      ? { title: "系统已就绪", description: "可以直接进入资料库和 AI 搜索。", buttonLabel: "进入资料库" }
      : onboardingStepMeta[onboardingState.currentStep];
  const quickEntries: QuickEntry[] = [
    { label: "临时整理", href: "/organize?tab=temp", icon: FolderOpen },
    { label: "添加长期目录", href: "/scan", icon: FolderOpen },
    { label: "资料库", href: "/assets", icon: Boxes },
    { label: "AI 搜索", href: "/search", icon: FileSearch },
    { label: "自动规则", href: "/auto-archive", icon: Wand2 },
  ];

  const nextAction = useMemo(() => {
    if (!onboardingState.completed) {
      return {
        title: "继续配置安全整理环境",
        description: "先把 AI、目录和归档方式设置好，再进入整理工作台。",
        actionText: "继续配置",
        href: undefined,
        icon: Sparkles,
      };
    }
    if (pendingFiles > 0) {
      return {
        title: "有待整理文件",
        description: `扫描结果里有 ${pendingFiles} 个文件等你确认，确认前不会移动文件。`,
        actionText: "进入整理工作台",
        href: "/organize?tab=workbench",
        icon: Wand2,
      };
    }
    if (!setupStatus.health.hasDirectories) {
      return {
        title: "先添加一个资料目录",
        description: "从桌面、下载、文档或微信文件开始，系统才能持续帮你整理。",
        actionText: "添加资料目录",
        href: "/scan",
        icon: FolderOpen,
      };
    }
    return {
      title: setupStatus.archivedCount > 0 ? "有资料了，开始继续使用" : "先整理一个文件夹",
      description: setupStatus.archivedCount > 0 ? "可以直接开始 AI 搜索，或者去资料库查看确认后的文件。" : "先扫一轮资料，再确认整理建议。",
      actionText: setupStatus.archivedCount > 0 ? "开始 AI 搜索" : "进入整理工作台",
      href: setupStatus.archivedCount > 0 ? "/search" : "/organize?tab=workbench",
      icon: CheckCircle2,
    };
  }, [onboardingState.completed, pendingFiles, setupStatus.archivedCount, setupStatus.health.hasDirectories]);

  const handleWizardStateChange = (next: StoredOnboardingState) => {
    persist(next);
  };

  return (
    <PageShell>
      <div className="flex min-w-0 flex-col gap-5 pb-6">
        <section className="rounded-panel border border-slate-200/80 bg-white/90 px-6 py-5 shadow-soft">
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="min-w-0">
              <p className="mb-2 flex items-center gap-2 text-sm font-medium text-indigo-500">
                <Sparkles className="h-4 w-4" />
                资料整理工作台
              </p>
              <h1 className="text-[30px] font-semibold tracking-tight text-slate-950">
                把资料放心整理成资料库
              </h1>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">
                系统会先扫描、再给出建议，确认前不会移动任何文件。你可以随时继续上次步骤，也可以重新打开首次引导。
              </p>
              <StatusBadgeGroup className="mt-4">
                <StatusBadge variant="safe">安全模式：确认后才归档</StatusBadge>
                <StatusBadge variant="muted">AI 模式：{setupStatus.aiLabel}</StatusBadge>
                <StatusBadge variant="mode">当前模式：{getOnboardingStepByModelMode(onboardingState.aiMode)}</StatusBadge>
                <StatusBadge variant="muted">资料库状态：{setupStatus.libraryLabel}</StatusBadge>
                <StatusBadge variant="muted">回滚记录：{setupStatus.health.rollbackReady ? "已开启" : "未开启"}</StatusBadge>
                <StatusBadge variant="muted">已接入目录：{setupStatus.directoryCount} 个</StatusBadge>
                <StatusBadge variant="muted">待整理：{pendingFiles} 个</StatusBadge>
              </StatusBadgeGroup>
            </div>

            <div className="flex w-full max-w-[320px] justify-self-end flex-col gap-3 rounded-3xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-medium uppercase tracking-[0.16em] text-slate-400">当前步骤</p>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-lg font-semibold text-slate-950">
                    {currentStepMeta?.title || "继续配置"}
                  </p>
                  <p className="mt-1 text-sm text-slate-500">
                    {currentStepMeta?.description || "继续引导，先把 AI、目录和归档方式设置好。"}
                  </p>
                </div>
                <div className="rounded-2xl bg-white p-3 text-indigo-600 shadow-sm">
                  <Wand2 className="h-5 w-5" />
                </div>
              </div>
              <Button className="h-11 rounded-xl bg-slate-950 text-white hover:bg-slate-900" onClick={() => setWizardOpen(true)}>
                {onboardingState.completed ? "重新打开首次引导" : "继续整理"}
              </Button>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_420px]">
          <div className="rounded-panel border border-slate-200/80 bg-white/90 px-5 py-5 shadow-soft">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-950">当前状态</h2>
                <p className="mt-1 text-sm text-slate-500">先看最重要的状态，再决定下一步做什么。</p>
              </div>
              <Badge className="rounded-full bg-slate-100 text-slate-600 hover:bg-slate-100">
                {setupStatus.nextAction}
              </Badge>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                { label: "AI 模式", value: setupStatus.aiLabel, description: "云端 / 本地 / 未启用", icon: Sparkles },
                { label: "资料库", value: setupStatus.libraryLabel, description: "归档目录与工作空间", icon: Boxes },
                { label: "待整理", value: String(pendingFiles), description: "等待人工确认的文件", icon: Wand2 },
                { label: "已归档", value: String(archivedFiles), description: "进入资料库或本地整理记录的文件", icon: CheckCircle2 },
                { label: "可搜索资料", value: String(searchableCount), description: "摘要、OCR 或检索索引", icon: FileSearch },
                { label: "目录数量", value: String(setupStatus.directoryCount), description: "长期和临时目录入口", icon: FolderOpen },
              ].map((metric, index) => {
                const Icon = metric.icon;
                return (
                  <div key={metric.label} className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
                    <div className="min-w-0">
                      <p className="text-sm text-slate-500">{metric.label}</p>
                      <strong className="mt-2 block text-[24px] font-semibold text-slate-950">{metric.value}</strong>
                      <p className="mt-2 text-xs leading-5 text-slate-500">{metric.description}</p>
                    </div>
                    <div className={`rounded-2xl p-3 ${metricTone(index)}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-panel border border-slate-200/80 bg-white/90 px-5 py-5 shadow-soft">
            <h2 className="text-lg font-semibold text-slate-950">下一步操作</h2>
            <div className="mt-4 flex flex-col gap-4 rounded-3xl border border-slate-200 bg-gradient-to-br from-slate-50 to-white px-5 py-5">
              <div className="flex min-w-0 items-start gap-3">
                <div className="rounded-2xl bg-indigo-50 p-3 text-indigo-600">
                  <nextAction.icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-base font-semibold text-slate-950">{nextAction.title}</p>
                  <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">{nextAction.description}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {nextAction.href ? (
                  <Link href={nextAction.href}>
                    <Button variant="outline" className="rounded-xl border-slate-200 bg-white">
                      {nextAction.actionText}
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                  </Link>
                ) : (
                  <Button variant="outline" className="rounded-xl border-slate-200 bg-white" onClick={() => setWizardOpen(true)}>
                    {nextAction.actionText}
                  </Button>
                )}
                {!onboardingState.completed ? (
                  <Button variant="ghost" className="rounded-xl px-4 text-slate-700 hover:bg-slate-100" onClick={() => setWizardOpen(true)}>
                    继续配置
                  </Button>
                ) : null}
              </div>
            </div>

            <div className="mt-4 space-y-3 text-sm text-slate-600">
              <div className="rounded-2xl bg-slate-50 px-4 py-3">
                <p className="font-medium text-slate-900">安全提示</p>
                <p className="mt-1 text-xs text-slate-500">当前只是预览，不会自动移动文件。确认后才会归档，默认不删除原文件。</p>
              </div>
              <div className="rounded-2xl bg-slate-50 px-4 py-3">
                <p className="font-medium text-slate-900">模型状态</p>
                <p className="mt-1 text-xs text-slate-500">
                  {getOnboardingStepByModelMode(onboardingState.aiMode)} ·
                  {settings?.ai_model ? ` 默认模型：${settings.ai_model}` : " 还没有设置默认模型"}
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 px-4 py-3">
                <p className="font-medium text-slate-900">目录状态</p>
                <p className="mt-1 text-xs text-slate-500">
                  {onboardingState.selectedDirectory
                    ? `当前目录：${getOnboardingDirectoryDisplayLabel(onboardingState.selectedDirectory, onboardingState.customDirectoryPath)}`
                    : setupStatus.directoryCount
                      ? `${setupStatus.directoryCount} 个目录已接入`
                      : "还没有添加资料目录"}
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 px-4 py-3">
                <p className="font-medium text-slate-900">分类方案</p>
                <p className="mt-1 text-xs text-slate-500">
                  {onboardingState.selectedClassification
                    ? `当前方案：${getOnboardingClassificationLabel(onboardingState.selectedClassification)}`
                    : enabledRuleCount
                      ? `已有 ${enabledRuleCount} 条启用规则`
                      : "还没有选择分类方案"}
                </p>
              </div>
              <SafetyNotice compact variant="soft" title="安全提示" />
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Link href="/assets">
                  <Button variant="outline" className="w-full rounded-xl border-slate-200 bg-white">
                    <Boxes className="mr-2 h-4 w-4" />
                    查看资料库
                  </Button>
                </Link>
                <Link href="/search">
                  <Button variant="outline" className="w-full rounded-xl border-slate-200 bg-white">
                    <FileSearch className="mr-2 h-4 w-4" />
                    开始 AI 搜索
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {quickEntries.map((entry, index) => (
            <Link key={entry.label} href={entry.href} className="rounded-panel border border-slate-200/80 bg-white px-5 py-5 shadow-subtle transition hover:border-indigo-200">
              <div className={`inline-flex rounded-2xl p-3 ${metricTone(index)}`}>
                <entry.icon className="h-5 w-5" />
              </div>
              <p className="mt-4 text-sm font-semibold text-slate-950">{entry.label}</p>
              <p className="mt-2 text-xs leading-5 text-slate-500">打开对应页面继续处理资料。</p>
            </Link>
          ))}
        </section>

        <section className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="rounded-panel border border-slate-200/80 bg-white/90 px-5 py-5 shadow-soft">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-950">最近整理动态</h2>
                <p className="mt-1 text-sm text-slate-500">最近扫描、确认、归档和规则生成的记录都会显示在这里。</p>
              </div>
              <Link href="/organize" className="text-sm text-slate-500 hover:text-slate-900">
                去整理工作台
              </Link>
            </div>
            {isLoading ? (
              <EmptyState title="正在加载首页状态" description="系统正在汇总扫描、整理和归档状态。" />
            ) : recentActivities.length ? (
              <div className="space-y-3">
                {recentActivities.map((item, index) => (
                  <div key={item.id || index} className="rounded-2xl border border-slate-200 bg-white px-4 py-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-slate-950">{item.title}</p>
                          <StatusBadge
                            variant={
                              item.badge === "已真实整理"
                                ? "success"
                                : item.badge === "演示建议" || item.badge === "风险项跳过"
                                  ? "warning"
                                  : item.badge === "扫描完成"
                                    ? "mode"
                                    : "muted"
                            }
                          >
                            {item.badge}
                          </StatusBadge>
                        </div>
                        <p className="mt-1 text-xs leading-5 text-slate-500">
                          {item.description || "最近的一次资料整理动作。"}
                        </p>
                      </div>
                      <span className="shrink-0 text-xs text-slate-400">{item.time || "刚刚"}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                title="还没有开始整理资料"
                description="还没有整理记录。你可以先从“下载”或“桌面”开始整理。"
                action={
                  <Link href="/organize?tab=workbench">
                    <Button className="rounded-xl bg-slate-950 text-white hover:bg-slate-900">进入整理工作台</Button>
                  </Link>
                }
              />
            )}
          </div>

          <div className="rounded-panel border border-slate-200/80 bg-white/90 px-5 py-5 shadow-soft">
            <h2 className="text-lg font-semibold text-slate-950">系统健康提示</h2>
            <div className="mt-4 space-y-3 text-sm text-slate-600">
              {[
                { label: "AI 模式是否可用", value: setupStatus.health.aiReady ? "可用" : "未就绪" },
                { label: "资料库路径是否已设置", value: setupStatus.health.libraryReady ? "已设置" : "未设置" },
                { label: "回滚记录是否开启", value: setupStatus.health.rollbackReady ? "已开启" : "未开启" },
                { label: "是否存在扫描目录", value: setupStatus.health.hasDirectories ? "有" : "没有" },
                { label: "本地整理记录", value: localOrganizeSummary.success ? `${localOrganizeSummary.success} 条` : "暂无" },
              ].map((item) => (
                <div key={item.label} className="rounded-2xl bg-slate-50 px-4 py-3">
                  <p className="font-medium text-slate-900">{item.label}</p>
                  <p className="mt-1 text-xs text-slate-500">{item.value}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      <OnboardingWizard
        open={wizardOpen}
        onOpenChange={setWizardOpen}
        state={onboardingState}
        onStateChange={handleWizardStateChange}
        initialStep={wizardStep}
      />
    </PageShell>
  );
}
