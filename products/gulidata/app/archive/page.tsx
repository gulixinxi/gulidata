"use client";

import { useMemo, useState } from "react";
import { useArchives, useClients, useProjects } from "@/lib/api/archive";
import type { ArchiveItem } from "@/lib/api/archive";
import { useTags } from "@/lib/api/tags";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/system/empty-state";
import { PageHero, PageShell } from "@/components/system/page-shell";
import { SectionCard } from "@/components/system/section-card";
import { StatCard } from "@/components/system/stat-card";
import {
  ChevronRight,
  FileIcon,
  Filter,
  FolderOpen,
  Grid,
  List,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { filterArchiveFiles } from "@/lib/workbench-filters.mjs";
import { formatShortPath } from "@/lib/display/path";

function formatSize(size?: number) {
  if (!size) return "-";
  return `${(size / 1024).toFixed(1)} KB`;
}

export default function ArchivePage() {
  const [selectedProject, setSelectedProject] = useState<string | null>(null);
  const [selectedClient, setSelectedClient] = useState<string | null>(null);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  const { data: archivesData = [], isLoading } = useArchives({
    project_id: selectedProject || undefined,
    client_id: selectedClient || undefined,
  });
  const { data: projects = [] } = useProjects();
  const { data: clients = [] } = useClients();
  const { data: tagsData } = useTags();
  const tags = useMemo(() => tagsData?.tags || [], [tagsData?.tags]);

  const projectName =
    projects.find((project) => project.id === selectedProject)?.name ?? null;
  const clientName =
    clients.find((client) => client.id === selectedClient)?.name ?? null;

  const filteredFiles = useMemo(
    () =>
      filterArchiveFiles(archivesData || [], {
        searchQuery: "",
        selectedTags: selectedTags
          .map((tagId) => tags.find((tag) => tag.id === tagId)?.name)
          .filter(Boolean),
        selectedProjectName: projectName,
        selectedClientName: clientName,
      }),
    [archivesData, clientName, projectName, selectedTags, tags],
  );

  const handleTagToggle = (tagId: string) => {
    setSelectedTags((prev) =>
      prev.includes(tagId) ? prev.filter((t) => t !== tagId) : [...prev, tagId],
    );
  };

  return (
    <PageShell>
      <div className="grid gap-5 grid-cols-[260px_minmax(0,1fr)]">
        <SectionCard
          title="归档筛选"
          className="sticky top-4 h-fit"
          action={<Filter className="h-4 w-4 text-indigo-500" />}
        >
          <div className="mt-5 space-y-6">
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                项目
              </h3>
              <div className="space-y-1.5">
                <button
                  onClick={() => setSelectedProject(null)}
                  className={cn(
                    "w-full rounded-xl px-3 py-2 text-left text-sm transition",
                    !selectedProject ? "bg-indigo-50 text-indigo-700" : "hover:bg-slate-50 text-slate-700",
                  )}
                >
                  全部项目
                </button>
                {projects.map((project) => (
                  <button
                    key={project.id}
                    onClick={() => setSelectedProject(project.id)}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm transition",
                      selectedProject === project.id
                        ? "bg-indigo-50 text-indigo-700"
                        : "hover:bg-slate-50 text-slate-700",
                    )}
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    {project.name}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                客户
              </h3>
              <div className="space-y-1.5">
                <button
                  onClick={() => setSelectedClient(null)}
                  className={cn(
                    "w-full rounded-xl px-3 py-2 text-left text-sm transition",
                    !selectedClient ? "bg-indigo-50 text-indigo-700" : "hover:bg-slate-50 text-slate-700",
                  )}
                >
                  全部客户
                </button>
                {clients.map((client) => (
                  <button
                    key={client.id}
                    onClick={() => setSelectedClient(client.id)}
                    className={cn(
                      "w-full rounded-xl px-3 py-2 text-left text-sm transition",
                      selectedClient === client.id
                        ? "bg-indigo-50 text-indigo-700"
                        : "hover:bg-slate-50 text-slate-700",
                    )}
                  >
                    {client.name}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                标签
              </h3>
              <div className="flex flex-wrap gap-2">
                {tags.map((tag) => (
                  <button
                    key={tag.id}
                    onClick={() => handleTagToggle(tag.id)}
                    className={cn(
                      "rounded-full px-3 py-1.5 text-xs transition",
                      selectedTags.includes(tag.id)
                        ? "bg-slate-900 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200",
                    )}
                  >
                    {tag.name}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </SectionCard>

        <main className="flex min-w-0 flex-col gap-5">
        <PageHero
            eyebrow={
              <>
                <Sparkles className="h-4 w-4" />
                智能归档库
              </>
            }
          title="按项目、客户和标签查看归档结果"
          description="归档库不是原始目录，而是整理后资料的结构化出口。你可以按项目、客户、年度、业务、软件包和压缩包查看成果。"
            actions={
              <div className="flex items-center gap-2">
                <Button
                  variant={viewMode === "grid" ? "secondary" : "ghost"}
                  size="icon"
                  onClick={() => setViewMode("grid")}
                  className="rounded-xl"
                >
                  <Grid className="h-4 w-4" />
                </Button>
                <Button
                  variant={viewMode === "list" ? "secondary" : "ghost"}
                  size="icon"
                  onClick={() => setViewMode("list")}
                  className="rounded-xl"
                >
                  <List className="h-4 w-4" />
                </Button>
              </div>
            }
        />

        <section className="flex flex-wrap gap-2">
          {["项目归档", "客户归档", "年度归档", "业务归档", "软件包归档", "压缩包归档"].map((item) => (
            <span key={item} className="rounded-full bg-slate-100 px-3 py-1.5 text-xs text-slate-600">
              {item}
            </span>
          ))}
        </section>

          <section className="grid gap-4 grid-cols-3">
            <StatCard label="归档文件" value={filteredFiles.length} hint="当前筛选结果" />
            <StatCard label="视图模式" value={viewMode === "grid" ? "网格" : "列表"} hint="按你的阅读习惯切换" />
            <StatCard label="导航方式" value="项目 / 客户 / 标签" hint="归档库的结构化入口" />
          </section>

          <SectionCard
              title="归档结果"
              description="筛选当前归档资产，继续沉淀为可复用资料。"
            action={
              <div className="flex items-center gap-1 text-sm text-slate-500">
                <span>归档库</span>
                {selectedProject ? (
                  <>
                    <ChevronRight className="h-4 w-4" />
                    <span>{projects.find((p) => p.id === selectedProject)?.name}</span>
                  </>
                ) : null}
              </div>
            }
          >

            {isLoading ? (
              <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-14 text-center text-sm text-slate-500">
                正在加载归档结果...
              </div>
            ) : filteredFiles.length === 0 ? (
              <EmptyState title="暂无归档文件" description="先在待整理中心确认归档，归档后的文件会按项目、客户和标签出现在这里。" />
            ) : viewMode === "grid" ? (
              <div className="grid grid-cols-4 gap-4">
                {filteredFiles.map((file: ArchiveItem) => (
                  <div
                    key={file.id}
                    className="rounded-[22px] border border-slate-200 bg-white px-5 py-5 shadow-sm transition hover:border-slate-300"
                  >
                    <div className="rounded-2xl bg-slate-100 p-3 text-slate-600 w-fit">
                      <FileIcon className="h-5 w-5" />
                    </div>
                    <p className="mt-4 truncate text-base font-semibold text-slate-950">{file.name}</p>
                    <p className="mt-2 text-sm text-slate-500">{formatSize(file.size)}</p>
                    <p title={file.path} className="mt-2 truncate text-xs text-slate-500">
                      {formatShortPath(file.path)}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 overflow-hidden">
                {filteredFiles.map((file: ArchiveItem, index: number) => (
                  <div
                    key={file.id}
                    className={cn(
                      "flex items-center gap-4 bg-white px-4 py-4 transition hover:bg-slate-50",
                      index !== filteredFiles.length - 1 && "border-b border-slate-200",
                    )}
                  >
                    <FileIcon className="h-5 w-5 text-slate-500" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-950">{file.name}</p>
                      <p title={file.path} className="truncate text-xs text-slate-500">
                        {formatShortPath(file.path)}
                      </p>
                    </div>
                    <div className="text-sm text-slate-500">{formatSize(file.size)}</div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        </main>
      </div>
    </PageShell>
  );
}

