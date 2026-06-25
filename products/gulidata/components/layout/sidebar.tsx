"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Headphones, Sparkles } from "lucide-react";
import { appCopy } from "@/lib/copy";
import { appNavigation, getActiveMenuKey } from "@/lib/config/navigation";
import { useSettings } from "@/lib/api/settings";
import { cn } from "@/lib/utils";

function getNavigationItemKey(href: string): string {
  const normalizedHref = href.split("#")[0].replace(/\/+$/, "") || "/";

  if (normalizedHref === "/") return "overview";
  if (
    normalizedHref.startsWith("/library") ||
    normalizedHref.startsWith("/repository") ||
    normalizedHref.startsWith("/archive-library") ||
    normalizedHref.startsWith("/data-library") ||
    normalizedHref.startsWith("/assets")
  ) {
    return "library";
  }
  if (
    normalizedHref.startsWith("/organize") ||
    normalizedHref.startsWith("/pending") ||
    normalizedHref.startsWith("/scan")
  ) {
    return "organize";
  }
  if (normalizedHref.startsWith("/search")) return "ai-search";
  if (normalizedHref.startsWith("/rules") || normalizedHref.startsWith("/automation") || normalizedHref.startsWith("/auto-archive")) {
    return "rules";
  }
  if (normalizedHref.startsWith("/settings")) return "settings";
  return "overview";
}

export function Sidebar() {
  const pathname = usePathname();
  const { data: settings } = useSettings();
  const activeMenuKey = getActiveMenuKey(pathname);

  return (
    <aside className="flex w-[212px] min-w-[212px] max-w-[212px] shrink-0 flex-col gap-3 border-r border-slate-200/80 bg-white/82 px-3.5 pb-3 pt-6 backdrop-blur-xl">
      <div className="flex items-center gap-2 px-1">
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 text-white shadow-subtle">
          <Sparkles className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <strong className="block truncate text-sm font-semibold text-slate-950">{appCopy.brand.name}</strong>
          <p className="truncate text-[11px] text-slate-500">{appCopy.brand.tagline}</p>
        </div>
      </div>

      <div className="flex flex-col gap-2.5">
        {appNavigation.map((section) => (
          <div key={section.id} className="flex flex-col gap-0.5">
            <div className="px-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
              {section.label}
            </div>
            {section.items.map((item) => {
              const active = activeMenuKey === getNavigationItemKey(item.href);
              return (
                <a
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group relative flex items-center gap-2 rounded-xl px-2.5 py-2 text-[13px] font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-indigo-300",
                    active
                      ? "bg-gradient-to-r from-indigo-600 to-blue-500 text-white shadow-subtle"
                      : "text-slate-700 hover:bg-slate-50 hover:text-slate-950",
                  )}
                >
                  {active ? <span className="absolute -left-1 h-5 w-1 rounded-full bg-indigo-500" /> : null}
                  <item.icon className={cn("h-3.5 w-3.5 shrink-0", active ? "text-white" : "text-slate-400 group-hover:text-slate-600")} />
                  <span className="min-w-0 truncate">{item.label}</span>
                </a>
              );
            })}
          </div>
        ))}
      </div>

      <Link
        href={settings?.home_page || "/assets"}
        className="mt-0.5 rounded-panel border border-slate-200 bg-white px-3 py-2.5 shadow-subtle transition hover:border-indigo-200 hover:bg-slate-50"
      >
        <p className="truncate text-[14px] font-semibold text-slate-900">
          {settings?.workspace_name || "默认空间"}
        </p>
        <div className="mt-1.5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 text-[12px] leading-5 text-slate-500">
          <span className="whitespace-nowrap">{(settings?.scan_paths?.length || 0)} 个资料入口</span>
          <span className="whitespace-nowrap rounded-full bg-slate-100 px-2 py-0.5 text-[12px] text-slate-600">
            {settings?.home_page === "/assets" ? "资料库已就绪" : "资料库未设置"}
          </span>
        </div>
        <div className="mt-1.5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 text-[12px] leading-5 text-slate-500">
          <span className="whitespace-nowrap">AI：{settings?.has_ai_api_key || settings?.ai_providers?.some((provider) => provider.enabled) ? "DeepSeek / Ollama" : "未启用"}</span>
          <span className="whitespace-nowrap text-right">默认空间</span>
        </div>
      </Link>

      <Link
        href="/settings#support"
        className="rounded-panel border border-emerald-100 bg-emerald-50/70 px-3 py-2.5 text-emerald-900 transition hover:border-emerald-200 hover:bg-emerald-50"
      >
        <div className="flex items-center gap-2">
          <Headphones className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate text-[13px] font-semibold">客服与反馈</span>
        </div>
        <p className="mt-1 truncate text-[11px] text-emerald-700">关于、QQ、微信、谷粒系入口</p>
      </Link>
    </aside>
  );
}
