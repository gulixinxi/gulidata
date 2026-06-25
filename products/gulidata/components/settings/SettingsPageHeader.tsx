import Link from "next/link";
import { Button } from "@/components/ui/button";

export function SettingsPageHeader({
  onOpenAiSettingsHref = "/ai/overview",
  onOpenOnboarding,
}: {
  onOpenAiSettingsHref?: string;
  onOpenOnboarding: () => void;
}) {
  return (
    <section className="flex min-h-[78px] flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3">
      <div>
        <h1 className="text-xl font-semibold text-slate-950">系统设置</h1>
        <p className="mt-1 text-sm text-slate-500">管理工作空间、AI、目录扫描、搜索和支持信息。</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" asChild>
          <Link href={onOpenAiSettingsHref}>打开 AI 设置</Link>
        </Button>
        <Button variant="outline" size="sm" onClick={onOpenOnboarding}>
          重新打开首次引导
        </Button>
      </div>
    </section>
  );
}
