"use client";

import { ArrowRight, Check, CheckCircle2 } from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import {
  getOnboardingStepIndex,
  onboardingStepMeta,
  type OnboardingStepId,
} from "@/lib/onboarding/state";

const flowSteps: Array<{
  id: Exclude<OnboardingStepId, "completed">;
  index: number;
}> = [
  { id: "choose_mode", index: 1 },
  { id: "configure_model", index: 2 },
  { id: "select_directory", index: 3 },
  { id: "select_classification", index: 4 },
  { id: "scan_preview", index: 5 },
  { id: "confirm_organize", index: 6 },
];

type LegacyStepId = "model" | "source" | "scan" | "review" | "archive";
type FlowStepId = OnboardingStepId | LegacyStepId;

const legacyStepMap: Record<LegacyStepId, OnboardingStepId> = {
  model: "configure_model",
  source: "select_directory",
  scan: "scan_preview",
  review: "confirm_organize",
  archive: "completed",
};

function normalizeStep(step: FlowStepId): OnboardingStepId {
  return step in legacyStepMap ? legacyStepMap[step as LegacyStepId] : (step as OnboardingStepId);
}

export function OnboardingProgressFlow({
  currentStep,
  className,
  compact = false,
  onStepClick,
  onLockedStepClick,
}: {
  currentStep: FlowStepId;
  className?: string;
  compact?: boolean;
  onStepClick?: (step: OnboardingStepId) => void;
  onLockedStepClick?: (step: OnboardingStepId) => void;
}) {
  const normalizedStep = normalizeStep(currentStep);
  const currentIndex = normalizedStep === "completed" ? flowSteps.length : getOnboardingStepIndex(normalizedStep);
  const completed = normalizedStep === "completed";

  return (
    <div
      className={cn(
        "rounded-panel border border-slate-200/80 bg-white/92 px-5 py-5 shadow-soft",
        className,
      )}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-950">首次引导六步流程</h2>
          <p className="mt-1 text-sm text-slate-500">
            仅用于首次使用引导，按选择整理场景、配置 AI 模型、选择资料目录、设置归档位置与分类方案、扫描并预览建议、确认归档并进入资料库的顺序完成初始化。
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
          {completed ? <CheckCircle2 className="h-3.5 w-3.5" /> : null}
          {completed ? "已完成" : `当前：${onboardingStepMeta[normalizedStep]?.title || "待开始"}`}
        </span>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="flex min-w-[900px] items-stretch gap-3">
          {flowSteps.map((step, index) => {
            const meta = onboardingStepMeta[step.id];
            const active = !completed && index === currentIndex;
            const done = completed || index < currentIndex;
            const canOpen = Boolean(onStepClick) && (active || done);

            return (
              <div key={step.id} className="flex min-w-0 items-stretch gap-3">
                <motion.button
                  type="button"
                  whileHover={canOpen ? { y: -2 } : undefined}
                  whileTap={canOpen ? { scale: 0.99 } : undefined}
                  onClick={() => {
                    if (active || done) {
                      onStepClick?.(step.id);
                      return;
                    }
                    onLockedStepClick?.(step.id);
                  }}
                  disabled={!canOpen && !onLockedStepClick}
                  className={cn(
                    "flex min-h-[118px] min-w-[160px] max-w-[200px] flex-1 items-start gap-3 rounded-2xl border px-4 py-4 text-left transition",
                    active
                      ? "border-indigo-300 bg-gradient-to-br from-indigo-50 to-white text-indigo-800 ring-2 ring-indigo-100"
                      : done
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                        : "border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-300 hover:bg-white",
                    canOpen ? "cursor-pointer" : "cursor-default",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
                      active
                        ? "bg-indigo-600 text-white shadow-sm"
                        : done
                          ? "bg-emerald-600 text-white"
                          : "bg-white text-slate-500",
                    )}
                  >
                    {done ? <Check className="h-4 w-4" /> : step.index}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{meta.title}</span>
                    {!compact ? (
                      <span className="mt-1 block text-xs leading-5 text-slate-500">{meta.description}</span>
                    ) : null}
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
                </motion.button>
                {index < flowSteps.length - 1 ? (
                  <div className="hidden items-center text-slate-300 xl:flex">
                    <ArrowRight className="h-4 w-4" />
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

export type { OnboardingStepId };
