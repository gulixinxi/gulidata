"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Bell, Command, Search } from "lucide-react";
import { useSettings } from "@/lib/api/settings";
import { appCopy } from "@/lib/copy";

export function Header() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const { data: settings } = useSettings();
  const searchTarget =
    settings?.search_preferences.default_mode === "semantic" ? "/assets/search" : "/search";
  const searchTargetLabel =
    settings?.search_preferences.default_mode === "semantic" ? "语义搜索" : "全局搜索";

  const submitSearch = () => {
    const next = query.trim();
    router.push(next ? `${searchTarget}?q=${encodeURIComponent(next)}` : searchTarget);
  };

  return (
    <header className="flex items-center justify-center gap-3 px-6 py-4">
      <div className="flex h-11 w-full max-w-[680px] items-center gap-3 rounded-2xl border border-slate-200/80 bg-white/90 px-4 text-sm text-slate-500 shadow-subtle">
        <Search className="h-4 w-4 text-slate-400" />
        <input
          aria-label="全局搜索"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") submitSearch();
          }}
          placeholder={appCopy.search.placeholder}
          className="min-w-0 flex-1 bg-transparent text-sm text-slate-700 outline-none placeholder:text-slate-400"
        />
        <button
          type="button"
          onClick={submitSearch}
          className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-200"
        >
          {appCopy.actions.search}
        </button>
        <Link
          href={searchTarget}
          title={`打开${searchTargetLabel}`}
          className="ml-1 hidden items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs text-slate-500 sm:flex"
        >
          <Command className="h-3 w-3" />
          {searchTargetLabel}
        </Link>
      </div>
      <div className="ml-3 flex items-center gap-2">
        <Link
          href="/sync"
          aria-label="打开本地任务中心"
          title="打开本地任务中心"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:text-slate-700"
        >
          <Bell className="h-4 w-4" />
        </Link>
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-slate-900 to-slate-500 text-sm font-semibold text-white">
          谷
        </div>
      </div>
    </header>
  );
}
