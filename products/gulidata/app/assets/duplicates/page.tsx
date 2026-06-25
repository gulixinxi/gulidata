"use client";

import { useMemo } from "react";
import { Archive, Copy, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/system/empty-state";
import { PageHero, PageShell } from "@/components/system/page-shell";
import { SectionCard } from "@/components/system/section-card";
import { StatCard } from "@/components/system/stat-card";
import { useConfirmFiles, useFiles, type FileResponse } from "@/lib/api/files";
import { useDuplicates } from "@/lib/api/duplicates";

function looksLikeImage(file: FileResponse) {
  const type = file.file_type.toLowerCase();
  const name = file.name.toLowerCase();
  return ["image", "png", "jpg", "jpeg", "webp"].includes(type)
    || [".png", ".jpg", ".jpeg", ".webp"].some((ext) => name.endsWith(ext));
}

function buildSimilarityBuckets(files: FileResponse[]) {
  const buckets = new Map<string, FileResponse[]>();
  for (const file of files) {
    const base = file.name
      .replace(/\.[^.]+$/, "")
      .replace(/[_\-\s]?\(\d+\)$/g, "")
      .replace(/[_\-\s]?\d{1,2}$/g, "")
      .trim()
      .toLowerCase();
    if (!base) {
      continue;
    }
    buckets.set(base, [...(buckets.get(base) || []), file]);
  }
  return Array.from(buckets.entries())
    .map(([key, group]) => ({ key, files: group }))
    .filter((group) => group.files.length > 1)
    .slice(0, 8);
}

export default function AssetDuplicatesPage() {
  const { data: duplicateData, isLoading } = useDuplicates();
  const { data: filesResponse } = useFiles();
  const confirmMutation = useConfirmFiles();
  const imageFiles = useMemo(() => (filesResponse?.files || []).filter(looksLikeImage), [filesResponse?.files]);
  const similarityGroups = useMemo(() => buildSimilarityBuckets(imageFiles), [imageFiles]);
  const duplicateGroups = duplicateData?.groups || [];

  return (
    <PageShell>
      <div className="flex min-w-0 flex-col gap-5">
        <PageHero
          eyebrow={
            <>
              <Copy className="h-4 w-4" />
              重复文件
            </>
          }
          title="集中处理重复文件和相似素材"
          description="重复文件先进入建议池，用户确认后再清理或归档。处理结果会回流到资料库对象状态。"
        />

        <section className="grid grid-cols-4 gap-4">
            <StatCard label="重复组" value={duplicateGroups.length} hint="基于内容识别出的重复文件" />
            <StatCard label="相似素材组" value={similarityGroups.length} hint="基于名称聚合出的相似图片" />
            <StatCard
            label="待清理副本"
            value={duplicateGroups.reduce((sum, item) => sum + Math.max(0, item.file_count - 1), 0)}
            hint="可以直接移除的重复副本"
          />
            <StatCard label="治理状态" value="可执行" hint="支持批量清理和整组归档" />
          </section>

        <section className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-5">
          <SectionCard title="重复文件建议池" description="优先移除额外副本，只留下主版本。">
            {isLoading ? (
              <EmptyState title="正在分析重复关系" description="重复组准备好后会自动出现在这里。" />
            ) : duplicateGroups.length ? (
              <div className="space-y-4">
                {duplicateGroups.map((group) => (
                  <div key={group.id} className="rounded-2xl border border-slate-200 bg-white px-5 py-5">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-base font-semibold text-slate-950">{group.file_count} 个重复文件</p>
                        <p className="mt-1 text-sm text-slate-500">{group.files[0]?.name}</p>
                        <p className="mt-2 text-xs text-slate-500">处理结果会同步更新资料库对象状态。</p>
                      </div>
                      <Badge className="rounded-full bg-rose-50 text-rose-700 hover:bg-rose-50">重复关系</Badge>
                    </div>
                    <div className="mt-4 flex justify-end gap-2">
                      <Button
                        onClick={() =>
                          confirmMutation.mutate({
                            file_ids: group.files.slice(1).map((file) => file.id),
                            action: "delete",
                          })
                        }
                        disabled={confirmMutation.isPending}
                        variant="outline"
                        className="rounded-xl border-rose-200 bg-white text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="mr-2 h-4 w-4" />
                        移除副本
                      </Button>
                      <Button
                        onClick={() =>
                          confirmMutation.mutate({
                            file_ids: group.files.map((file) => file.id),
                            action: "archive",
                          })
                        }
                        disabled={confirmMutation.isPending}
                        variant="outline"
                        className="rounded-xl border-slate-200 bg-white"
                      >
                        <Archive className="mr-2 h-4 w-4" />
                        移动副本到归档
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState title="没有重复文件" description="完成扫描后，系统会根据文件名、大小和内容相似度识别重复项。" />
            )}
          </SectionCard>

          <SectionCard title="相似素材" description="适合处理多张近似图片、不同版本海报或反复导出的图像。">
            {similarityGroups.length ? (
              <div className="space-y-4">
                {similarityGroups.map((group) => (
                  <div key={group.key} className="rounded-2xl border border-slate-200 bg-white px-5 py-5">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-base font-semibold text-slate-950">{group.files.length} 张相似素材</p>
                        <p className="mt-1 text-sm text-slate-500">{group.key}</p>
                        <p className="mt-2 text-xs text-slate-500">保留主版本、删除副本、移动副本或整组归档。</p>
                      </div>
                      <Badge className="rounded-full bg-indigo-50 text-indigo-700 hover:bg-indigo-50">相似组</Badge>
                    </div>
                    <div className="mt-4 flex justify-end gap-2">
                      <Button
                        onClick={() =>
                          confirmMutation.mutate({
                            file_ids: group.files.map((file) => file.id),
                            action: "archive",
                          })
                        }
                        disabled={confirmMutation.isPending}
                        variant="outline"
                        className="rounded-xl border-slate-200 bg-white"
                      >
                        <Archive className="mr-2 h-4 w-4" />
                        整组归档
                      </Button>
                      <Button
                        onClick={() =>
                          confirmMutation.mutate({
                            file_ids: group.files.slice(1).map((file) => file.id),
                            action: "delete",
                          })
                        }
                        disabled={confirmMutation.isPending}
                        variant="outline"
                        className="rounded-xl border-rose-200 bg-white text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="mr-2 h-4 w-4" />
                        仅保留一个
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState title="没有相似素材组" description="等系统积累更多图片后，这里会开始聚合近似素材。" />
            )}
          </SectionCard>
        </section>
      </div>
    </PageShell>
  );
}
