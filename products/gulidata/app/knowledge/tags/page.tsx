"use client";

import Link from "next/link";
import { useState } from "react";
import { Plus, Tag, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/system/empty-state";
import { PageHero, PageShell } from "@/components/system/page-shell";
import { SectionCard } from "@/components/system/section-card";
import { StatCard } from "@/components/system/stat-card";
import { useCreateTag, useDeleteTag, useTags } from "@/lib/api/tags";

export default function KnowledgeTagsPage() {
  const [tagName, setTagName] = useState("");
  const { data: tagsData, isLoading } = useTags();
  const createTag = useCreateTag();
  const deleteTag = useDeleteTag();
  const tags = tagsData?.tags || [];

  const submitTag = () => {
    const name = tagName.trim();
    if (!name) return;
    createTag.mutate({ name }, { onSuccess: () => setTagName("") });
  };

  return (
    <PageShell>
      <div className="grid grid-cols-[minmax(760px,1fr)_330px] gap-5">
        <div className="flex min-w-0 flex-col gap-5">
          <PageHero
            eyebrow={
              <>
                <Tag className="h-4 w-4" />
                标签管理
              </>
            }
            title="管理知识标签"
            description="标签不是文件夹，而是资料、知识对象和搜索结果之间的连接方式。这里可以查看、创建和清理标签，也能反向生成规则建议。"
          />

          <section className="grid grid-cols-3 gap-4">
            <StatCard label="标签总数" value={tagsData?.total || tags.length} hint="当前可用标签" />
            <StatCard label="已关联文件" value={tags.reduce((sum, tag) => sum + (tag.file_count || 0), 0)} hint="标签命中文件数" />
            <StatCard label="管理方式" value="手动 + AI" hint="手动治理和自动标注共用同一标签池" />
          </section>

          <SectionCard title="标签列表" description="新增标签会立即进入系统标签池。">
            <div className="mb-5 flex gap-3">
              <input
                value={tagName}
                onChange={(event) => setTagName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") submitTag();
                }}
                placeholder="输入标签名称"
                className="min-w-0 flex-1 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-indigo-400"
              />
              <Button onClick={submitTag} disabled={createTag.isPending} className="rounded-xl bg-slate-900 text-white hover:bg-slate-800">
                <Plus className="mr-2 h-4 w-4" />
                新增标签
              </Button>
            </div>

            {isLoading ? (
              <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-14 text-center text-sm text-slate-500">
                正在加载标签...
              </div>
            ) : tags.length ? (
              <div className="grid grid-cols-3 gap-3">
                {tags.map((tag) => (
                  <div key={tag.id} className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-4">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-950">{tag.name}</p>
                      <p className="mt-1 text-xs text-slate-500">{tag.file_count || 0} 个文件</p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => deleteTag.mutate(tag.id)}
                      disabled={deleteTag.isPending}
                      className="h-9 w-9 rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState title="还没有标签" description="添加第一个标签后，它会出现在文件、知识和搜索相关页面里。" />
            )}
          </SectionCard>
        </div>

        <aside className="sticky top-4 grid h-fit gap-5">
          <SectionCard title="标签原则" description="轻量、可复用、能被搜索。">
            <div className="space-y-3 text-sm text-slate-600">
              <div className="rounded-2xl bg-slate-50 px-4 py-3">标签适合表达主题、客户、项目、风险和用途。</div>
              <div className="rounded-2xl bg-slate-50 px-4 py-3">不要把标签当目录用，目录负责位置，标签负责关系。</div>
              <div className="rounded-2xl bg-slate-50 px-4 py-3">常用标签可以反向生成规则建议，回到自动整理中心。</div>
            </div>
          </SectionCard>
          <SectionCard title="快捷入口" description="从标签页直接回到主链路。">
            <div className="space-y-2 text-sm">
              <Link href="/auto-archive" className="block rounded-xl bg-slate-50 px-4 py-3 text-slate-700">
                查看规则中心
              </Link>
              <Link href="/assets/search" className="block rounded-xl bg-slate-50 px-4 py-3 text-slate-700">
                查看搜索命中
              </Link>
            </div>
          </SectionCard>
        </aside>
      </div>
    </PageShell>
  );
}
