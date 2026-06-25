"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileImage,
  Languages,
  Loader2,
  RefreshCcw,
  Save,
  ScanText,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/system/empty-state";
import { PageHero, PageShell } from "@/components/system/page-shell";
import { StatCard } from "@/components/system/stat-card";
import { useBatchAnalyzeFiles } from "@/lib/api/ai";
import { useFiles, type FileResponse } from "@/lib/api/files";
import { formatShortPath } from "@/lib/display/path";

function looksLikeOcrCandidate(file: FileResponse) {
  const type = file.file_type.toLowerCase();
  const name = file.name.toLowerCase();
  return (
    ["pdf", "image", "png", "jpg", "jpeg", "webp"].includes(type) ||
    [".pdf", ".png", ".jpg", ".jpeg", ".webp"].some((ext) => name.endsWith(ext))
  );
}

function ocrStatus(file: FileResponse, result?: { file_id: string }) {
  if (result) return "识别完成";
  if (file.status === "failed") return "识别失败";
  if (file.status === "processing") return "识别中";
  return "等待识别";
}

export default function AssetOcrPage() {
  const { data: filesResponse, isLoading, refetch } = useFiles();
  const batchAnalyzeMutation = useBatchAnalyzeFiles();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedFileId, setSelectedFileId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const candidates = useMemo(
    () => (filesResponse?.files || []).filter(looksLikeOcrCandidate),
    [filesResponse?.files],
  );
  const results = batchAnalyzeMutation.data?.results || [];
  const selectedFile = candidates.find((file) => file.id === selectedFileId) || candidates[0] || null;
  const selectedResult = results.find((result) => result.file_id === selectedFile?.id);
  const status = selectedFile ? ocrStatus(selectedFile, selectedResult) : "等待识别";

  const toggleSelection = (fileId: string) => {
    setSelectedIds((current) =>
      current.includes(fileId) ? current.filter((id) => id !== fileId) : [...current, fileId],
    );
  };

  const recognizeSelected = (ids = selectedIds) => {
    if (!ids.length) return;
    batchAnalyzeMutation.mutate(ids);
  };

  return (
    <PageShell>
      <div className="flex min-w-0 flex-col gap-5 pb-6">
        <PageHero
          eyebrow={
            <>
              <ScanText className="h-4 w-4" />
              OCR 识别
            </>
          }
          title="左侧待识别队列，右侧查看预览与结果"
          description="PDF、图片和扫描件会进入统一文本提取队列。识别结果会回流到资料库、标签建议和 AI 搜索。"
          actions={
            <>
              <Button variant="outline" className="rounded-xl border-slate-200 bg-white" onClick={() => refetch()}>
                <RefreshCcw className="mr-2 h-4 w-4" />
                刷新队列
              </Button>
              <Button
                onClick={() => recognizeSelected()}
                disabled={!selectedIds.length || batchAnalyzeMutation.isPending}
                className="rounded-xl bg-slate-900 text-white hover:bg-slate-800"
              >
                {batchAnalyzeMutation.isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <ScanText className="mr-2 h-4 w-4" />
                )}
                重新识别选中项
              </Button>
            </>
          }
        />

        <section className="grid grid-cols-4 gap-4">
          <StatCard label="待识别队列" value={candidates.length} hint="图片、PDF、扫描件候选" />
          <StatCard label="已选文件" value={selectedIds.length} hint="本轮准备提交识别" />
          <StatCard label="本轮结果" value={results.length} hint="当前会话里的 OCR 反馈" />
          <StatCard label="识别语言" value="中文/英文" hint="默认自动识别，支持按后端配置切换" />
        </section>

        <section className="grid min-h-[620px] grid-cols-1 gap-5 xl:grid-cols-[minmax(420px,0.9fr)_minmax(0,1.1fr)]">
          <div className="rounded-panel border border-slate-200/80 bg-white/90 px-5 py-5 shadow-soft">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-950">待识别队列</h2>
                <p className="mt-1 text-sm text-slate-500">选择文件后，右侧会展示预览、状态、结果和操作。</p>
              </div>
              <Badge className="rounded-full bg-slate-100 text-slate-600 hover:bg-slate-100">
                {candidates.length} 个候选
              </Badge>
            </div>

            {isLoading ? (
              <EmptyState title="正在整理待识别文件" description="扫描入口或待整理中心发现图片、PDF、扫描件后，会进入这里排队识别。" />
            ) : candidates.length ? (
              <div className="space-y-3">
                {candidates.map((file) => {
                  const selected = selectedIds.includes(file.id);
                  const active = selectedFile?.id === file.id;
                  const result = results.find((item) => item.file_id === file.id);
                  return (
                    <button
                      key={file.id}
                      type="button"
                      onClick={() => setSelectedFileId(file.id)}
                      className={`flex w-full items-start gap-3 rounded-2xl border px-4 py-4 text-left transition ${
                        active ? "border-indigo-300 bg-indigo-50 ring-2 ring-indigo-100" : "border-slate-200 bg-slate-50 hover:bg-white"
                      }`}
                    >
                      <span
                        onClick={(event) => {
                          event.stopPropagation();
                          toggleSelection(file.id);
                        }}
                        className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                          selected ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-300 bg-white"
                        }`}
                      >
                        {selected ? <CheckCircle2 className="h-3.5 w-3.5" /> : null}
                      </span>
                      <div className="rounded-xl bg-white p-2 text-indigo-500 shadow-sm">
                        <FileImage className="h-4 w-4" />
                      </div>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-slate-950">{file.name}</span>
                        <span title={file.path} className="mt-1 block truncate text-xs text-slate-500">
                          {formatShortPath(file.path)}
                        </span>
                        <span className="mt-2 inline-flex rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600">
                          {ocrStatus(file, result)}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                title="暂无待识别文件"
                description="你可以先添加扫描目录。图片、PDF 或扫描件进入系统后，这里会形成 OCR 队列。"
                action={
                  <Button onClick={() => refetch()} className="rounded-xl bg-slate-900 text-white hover:bg-slate-800">
                    刷新队列
                  </Button>
                }
              />
            )}
          </div>

          <div className="rounded-panel border border-slate-200/80 bg-white/90 px-5 py-5 shadow-soft">
            {!selectedFile ? (
              <EmptyState
                title="请选择一个文件查看 OCR 详情"
                description="左侧选择文件后，这里会展示文件预览、OCR 文本、识别语言、状态和操作。"
              />
            ) : (
              <div className="space-y-5">
                <div className="flex items-start gap-4">
                  <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                    <FileImage className="h-9 w-9" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-indigo-600">文件预览</p>
                    <h2 className="mt-1 truncate text-xl font-semibold text-slate-950">{selectedFile.name}</h2>
                    <p title={selectedFile.path} className="mt-1 truncate text-sm text-slate-500">
                      {formatShortPath(selectedFile.path, 72)}
                    </p>
                  </div>
                </div>

                <div className="grid gap-3 md:grid-cols-3">
                  <InfoCard icon={Languages} label="识别语言" value="中文/英文自动" />
                  <InfoCard icon={ScanText} label="识别状态" value={status} />
                  <InfoCard
                    icon={status === "识别失败" ? AlertTriangle : CheckCircle2}
                    label="失败原因"
                    value={status === "识别失败" ? "后端返回失败，建议重新识别。" : "暂无失败。"}
                  />
                </div>

                <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-slate-950">OCR 文本结果</p>
                    <Badge className="rounded-full bg-white text-slate-600 hover:bg-white">
                      {selectedResult ? `置信度 ${Math.round(selectedResult.confidence * 100)}%` : "等待识别"}
                    </Badge>
                  </div>
                  <p className="min-h-[180px] whitespace-pre-wrap rounded-2xl bg-white px-4 py-4 text-sm leading-6 text-slate-600">
                    {selectedResult
                      ? `${selectedResult.file_name}\n\n类型：${selectedResult.file_type}\n识别结果已生成。完整 OCR 文本会在接入后端返回后同步展示到这里，并回流到资料库和 AI 搜索。`
                      : "暂无 OCR 文本。点击“重新识别”后，结果会先显示在这里，再保存到资料库和 AI 搜索索引。"}
                  </p>
                </div>

                <div className="rounded-2xl border border-indigo-100 bg-indigo-50 px-4 py-4">
                  <p className="text-sm font-semibold text-indigo-950">推荐操作</p>
                  {message ? <p className="mt-2 text-xs text-indigo-800">{message}</p> : null}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      onClick={() => recognizeSelected([selectedFile.id])}
                      disabled={batchAnalyzeMutation.isPending}
                      className="rounded-xl bg-slate-900 text-white hover:bg-slate-800"
                    >
                      {batchAnalyzeMutation.isPending ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <RefreshCcw className="mr-2 h-4 w-4" />
                      )}
                      重新识别
                    </Button>
                    <Button
                      variant="outline"
                      className="rounded-xl border-indigo-200 bg-white"
                      onClick={() => {
                        setMessage("已记录保存意图。接入真实后端后，这里会把 OCR 文本写入资料库知识对象。");
                      }}
                    >
                      <Save className="mr-2 h-4 w-4" />
                      保存到资料库
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </PageShell>
  );
}

function InfoCard({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Languages;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
      <p className="flex items-center gap-2 text-xs font-medium text-slate-500">
        <Icon className="h-4 w-4 text-indigo-500" />
        {label}
      </p>
      <p className="mt-2 text-sm font-semibold text-slate-950">{value}</p>
    </div>
  );
}
