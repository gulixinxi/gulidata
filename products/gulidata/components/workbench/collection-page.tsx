"use client";

import { useMemo } from "react";
import { useFiles, type FileResponse } from "@/lib/api/files";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/system/empty-state";
import { PageHero, PageShell } from "@/components/system/page-shell";
import { SectionCard } from "@/components/system/section-card";
import { StatCard } from "@/components/system/stat-card";
import { formatShortPath } from "@/lib/display/path";
import {
  Search,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";

function formatSize(size?: number) {
  if (!size) return "-";
  return `${(size / 1024).toFixed(1)} KB`;
}

interface CollectionPageProps {
  eyebrow: string;
  title: string;
  description: string;
  statLabel: string;
  statHint: string;
  searchPlaceholder: string;
  emptyTitle: string;
  emptyDescription: string;
  icon: LucideIcon;
  iconClass: string;
  iconWrapClass: string;
  filterFn: (file: FileResponse) => boolean;
}

export function CollectionPage(props: CollectionPageProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const { data: filesResponse, isLoading } = useFiles();

  const filtered = useMemo(() => {
    const base = (filesResponse?.files || []).filter(props.filterFn);
    const query = searchQuery.trim().toLowerCase();
    if (!query) return base;
    return base.filter(
      (file) =>
        file.name.toLowerCase().includes(query) ||
        file.path.toLowerCase().includes(query),
    );
  }, [filesResponse?.files, props, searchQuery]);

  return (
    <PageShell>
      <div className="grid grid-cols-[minmax(760px,1fr)_330px] gap-5">
        <div className="flex min-w-0 flex-col gap-5">
          <PageHero
            eyebrow={
              <>
                <Sparkles className="h-4 w-4" />
                {props.eyebrow}
              </>
            }
            title={props.title}
            description={props.description}
            actions={
              <div className="relative w-full max-w-[340px]">
                <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  placeholder={props.searchPlaceholder}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-12 rounded-2xl border-slate-200 bg-white pl-11"
                />
              </div>
            }
          />

          <section className="grid grid-cols-3 gap-4">
            <StatCard label={props.statLabel} value={filtered.length} hint={props.statHint} />
            <StatCard label="来源" value="文件库" hint="从当前资料池中按条件筛出" />
            <StatCard label="用途" value="快速访问" hint="作为高频集合入口" />
          </section>

          <SectionCard title="内容列表" description="按当前集合条件自动聚合文件。">
            {isLoading ? (
              <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-14 text-center text-sm text-slate-500">
                正在加载文件...
              </div>
            ) : filtered.length === 0 ? (
              <EmptyState title={props.emptyTitle} description={props.emptyDescription} />
            ) : (
              <div className="space-y-3">
                {filtered.map((file) => (
                  <div
                    key={file.id}
                    className="flex items-center gap-4 rounded-[22px] border border-slate-200 bg-white px-5 py-5 shadow-sm transition hover:border-slate-300"
                  >
                    <div className={`rounded-2xl p-3 ${props.iconWrapClass}`}>
                      <props.icon className={`h-5 w-5 ${props.iconClass}`} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-base font-semibold text-slate-950">{file.name}</p>
                      <p title={file.path} className="mt-1 truncate text-sm text-slate-500">
                        {formatShortPath(file.path)}
                      </p>
                    </div>
                    <div className="text-sm text-slate-500">{formatSize(file.size)}</div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        </div>

        <aside className="sticky top-4 grid h-fit gap-5">
          <SectionCard title="集合说明">
            <div className="mt-4 space-y-3 text-sm text-slate-600">
              <div className="rounded-2xl bg-slate-50 px-4 py-3">
                这是一个基于当前文件库的高频访问集合，不是独立存储空间。
              </div>
              <div className="rounded-2xl bg-slate-50 px-4 py-3">
                可继续联动收藏、最近访问、智能推荐和来源统计。
              </div>
            </div>
          </SectionCard>
        </aside>
      </div>
    </PageShell>
  );
}

