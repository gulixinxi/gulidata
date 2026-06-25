import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type StatusBadgeVariant =
  | "safe"
  | "risk"
  | "danger"
  | "mode"
  | "muted"
  | "info"
  | "success"
  | "warning";

const variantClassNames: Record<StatusBadgeVariant, string> = {
  safe: "bg-emerald-50 text-emerald-700 hover:bg-emerald-50 border-emerald-100",
  risk: "bg-amber-50 text-amber-700 hover:bg-amber-50 border-amber-100",
  danger: "bg-rose-50 text-rose-700 hover:bg-rose-50 border-rose-100",
  mode: "bg-indigo-50 text-indigo-700 hover:bg-indigo-50 border-indigo-100",
  muted: "bg-slate-100 text-slate-600 hover:bg-slate-100 border-slate-200",
  info: "bg-sky-50 text-sky-700 hover:bg-sky-50 border-sky-100",
  success: "bg-emerald-50 text-emerald-700 hover:bg-emerald-50 border-emerald-100",
  warning: "bg-amber-50 text-amber-700 hover:bg-amber-50 border-amber-100",
};

export function StatusBadge({
  children,
  variant = "muted",
  icon,
  className,
}: {
  children: ReactNode;
  variant?: StatusBadgeVariant;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <Badge className={cn("rounded-full border px-3 py-1 text-xs font-medium", variantClassNames[variant], className)}>
      {icon ? <span className="mr-1 inline-flex items-center">{icon}</span> : null}
      {children}
    </Badge>
  );
}
