import type { ReactNode } from "react";
import { CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";

const defaultItems = [
  "当前只是预览，不会移动文件。",
  "确认后才会归档。",
  "默认不删除原文件。",
  "移动、复制、重命名前会生成整理记录。",
  "已开启回滚记录，可查看整理历史。",
];

export function SafetyNotice({
  title = "安全提示",
  items = defaultItems,
  compact = false,
  variant = "default",
  className,
}: {
  title?: string;
  items?: ReactNode[];
  compact?: boolean;
  variant?: "default" | "soft";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border px-4 py-3",
        variant === "soft" ? "border-emerald-100 bg-emerald-50/70" : "border-slate-200 bg-slate-50",
        className,
      )}
    >
      <p className="flex items-center gap-2 text-sm font-semibold text-slate-950">
        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
        {title}
      </p>
      <ul className={cn("mt-2 space-y-1 text-xs leading-5 text-slate-600", compact ? "space-y-0.5" : "space-y-1")}>
        {items.map((item, index) => (
          <li key={index} className="flex gap-2">
            <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
