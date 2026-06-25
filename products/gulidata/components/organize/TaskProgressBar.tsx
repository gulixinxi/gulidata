"use client";

import { Check, ChevronRight } from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

const taskSteps = [
  { id: "select_directory", title: "选择目录", description: "先选要整理的文件夹" },
  { id: "scan", title: "扫描", description: "只读取信息，不改原文件" },
  { id: "preview", title: "看建议", description: "逐条查看整理建议" },
  { id: "confirm", title: "确认", description: "人工确认后才执行" },
  { id: "done", title: "完成", description: "进入资料库或继续搜索" },
] as const;

export type TaskProgressStepId = (typeof taskSteps)[number]["id"];

export function TaskProgressBar({
  currentStep,
  className,
}: {
  currentStep: TaskProgressStepId;
  className?: string;
}) {
  const currentIndex = taskSteps.findIndex((step) => step.id === currentStep);

  return (
    <div className={cn("rounded-panel border border-slate-200/80 bg-white/90 px-5 py-5 shadow-soft", className)}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-950">当前整理任务</h2>
          <p className="mt-1 text-sm text-slate-500">这是本次整理的进度，不是系统首次配置流程。</p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
          5 步任务线
        </span>
      </div>
      <div className="overflow-x-auto pb-1">
        <div className="flex min-w-[860px] items-stretch gap-3">
          {taskSteps.map((step, index) => {
            const active = index === currentIndex;
            const done = index < currentIndex;
            return (
              <div key={step.id} className="flex min-w-0 items-stretch gap-3">
                <motion.div
                  whileHover={{ y: -2 }}
                  className={cn(
                    "flex min-h-[112px] min-w-[160px] max-w-[190px] flex-1 items-start gap-3 rounded-2xl border px-4 py-4",
                    active
                      ? "border-indigo-300 bg-gradient-to-br from-indigo-50 to-white text-indigo-800 ring-2 ring-indigo-100"
                      : done
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                        : "border-slate-200 bg-slate-50 text-slate-500",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
                      active ? "bg-indigo-600 text-white" : done ? "bg-emerald-600 text-white" : "bg-white text-slate-500",
                    )}
                  >
                    {done ? <Check className="h-4 w-4" /> : index + 1}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{step.title}</span>
                    <span className="mt-1 block text-xs leading-5 text-slate-500">{step.description}</span>
                    <span
                      className={cn(
                        "mt-3 inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium",
                        active
                          ? "bg-indigo-100 text-indigo-700"
                          : done
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-slate-100 text-slate-500",
                      )}
                    >
                      {done ? "已完成" : active ? "当前步骤" : "下一步"}
                    </span>
                  </span>
                </motion.div>
                {index < taskSteps.length - 1 ? (
                  <div className="hidden items-center text-slate-300 xl:flex">
                    <ChevronRight className="h-4 w-4" />
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
