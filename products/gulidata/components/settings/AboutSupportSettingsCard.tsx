import { Button } from "@/components/ui/button";
import { Copy, ExternalLink, Headphones, Info, Mail, MessageCircle, Sparkles } from "lucide-react";
import { supportConfig } from "@/lib/config/support";
import { SettingsSectionCard } from "@/components/settings/SettingsSectionCard";

export function AboutSupportSettingsCard({
  onCopyText,
  onOpenUrl,
}: {
  onCopyText: (text: string, label: string) => Promise<void>;
  onOpenUrl: (url: string, fallbackMessage: string) => Promise<void>;
}) {
  const qqReady = !supportConfig.qqNumber.startsWith("请填写");
  const wechatReady = !supportConfig.wechatId.startsWith("请填写");

  return (
    <SettingsSectionCard title="关于与支持" description="展示版本、客服、问题反馈和谷粒系产品入口。">
      <div className="grid grid-cols-1 md:grid-cols-3">
        <div className="flex min-h-[104px] flex-col justify-between border-b border-r border-slate-100 p-4 md:border-b-0">
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-slate-100 p-2 text-slate-600">
              <Info className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900">{supportConfig.productName}</p>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                {supportConfig.version} · {supportConfig.slogan}
              </p>
            </div>
          </div>
          <p className="mt-2 text-xs text-slate-400">{supportConfig.company}</p>
        </div>
        <div className="flex min-h-[104px] flex-col justify-between border-b border-r border-slate-100 p-4 md:border-b-0">
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-slate-100 p-2 text-slate-600">
              <MessageCircle className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900">客服 QQ</p>
              <p className="mt-1 truncate text-xs text-slate-500">{qqReady ? supportConfig.qqNumber : "待补充客服 QQ"}</p>
            </div>
          </div>
          <div className="mt-3 flex gap-2">
            <Button variant="outline" size="sm" className="h-8 px-2 text-xs" disabled={!qqReady} onClick={() => void onOpenUrl(supportConfig.qqUrl, "已尝试调起 QQ 客服。")}>
              <MessageCircle className="mr-1 h-3.5 w-3.5" />
              打开 QQ
            </Button>
            <Button variant="ghost" size="sm" className="h-8 px-2 text-xs" disabled={!qqReady} onClick={() => void onCopyText(supportConfig.qqNumber, "客服 QQ")}>
              <Copy className="mr-1 h-3.5 w-3.5" />
              复制
            </Button>
          </div>
        </div>
        <div className="flex min-h-[104px] flex-col justify-between border-b border-slate-100 p-4 md:border-b-0">
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-slate-100 p-2 text-slate-600">
              <Headphones className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900">微信客服</p>
              <p className="mt-1 truncate text-xs text-slate-500">{wechatReady ? supportConfig.wechatId : "待补充微信或企微客服"}</p>
            </div>
          </div>
          <div className="mt-3 flex gap-2">
            <Button variant="outline" size="sm" className="h-8 px-2 text-xs" disabled={!wechatReady} onClick={() => void onCopyText(supportConfig.wechatId, "微信号")}>
              <Copy className="mr-1 h-3.5 w-3.5" />
              复制微信
            </Button>
            <span className="inline-flex h-8 items-center rounded-md bg-slate-50 px-2 text-xs text-slate-500">可放二维码</span>
          </div>
        </div>
      </div>
      <div className="flex flex-wrap gap-2 border-t border-slate-100 px-4 py-3">
        <Button variant="outline" size="sm" className="h-8 px-2 text-xs" onClick={() => void onOpenUrl(supportConfig.feedbackUrl, "已打开问题反馈入口。")}>
          <ExternalLink className="mr-1 h-3.5 w-3.5" />
          问题反馈
        </Button>
        <Button variant="ghost" size="sm" className="h-8 px-2 text-xs" onClick={() => void onOpenUrl(supportConfig.websiteUrl, "已打开谷粒系官网。")}>
          <ExternalLink className="mr-1 h-3.5 w-3.5" />
          官网
        </Button>
        <Button variant="ghost" size="sm" className="h-8 px-2 text-xs" onClick={() => void onOpenUrl(`mailto:${supportConfig.supportEmail}`, "已打开邮件反馈入口。")}>
          <Mail className="mr-1 h-3.5 w-3.5" />
          邮件
        </Button>
      </div>
      <div className="border-t border-slate-100 px-4 py-3">
        <div className="flex flex-wrap gap-2">
          {supportConfig.ecosystemItems.map((item) => (
            <span key={item} className="inline-flex items-center gap-1 rounded-full bg-slate-50 px-3 py-1 text-xs text-slate-600">
              <Sparkles className="h-3 w-3" />
              {item}
            </span>
          ))}
        </div>
      </div>
    </SettingsSectionCard>
  );
}
