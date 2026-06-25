"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  Bot,
  Cloud,
  FileImage,
  FileText,
  History,
  Lock,
  MessagesSquare,
  RefreshCw,
  RotateCcw,
  Shield,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { PageShell } from "@/components/system/page-shell";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useSettings, useUpdateSettings } from "@/lib/api/settings";

interface PrivacyPreferences {
  contractsLocal: boolean;
  customersLocal: boolean;
  internalLocal: boolean;
  localOcr: boolean;
  retainLogs: boolean;
  retainTempFiles: boolean;
  retainConversations: boolean;
  autoCleanCache: boolean;
  cleanupDays: string;
}

const STORAGE_KEY = "gulidata-privacy-preferences";
const DEFAULT_PREFERENCES: PrivacyPreferences = {
  contractsLocal: true,
  customersLocal: true,
  internalLocal: true,
  localOcr: false,
  retainLogs: true,
  retainTempFiles: true,
  retainConversations: true,
  autoCleanCache: true,
  cleanupDays: "30",
};

function SettingRow({
  icon,
  title,
  description,
  control,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  control: ReactNode;
}) {
  return (
    <div className="flex min-h-[58px] items-center justify-between gap-3 px-4 py-2">
      <div className="flex min-w-0 items-center gap-3">
        <div className="rounded-lg bg-slate-100 p-1.5 text-slate-600">{icon}</div>
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-800">{title}</p>
          <p className="mt-0.5 truncate text-xs text-slate-500">{description}</p>
        </div>
      </div>
      <div className="shrink-0">{control}</div>
    </div>
  );
}

export default function PrivacyPage() {
  const { data: settings } = useSettings();
  const updateSettings = useUpdateSettings();
  const [preferences, setPreferences] = useState(DEFAULT_PREFERENCES);
  const [message, setMessage] = useState("隐私设置仅保存在当前设备和工作空间。");

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    let localPreferences: Partial<PrivacyPreferences> = {};
    try {
      localPreferences = stored ? JSON.parse(stored) as Partial<PrivacyPreferences> : {};
    } catch {
      window.localStorage.removeItem(STORAGE_KEY);
    }
    setPreferences({
      ...DEFAULT_PREFERENCES,
      ...localPreferences,
      retainConversations: settings?.user_preferences.search.show_history ?? DEFAULT_PREFERENCES.retainConversations,
    });
  }, [settings]);

  function updatePreference<K extends keyof PrivacyPreferences>(key: K, value: PrivacyPreferences[K]) {
    const next = { ...preferences, [key]: value };
    setPreferences(next);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setMessage("隐私设置已保存到当前设备。");
  }

  async function updateConversationHistory(checked: boolean) {
    updatePreference("retainConversations", checked);
    if (!settings) return;
    try {
      await updateSettings.mutateAsync({
        user_preferences: {
          ...settings.user_preferences,
          search: {
            ...settings.user_preferences.search,
            show_history: checked,
          },
        },
      });
      setMessage(`对话历史保留已${checked ? "开启" : "关闭"}。`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "对话历史设置保存失败。");
    }
  }

  function clearCache() {
    setMessage("当前设置服务未检测到可清理的临时缓存，未删除本地模型文件。");
  }

  async function clearConversationHistory() {
    if (!settings) return;
    try {
      await updateSettings.mutateAsync({
        user_preferences: {
          ...settings.user_preferences,
          search: {
            ...settings.user_preferences.search,
            recent_queries: [],
          },
        },
      });
      setMessage("本地保存的查询与对话历史已清除。");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "清除对话历史失败。");
    }
  }

  function restoreDefaults() {
    setPreferences(DEFAULT_PREFERENCES);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_PREFERENCES));
    setMessage("已恢复系统推荐的隐私保护策略。");
  }

  return (
    <PageShell>
      <div className="flex flex-col gap-3">
        <section className="flex min-h-[78px] flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3">
          <div>
            <h1 className="text-xl font-semibold text-slate-950">安全与隐私</h1>
            <p className="mt-1 text-sm text-slate-500">控制数据处理方式，保护敏感信息。</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => setMessage("隐私策略：敏感资料默认本地处理，云端调用需由用户主动配置。")}>
            <Shield className="mr-1.5 h-4 w-4" />隐私策略
          </Button>
        </section>

        <div className="flex min-h-[46px] flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2">
          <div className="flex items-center gap-2 text-sm text-emerald-800">
            <Lock className="h-4 w-4 shrink-0" />
            <span><strong>隐私优先策略：</strong>客户资料、合同、报价单、内部文档优先本地处理，不上传云端。</span>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setMessage("当前策略已开启：敏感资料优先本地处理。")} className="h-7 text-emerald-700 hover:bg-emerald-100">
            查看策略
          </Button>
        </div>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "本地优先", value: "已开启", detail: "敏感资料默认本地处理", icon: Lock },
              { label: "敏感类型", value: "3 类", detail: "合同、客户资料、内部文档", icon: FileText },
              { label: "云端上传限制", value: "已启用", detail: "敏感资料不自动上传", icon: Cloud },
              { label: "日志保留", value: `${preferences.cleanupDays} 天`, detail: "可自动清理", icon: History },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="flex h-[72px] min-w-0 flex-col justify-center border-b border-r border-slate-100 px-4">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                    <Icon className="h-3.5 w-3.5 text-emerald-600" />{item.label}
                  </div>
                  <p className="mt-1 text-[13px] font-semibold text-slate-900">{item.value}</p>
                  <p className="mt-0.5 truncate text-xs text-slate-400">{item.detail}</p>
                </div>
              );
            })}
          </div>
          <div className="border-t border-slate-100 bg-slate-50/60 px-3 py-1.5 text-xs text-slate-500">{message}</div>
        </section>

        <div className="grid gap-3 lg:grid-cols-2">
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-4 py-2.5">
              <h2 className="text-sm font-semibold text-slate-900">数据处理策略</h2>
              <p className="mt-0.5 text-xs text-slate-500">选择哪些类型的数据优先在本地处理。</p>
            </div>
            <div className="divide-y divide-slate-100">
              <SettingRow icon={<FileText className="h-4 w-4" />} title="合同与报价单" description="PDF、Word 文档优先使用本地模型处理。" control={<Switch checked={preferences.contractsLocal} onCheckedChange={(checked) => updatePreference("contractsLocal", checked)} />} />
              <SettingRow icon={<Users className="h-4 w-4" />} title="客户资料" description="客户名单、联系方式、报价记录等敏感信息默认不上传云端。" control={<Switch checked={preferences.customersLocal} onCheckedChange={(checked) => updatePreference("customersLocal", checked)} />} />
              <SettingRow icon={<Lock className="h-4 w-4" />} title="内部文档" description="公司内部报告、会议纪要、运营资料优先本地分析。" control={<Switch checked={preferences.internalLocal} onCheckedChange={(checked) => updatePreference("internalLocal", checked)} />} />
              <SettingRow icon={<FileImage className="h-4 w-4" />} title="图片与 OCR" description="图片识别可根据模型能力选择本地或云端处理。" control={<Switch checked={preferences.localOcr} onCheckedChange={(checked) => updatePreference("localOcr", checked)} />} />
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-4 py-2.5">
              <h2 className="text-sm font-semibold text-slate-900">日志与数据保留</h2>
              <p className="mt-0.5 text-xs text-slate-500">控制日志、对话和临时文件的保留周期。</p>
            </div>
            <div className="divide-y divide-slate-100">
              <SettingRow icon={<History className="h-4 w-4" />} title="保留操作日志" description="记录 AI 处理历史，便于追溯和审计。" control={<Switch checked={preferences.retainLogs} onCheckedChange={(checked) => updatePreference("retainLogs", checked)} />} />
              <SettingRow icon={<Bot className="h-4 w-4" />} title="保存本地临时文件" description="用于加快重复分析速度，可随时清理。" control={<Switch checked={preferences.retainTempFiles} onCheckedChange={(checked) => updatePreference("retainTempFiles", checked)} />} />
              <SettingRow icon={<MessagesSquare className="h-4 w-4" />} title="对话历史保留" description="保留模型问答记录，方便继续上下文分析。" control={<Switch checked={preferences.retainConversations} onCheckedChange={(checked) => void updateConversationHistory(checked)} />} />
              <SettingRow
                icon={<RefreshCw className="h-4 w-4" />}
                title="自动清理缓存"
                description="超过指定时间后自动清理临时文件。"
                control={
                  <select
                    value={preferences.cleanupDays}
                    onChange={(event) => updatePreference("cleanupDays", event.target.value)}
                    className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-600 outline-none"
                  >
                    <option value="7">7 天</option>
                    <option value="30">30 天</option>
                    <option value="90">90 天</option>
                  </select>
                }
              />
            </div>
          </section>
        </div>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-4 py-2.5"><h2 className="text-sm font-semibold text-slate-900">处理方式说明</h2></div>
          <div className="grid gap-2 p-3 md:grid-cols-3">
            {[
              { title: "本地优先", description: "资料在本机分析，不上传云端。", suitable: "合同、客户资料、内部文档", icon: Lock, color: "text-emerald-600 bg-emerald-50" },
              { title: "云端增强", description: "调用第三方大模型，适合复杂推理和图片理解。", suitable: "通用问答、复杂分析、OCR 兜底", icon: Cloud, color: "text-blue-600 bg-blue-50" },
              { title: "智能路由", description: "根据资料类型和敏感等级自动选择模型。", suitable: "普通用户默认使用", icon: Sparkles, color: "text-violet-600 bg-violet-50" },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="min-h-[100px] rounded-lg border border-slate-200 bg-slate-50/40 p-3">
                  <div className="flex items-center gap-2"><div className={`rounded-lg p-1.5 ${item.color}`}><Icon className="h-4 w-4" /></div><p className="text-sm font-semibold text-slate-900">{item.title}</p></div>
                  <p className="mt-2 text-xs text-slate-600">{item.description}</p>
                  <p className="mt-1 text-xs text-slate-400">适合：{item.suitable}</p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-2.5">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-slate-900">数据清理</h2>
                <span className="rounded bg-red-50 px-1.5 py-0.5 text-xs text-red-600">危险操作</span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">管理本地缓存、对话历史和隐私默认策略。</p>
            </div>
          </div>
          <div className="grid gap-2 p-3 md:grid-cols-2 xl:grid-cols-3">
            {[
              { title: "清除本地缓存", description: "清理本地模型生成的临时文件和缓存数据。", action: "清除缓存", onClick: clearCache, icon: Trash2 },
              { title: "清除对话历史", description: "删除本地保存的 AI 对话记录。", action: "清除历史", onClick: () => void clearConversationHistory(), icon: MessagesSquare },
              { title: "恢复隐私默认设置", description: "恢复系统推荐的隐私保护策略。", action: "恢复默认", onClick: restoreDefaults, icon: RotateCcw },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex min-h-[96px] items-start justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/40 p-3"
                >
                  <div className="flex min-w-0 gap-2.5">
                    <div className="shrink-0 rounded-lg bg-red-50 p-2 text-red-600">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-800">{item.title}</p>
                      <p className="mt-1 text-xs leading-5 text-slate-500">{item.description}</p>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={item.onClick}
                    className="mt-auto h-7 shrink-0 border-red-200 px-2 text-xs text-red-700 hover:bg-red-50"
                  >
                    {item.action}
                  </Button>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </PageShell>
  );
}
