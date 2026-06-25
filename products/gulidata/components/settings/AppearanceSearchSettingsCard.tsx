import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { SettingsBundle } from "@/lib/settings";
import { SettingsSectionCard } from "@/components/settings/SettingsSectionCard";

export function AppearanceSearchSettingsCard({ settings }: { settings?: SettingsBundle }) {
  return (
    <SettingsSectionCard title="外观与搜索" description="统一管理主题、当前搜索模式、OCR、摘要和索引。">
      <div className="grid sm:grid-cols-2">
        <div className="flex min-h-[72px] flex-col justify-center border-b border-r border-slate-100 px-4">
          <p className="text-xs font-medium text-slate-500">主题</p>
          <p className="mt-1 text-[13px] font-semibold text-slate-900">{settings?.theme || "light"}</p>
        </div>
        <div className="flex min-h-[72px] flex-col justify-center border-b border-slate-100 px-4">
          <p className="text-xs font-medium text-slate-500">当前搜索模式</p>
          <p className="mt-1 text-[13px] font-semibold text-slate-900">
            {settings?.search_preferences?.default_mode === "global" ? "基础资料搜索" : settings?.search_preferences?.default_mode || "基础资料搜索"}
          </p>
        </div>
        <div className="flex min-h-[72px] flex-col justify-center border-b border-r border-slate-100 px-4">
          <p className="text-xs font-medium text-slate-500">OCR 设置</p>
          <p className="mt-1 text-[13px] font-semibold text-slate-900">
            {settings?.ocr_preferences?.auto_extract_after_archive ? "归档后自动提取" : "归档后手动提取"}
          </p>
        </div>
        <div className="flex min-h-[72px] flex-col justify-center border-b border-slate-100 px-4">
          <p className="text-xs font-medium text-slate-500">AI 摘要</p>
          <p className="mt-1 text-[13px] font-semibold text-slate-900">
            {settings?.extraction_preferences?.include_summary ? "已开启" : "未开启"}
          </p>
        </div>
        <div className="flex min-h-[72px] flex-col justify-center border-r border-slate-100 px-4">
          <p className="text-xs font-medium text-slate-500">索引状态</p>
          <p className="mt-1 text-[13px] font-semibold text-slate-900">{settings?.vector_db || "chroma"}</p>
        </div>
        <div className="flex min-h-[72px] flex-col justify-center px-4">
          <p className="text-xs font-medium text-slate-500">布局偏好</p>
          <p className="mt-1 text-[13px] font-semibold text-slate-900">{settings?.default_view_mode || "grid"}</p>
        </div>
      </div>
      <div className="border-t border-slate-100 px-4 py-3 text-xs leading-5 text-slate-500">
        没有模型也可以先用基础资料搜索。配置 AI 后，可进一步支持摘要、OCR 和语义搜索。
      </div>
      <div className="flex flex-wrap gap-2 border-t border-slate-100 px-4 py-3">
        <Button variant="outline" size="sm" className="h-8 px-2 text-xs" asChild>
          <Link href="/search">打开搜索</Link>
        </Button>
        <Button variant="ghost" size="sm" className="h-8 px-2 text-xs" asChild>
          <Link href="/assets">查看资料库</Link>
        </Button>
      </div>
    </SettingsSectionCard>
  );
}
