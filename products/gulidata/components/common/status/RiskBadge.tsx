import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type RiskLevel = "low" | "medium" | "high";
export type RiskType = "privacy" | "duplicate" | "project" | "software" | "executable" | "unknown";

const levelClassNames: Record<RiskLevel, string> = {
  low: "bg-emerald-50 text-emerald-700 hover:bg-emerald-50 border-emerald-100",
  medium: "bg-amber-50 text-amber-700 hover:bg-amber-50 border-amber-100",
  high: "bg-rose-50 text-rose-700 hover:bg-rose-50 border-rose-100",
};

const typeLabels: Record<RiskType, string> = {
  privacy: "可能包含隐私信息",
  duplicate: "可能存在重名文件",
  project: "可能是项目目录",
  software: "可能是软件目录",
  executable: "可能包含可执行文件",
  unknown: "建议人工确认",
};

export function RiskBadge({
  type = "unknown",
  level = "medium",
  className,
  children,
}: {
  type?: RiskType;
  level?: RiskLevel;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <Badge className={cn("rounded-full border px-3 py-1 text-xs font-medium", levelClassNames[level], className)}>
      {children || typeLabels[type]}
    </Badge>
  );
}
