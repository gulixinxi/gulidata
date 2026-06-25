import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { SettingsBundle } from "@/lib/settings";
import { SettingsSectionCard } from "@/components/settings/SettingsSectionCard";

export function DirectoryScanSettingsCard({ settings }: { settings?: SettingsBundle }) {
  return (
    <SettingsSectionCard title="目录与扫描" description="统一管理长期关注目录、临时整理目录、扫描深度、排除目录和风险目录说明。">
      <div className="grid grid-cols-1 sm:grid-cols-2">
        <div className="flex min-h-[72px] flex-col justify-center border-b border-r border-slate-100 px-4">
          <p className="text-xs font-medium text-slate-500">已接入目录数量</p>
          <p className="mt-1 text-[13px] font-semibold text-slate-900">{settings?.scan_paths.length || 0} 个</p>
        </div>
        <div className="flex min-h-[72px] flex-col justify-center border-b border-slate-100 px-4">
          <p className="text-xs font-medium text-slate-500">扫描深度</p>
          <p className="mt-1 text-[13px] font-semibold text-slate-900">默认按当前目录层级扫描</p>
        </div>
        <div className="flex min-h-[72px] flex-col justify-center border-b border-r border-slate-100 px-4">
          <p className="text-xs font-medium text-slate-500">排除目录</p>
          <p className="mt-1 text-[13px] font-semibold text-slate-900">{settings?.excluded_paths.length || 0} 个已配置</p>
        </div>
        <div className="flex min-h-[72px] flex-col justify-center border-b border-slate-100 px-4">
          <p className="text-xs font-medium text-slate-500">文件类型范围</p>
          <p className="mt-1 text-[13px] font-semibold text-slate-900">
            {settings?.file_type_filters?.length ? `${settings.file_type_filters.length} 类文件` : "默认全类型"}
          </p>
        </div>
        <div className="flex min-h-[72px] flex-col justify-center border-r border-slate-100 px-4">
          <p className="text-xs font-medium text-slate-500">长期关注目录</p>
          <p className="mt-1 text-[13px] font-semibold text-slate-900">适合桌面、下载、微信文件等固定来源</p>
        </div>
        <div className="flex min-h-[72px] flex-col justify-center px-4">
          <p className="text-xs font-medium text-slate-500">临时整理目录</p>
          <p className="mt-1 text-[13px] font-semibold text-slate-900">一次性扫描的结果会保留在工作台</p>
        </div>
      </div>
      <div className="border-t border-slate-100 px-4 py-3 text-xs leading-5 text-slate-500">
        风险目录说明：项目目录、软件目录、隐私目录或重名密集目录会优先提示人工确认。
      </div>
      <div className="flex flex-wrap gap-2 border-t border-slate-100 px-4 py-3">
        <Button variant="outline" size="sm" className="h-8 px-2 text-xs" asChild>
          <Link href="/scan">添加长期目录</Link>
        </Button>
        <Button variant="ghost" size="sm" className="h-8 px-2 text-xs" asChild>
          <Link href="/organize?tab=temp">临时整理记录</Link>
        </Button>
        <Button variant="ghost" size="sm" className="h-8 px-2 text-xs" asChild>
          <Link href="/organize?tab=scheduled">定期整理</Link>
        </Button>
      </div>
    </SettingsSectionCard>
  );
}
