"use client";

import { useMemo } from "react";
import { Activity, AlertTriangle, Archive, CheckCircle2, Clock3, RotateCcw } from "lucide-react";
import { useActionHistory } from "@/lib/api/actions";
import { formatShortPath } from "@/lib/display/path";

function formatDate(value?: string | null) {
  if (!value) return "--";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("zh-CN", { hour12: false });
}

function formatAction(action: string) {
  if (action === "archive") return "归档";
  if (action === "delete") return "清理";
  if (action === "organize") return "整理";
  if (action === "move") return "移动";
  return action;
}

function statusTone(status: string) {
  if (status === "success" || status === "completed") return "bg-emerald-50 text-emerald-700";
  if (status === "failed") return "bg-rose-50 text-rose-700";
  if (status === "rolled_back") return "bg-amber-50 text-amber-700";
  return "bg-slate-100 text-slate-700";
}

export default function HistoryPage() {
  const { data, isLoading } = useActionHistory({ limit: 50 });
  const actions = useMemo(() => data?.actions || [], [data?.actions]);

  const metrics = useMemo(() => {
    const successCount = actions.filter((item) => item.status === "success" || item.status === "completed").length;
    const failedCount = actions.filter((item) => item.status === "failed").length;
    const rollbackCount = actions.filter((item) => item.status === "rolled_back").length;
    return {
      total: actions.length,
      successCount,
      failedCount,
      rollbackCount,
    };
  }, [actions]);

  return (
    <div className="pb-6">
      <div className="flex min-w-0 flex-col gap-5">
        <section className="rounded-panel border border-slate-200/80 bg-white/85 px-8 py-7 shadow-soft">
          <p className="mb-2 flex items-center gap-2 text-sm font-medium text-indigo-500">
            <Activity className="h-4 w-4" />
            操作历史 / 审计工作台
          </p>
          <h1 className="text-[30px] font-semibold tracking-tight text-slate-950">回看系统做过什么，也回看你确认过什么</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-500">
            这里集中展示归档、整理、清理等真实执行记录。P0 的目标不是做复杂运维后台，而是让每一步关键治理动作都能被看见。
          </p>
        </section>

        <section className="grid grid-cols-4 gap-4">
          {[
            { label: "最近记录", value: metrics.total, hint: "当前读取的审计条目", icon: Clock3, accent: "bg-slate-100 text-slate-700" },
            { label: "成功执行", value: metrics.successCount, hint: "已完成操作", icon: CheckCircle2, accent: "bg-emerald-50 text-emerald-700" },
            { label: "失败记录", value: metrics.failedCount, hint: "需要回看原因", icon: AlertTriangle, accent: "bg-rose-50 text-rose-700" },
            { label: "已回滚", value: metrics.rollbackCount, hint: "可撤销动作痕迹", icon: RotateCcw, accent: "bg-amber-50 text-amber-700" },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-card border border-slate-200/80 bg-white px-6 py-5 shadow-subtle"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">{item.label}</p>
                  <strong className="mt-2 block text-2xl font-semibold text-slate-950">{item.value}</strong>
                  <p className="mt-1 text-xs text-slate-500">{item.hint}</p>
                </div>
                <div className={`rounded-2xl p-3 ${item.accent}`}>
                  <item.icon className="h-4 w-4" />
                </div>
              </div>
            </div>
          ))}
        </section>

        <section className="rounded-panel border border-slate-200/80 bg-white/85 px-6 py-6 shadow-soft">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-950">执行记录</h2>
              <p className="mt-1 text-sm text-slate-500">优先读取数据库操作日志，没有时才回退到历史内存记录。</p>
            </div>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
              最近 50 条
            </span>
          </div>

          {isLoading ? (
            <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-14 text-center text-sm text-slate-500">
              正在整理最近的治理记录...
            </div>
          ) : !actions.length ? (
            <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-14 text-center text-sm text-slate-500">
              当前还没有操作记录。等你执行整理、归档或清理后，这里会开始形成可回看的审计轨迹。
            </div>
          ) : (
            <div className="space-y-4">
              {actions.map((item) => (
                <div
                  key={item.action_id}
                  className="rounded-[22px] border border-slate-200 bg-white px-5 py-5 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
                          {formatAction(item.action_type)}
                        </span>
                        <span className={`rounded-full px-3 py-1 text-xs font-medium ${statusTone(item.status)}`}>
                          {item.status}
                        </span>
                        {item.archive_id ? (
                          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">
                            <Archive className="mr-1 inline h-3.5 w-3.5" />
                            归档记录
                          </span>
                        ) : null}
                      </div>

                      <div className="mt-4 grid gap-3 md:grid-cols-2">
                        <div className="rounded-2xl bg-slate-50 px-4 py-3">
                          <p className="text-xs text-slate-500">来源路径</p>
                          <p title={item.source_path || ""} className="mt-1 truncate text-sm text-slate-800">
                            {formatShortPath(item.source_path)}
                          </p>
                        </div>
                        <div className="rounded-2xl bg-slate-50 px-4 py-3">
                          <p className="text-xs text-slate-500">目标路径</p>
                          <p title={item.target_path || ""} className="mt-1 truncate text-sm text-slate-800">
                            {formatShortPath(item.target_path)}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-500">
                        <span>文件 ID：{item.file_id || "--"}</span>
                        <span>操作 ID：{item.action_id}</span>
                        <span>时间：{formatDate(item.created_at)}</span>
                      </div>

                      {item.error_message ? (
                        <div className="mt-4 rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
                          失败原因：{item.error_message}
                        </div>
                      ) : null}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
