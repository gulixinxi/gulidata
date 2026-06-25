import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const sceneCopy: Record<string, { title: string; description: string }> = {
  organize: {
    title: "当前为本地兜底 / 演示建议，不会伪装成真实执行结果。",
    description: "演示建议用于体验流程，真实移动需要后端或本地文件环境支持。",
  },
  assets: {
    title: "当前为本地兜底 / 演示建议，不会伪装成真实执行结果。",
    description: "本地记录用于展示整理结果，不等同于真实文件已移动。",
  },
  search: {
    title: "当前为本地兜底 / 演示建议，不会伪装成真实执行结果。",
    description: "当前为基础资料搜索，搜索范围包括文件名、分类、标签、摘要和路径。",
  },
  autoArchive: {
    title: "当前为本地兜底 / 演示建议，不会伪装成真实执行结果。",
    description: "规则推荐来自确认记录，不会自动接管文件移动。",
  },
  settings: {
    title: "当前为本地兜底 / 演示建议，不会伪装成真实执行结果。",
    description: "这里展示的是配置状态与提示，不代表真实整理已经执行。",
  },
};

export function FallbackNotice({
  scene = "organize",
  compact = false,
  title,
  description,
  className,
  footer,
}: {
  scene?: keyof typeof sceneCopy;
  compact?: boolean;
  title?: ReactNode;
  description?: ReactNode;
  className?: string;
  footer?: ReactNode;
}) {
  const copy = sceneCopy[scene];

  return (
    <div className={cn("rounded-2xl border border-amber-100 bg-amber-50/80 px-4 py-3 text-sm text-amber-800", className)}>
      <div className="flex flex-wrap items-center gap-2">
        <Badge className="rounded-full bg-white text-amber-700 hover:bg-white">fallback / 演示建议</Badge>
        <p className="font-semibold text-amber-900">{title || copy.title}</p>
      </div>
      <p className={cn("mt-1 text-xs leading-5 text-amber-700", compact ? "max-w-none" : "max-w-3xl")}>
        {description || copy.description}
      </p>
      {footer ? <div className="mt-2 text-xs leading-5 text-amber-700">{footer}</div> : null}
    </div>
  );
}
