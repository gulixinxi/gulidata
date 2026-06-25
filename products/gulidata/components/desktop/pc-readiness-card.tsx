"use client";

import Link from "next/link";
import { CheckCircle2, FolderOpen, MonitorCheck, Server, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDesktopEnvironment } from "@/lib/runtime/local-shell";
import { formatShortPath } from "@/lib/display/path";

export function PcReadinessCard() {
  const { available, environment, loading } = useDesktopEnvironment();
  const runtimeOrigin = environment?.runtime?.apiOrigin;
  const candidates = (environment?.defaultScanCandidates || [])
    .filter((candidate) => candidate.recommended)
    .slice(0, 4);

  return (
    <section className="overflow-hidden rounded-panel border border-slate-200/80 bg-white/90 shadow-soft">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="rounded-xl bg-slate-900 p-2 text-white">
            <MonitorCheck className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-950">PC 主端状态</h2>
            <p className="mt-0.5 truncate text-xs text-slate-500">
              {available ? "桌面桥接已连接，本机文件治理能力可用。" : "当前处于 Web 辅助模式，桌面专属能力不可用。"}
            </p>
          </div>
        </div>
        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${available ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
          {loading ? "检测中" : available ? "PC 客户端" : "Web 辅助"}
        </span>
      </div>

      <div className="grid gap-0 md:grid-cols-3">
        <div className="border-b border-r border-slate-100 px-5 py-4 md:border-b-0">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Server className="h-3.5 w-3.5 text-slate-400" />
            本地后端
          </div>
          <p className="mt-2 truncate text-sm font-semibold text-slate-900" title={runtimeOrigin || ""}>
            {runtimeOrigin || "等待桌面运行时"}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {runtimeOrigin ? "API 已由桌面端托管" : "Web 模式使用当前服务"}
          </p>
        </div>

        <div className="border-b border-r border-slate-100 px-5 py-4 md:border-b-0">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5 text-slate-400" />
            数据目录
          </div>
          <p className="mt-2 truncate text-sm font-semibold text-slate-900" title={environment?.appDataDir || ""}>
            {environment?.appDataDir ? formatShortPath(environment.appDataDir, 34) : "浏览器临时会话"}
          </p>
          <p className="mt-1 text-xs text-slate-400">用于本地索引、设置和诊断文件</p>
        </div>

        <div className="px-5 py-4">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <FolderOpen className="h-3.5 w-3.5 text-slate-400" />
            推荐入口
          </div>
          <p className="mt-2 text-sm font-semibold text-slate-900">
            {candidates.length ? `${candidates.filter((item) => item.exists).length}/${candidates.length} 个可直接接入` : "待桌面端检测"}
          </p>
          <p className="mt-1 text-xs text-slate-400">桌面、下载、文档、微信文件</p>
        </div>
      </div>

      {candidates.length ? (
        <div className="flex flex-wrap gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-3">
          {candidates.map((candidate) => (
            <span
              key={candidate.path}
              title={candidate.path}
              className={`inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 text-xs ${candidate.exists ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}
            >
              {candidate.exists ? <CheckCircle2 className="h-3.5 w-3.5" /> : <FolderOpen className="h-3.5 w-3.5" />}
              <span className="truncate">{candidate.label}</span>
            </span>
          ))}
          <Link href="/scan" className="ml-auto">
            <Button size="sm" variant="outline" className="h-7 rounded-lg border-slate-200 bg-white px-2 text-xs">
              接入资料入口
            </Button>
          </Link>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-5 py-3">
          <p className="text-xs text-slate-500">安装 PC 客户端后，可自动识别常见资料入口并启用本地文件操作。</p>
          <Link href="/scan">
            <Button size="sm" variant="outline" className="h-7 rounded-lg border-slate-200 bg-white px-2 text-xs">
              手动接入
            </Button>
          </Link>
        </div>
      )}
    </section>
  );
}
