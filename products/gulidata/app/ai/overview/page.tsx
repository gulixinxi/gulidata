"use client";

import Link from "next/link";
import { Cloud, Cpu, ScanSearch, Settings2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageShell } from "@/components/system/page-shell";
import { HeaderStatus } from "@/components/settings/ai-center/header-status";
import { TabOverview } from "@/components/settings/ai-center/tab-overview";
import { useSettings } from "@/lib/api/settings";
import { defaultSettingsBundle } from "@/lib/settings";

export default function AiOverviewPage() {
  const { data, isError } = useSettings();
  const settings = data || (isError ? defaultSettingsBundle : undefined);

  if (!settings) {
    return (
      <PageShell>
        <div className="flex h-64 items-center justify-center text-slate-500">加载中...</div>
      </PageShell>
    );
  }

  const aiRouting = settings.system_config.ai_routing;
  const aiProviders = settings.system_config.ai_providers || [];

  return (
    <PageShell>
      <div className="flex flex-col gap-4 pb-6">
        <section className="rounded-panel border border-slate-200/80 bg-white/90 px-6 py-5 shadow-soft">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="mb-2 flex items-center gap-2 text-sm font-medium text-indigo-500">
                <ShieldCheck className="h-4 w-4" />
                AI 总览
              </p>
              <h1 className="text-[28px] font-semibold text-slate-950">先检测环境，再选择推荐配置</h1>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">
                AI 模型会影响分类、摘要、OCR 辅助和 AI 搜索。普通用户只需要先检测环境，再按推荐配置启用即可。
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/ai/local-models">
                <Button className="gap-2 rounded-xl bg-slate-900 text-white hover:bg-slate-800">
                  <ScanSearch className="h-4 w-4" />
                  一键检测 AI 环境
                </Button>
              </Link>
              <Link href="/ai/models">
                <Button variant="outline" className="gap-2 rounded-xl border-slate-200 bg-white">
                  <Settings2 className="h-4 w-4" />
                  查看推荐配置
                </Button>
              </Link>
            </div>
          </div>
        </section>

        {isError ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800">
            设置服务暂时不可用，已使用默认配置展示当前页面。
          </div>
        ) : null}

        <HeaderStatus
          aiRouting={aiRouting}
          aiProviders={aiProviders}
          onDetect={() => {
            window.location.href = "/ai/local-models";
          }}
          onApplyRecommendation={() => {
            window.location.href = "/ai/models";
          }}
        />

        <section className="grid gap-3 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-slate-950">
              <Cpu className="h-4 w-4 text-indigo-500" />
              本地模型
            </p>
            <p className="mt-2 text-sm leading-6 text-slate-500">适合隐私资料，本地处理。推荐先检查 Ollama。</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-slate-950">
              <Cloud className="h-4 w-4 text-blue-500" />
              云端模型
            </p>
            <p className="mt-2 text-sm leading-6 text-slate-500">效果更强，需要 API Key，适合公开或团队资料。</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-slate-950">
              <Settings2 className="h-4 w-4 text-emerald-500" />
              分场景默认模型
            </p>
            <p className="mt-2 text-sm leading-6 text-slate-500">分类、摘要、OCR 辅助和 AI 搜索可以分别配置。</p>
          </div>
        </section>

        <TabOverview aiRouting={aiRouting} aiProviders={aiProviders} />
      </div>
    </PageShell>
  );
}
