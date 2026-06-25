"use client";

import { useAnalytics } from "@/lib/api/analytics";
import {
  Archive,
  BarChart3,
  Clock3,
  Files,
  HardDrive,
  Sparkles,
  TrendingUp,
} from "lucide-react";

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export default function AnalyticsPage() {
  const { data: analyticsData, isLoading } = useAnalytics();

  const overview = analyticsData?.overview;
  const fileTypes = analyticsData?.file_types || [];
  const recentActivity = analyticsData?.recent_activity || [];

  return (
    <div className="pb-6">
      <div className="grid gap-5 grid-cols-[minmax(0,1fr)_330px]">
        <div className="flex min-w-0 flex-col gap-5">
          <section className="rounded-panel border border-slate-200/80 bg-white/85 px-8 py-7 shadow-soft">
            <p className="mb-2 flex items-center gap-2 text-sm font-medium text-indigo-500">
              <BarChart3 className="h-4 w-4" />
              文件分析工作台
            </p>
            <h1 className="text-[30px] font-semibold tracking-tight text-slate-950">
              用数据看清资料库状态
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-500">
              这里不是传统报表页，而是资料治理的观察面。你可以快速判断待整理压力、归档完成度、类型结构和最近行为。
            </p>
          </section>

          <section className="grid gap-4 grid-cols-4">
            {[
              {
                label: "总文件数",
                value: overview?.total_files ?? 0,
                hint: formatSize(overview?.total_size ?? 0),
                icon: <Files className="h-5 w-5" />,
                accent: "bg-blue-50 text-blue-500",
              },
              {
                label: "待整理",
                value: overview?.pending_files ?? 0,
                hint: "当前待处理文件",
                icon: <Clock3 className="h-5 w-5" />,
                accent: "bg-amber-50 text-amber-500",
              },
              {
                label: "已归档",
                value: overview?.archived_files ?? 0,
                hint: "已进入归档体系",
                icon: <Archive className="h-5 w-5" />,
                accent: "bg-emerald-50 text-emerald-500",
              },
              {
                label: "项目 / 客户",
                value: `${overview?.total_projects ?? 0} / ${overview?.total_clients ?? 0}`,
                hint: "治理对象规模",
                icon: <TrendingUp className="h-5 w-5" />,
                accent: "bg-violet-50 text-violet-500",
              },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-card border border-slate-200/80 bg-white px-6 py-5 shadow-subtle"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-slate-500">{item.label}</p>
                    <strong className="mt-2 block text-2xl font-semibold text-slate-950">
                      {item.value}
                    </strong>
                    <p className="mt-1 text-xs text-slate-500">{item.hint}</p>
                  </div>
                  <div className={`rounded-2xl p-3 ${item.accent}`}>{item.icon}</div>
                </div>
              </div>
            ))}
          </section>

          <section className="rounded-panel border border-slate-200/80 bg-white/85 px-6 py-6 shadow-soft">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-950">文件类型分布</h2>
                <p className="mt-1 text-sm text-slate-500">观察当前资料库由哪些类型构成，识别高占用内容。</p>
              </div>
              <div className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                {fileTypes.length} 种类型
              </div>
            </div>

            {isLoading ? (
              <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-14 text-center text-sm text-slate-500">
                正在整理资料治理数据...
              </div>
            ) : fileTypes.length ? (
              <div className="space-y-4">
                {fileTypes.map((typeStat) => {
                  const percentage = overview?.total_files
                    ? (typeStat.count / overview.total_files) * 100
                    : 0;
                  return (
                    <div key={typeStat.type} className="rounded-2xl bg-slate-50 px-4 py-4">
                      <div className="mb-2 flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{typeStat.type}</p>
                          <p className="mt-1 text-xs text-slate-500">
                            {typeStat.count} 个文件 · {formatSize(typeStat.total_size)}
                          </p>
                        </div>
                        <span className="text-sm font-medium text-slate-700">
                          {percentage.toFixed(1)}%
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-14 text-center text-sm text-slate-500">
                当前还没有可展示的文件类型分布。先完成一轮扫描后，这里会开始形成结构视图。
              </div>
            )}
          </section>

          <section className="rounded-panel border border-slate-200/80 bg-white/85 px-6 py-6 shadow-soft">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-950">最近活动</h2>
                <p className="mt-1 text-sm text-slate-500">帮助你观察最近几次扫描、归档与清理动作是否均衡推进。</p>
              </div>
            </div>

            {recentActivity.length ? (
              <div className="space-y-3">
                {recentActivity.map((activity) => (
                  <div
                    key={activity.date}
                    className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{activity.date}</p>
                      <p className="mt-1 text-xs text-slate-500">资料治理活动记录</p>
                    </div>
                    <div className="flex flex-wrap gap-3 text-sm">
                      <span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-700">
                        归档 {activity.files_archived}
                      </span>
                      <span className="rounded-full bg-blue-50 px-3 py-1 text-blue-700">
                        扫描 {activity.files_scanned}
                      </span>
                      <span className="rounded-full bg-rose-50 px-3 py-1 text-rose-700">
                        删除 {activity.files_deleted}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-14 text-center text-sm text-slate-500">
                当前还没有最近活动记录。完成扫描、整理或归档后，这里会开始出现治理节奏。
              </div>
            )}
          </section>
        </div>

        <aside className="grid gap-5 sticky top-4 h-fit">
          <section className="rounded-panel border border-slate-200/80 bg-white/85 px-6 py-5 shadow-soft">
            <h2 className="text-lg font-semibold text-slate-950">治理观察</h2>
            <div className="mt-4 space-y-3 text-sm text-slate-600">
              <div className="rounded-2xl bg-slate-50 px-4 py-3">
                <p className="font-medium text-slate-900">待整理压力</p>
                <p className="mt-1 text-xs text-slate-500">
                  {overview?.pending_files ?? 0} 个文件仍待确认，说明扫描入口已经在持续产生治理任务。
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 px-4 py-3">
                <p className="font-medium text-slate-900">归档进度</p>
                <p className="mt-1 text-xs text-slate-500">
                  已归档 {overview?.archived_files ?? 0} 个文件，下一步重点是增强标签与知识对象沉淀。
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 px-4 py-3">
                <p className="font-medium text-slate-900">空间结构</p>
                <p className="mt-1 text-xs text-slate-500">
                  总占用 {formatSize(overview?.total_size ?? 0)}，建议联动重复文件与大文件治理页面。
                </p>
              </div>
            </div>
          </section>

          <section className="rounded-panel border border-slate-200/80 bg-white/85 px-6 py-5 shadow-soft">
            <div className="flex items-center gap-3">
              <div className="rounded-2xl bg-indigo-50 p-3 text-indigo-500">
                <HardDrive className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">下一步建议</p>
                <p className="mt-1 text-xs text-slate-500">
                  结合重复文件页、待整理页和 OCR 入口一起看，最容易发现当前治理短板。
                </p>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-2 rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
              <Sparkles className="h-4 w-4 text-indigo-500" />
              这里适合作为“大文件”与“高风险文件”专项分析的入口。
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

