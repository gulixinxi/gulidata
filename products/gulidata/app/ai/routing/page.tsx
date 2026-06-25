"use client";

import { useEffect, useState, type ReactNode } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  Cloud,
  DollarSign,
  Edit2,
  Lock,
  MoreHorizontal,
  Plus,
  Save,
  ShieldCheck,
  Sparkles,
  Tags,
  Workflow,
} from "lucide-react";
import { PageShell } from "@/components/system/page-shell";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useSettings, useUpdateSettings } from "@/lib/api/settings";

interface RouteRule {
  id: string;
  task: string;
  primary: string;
  fallback: string;
  conditions: string[];
  enabled: boolean;
}

interface RoutePreferences {
  localFirst: boolean;
  cloudFallback: boolean;
  costFirst: boolean;
  sensitiveLocal: boolean;
  qualityFirst: boolean;
  humanReview: boolean;
}

const STORAGE_KEY = "gulidata-route-preferences";
const RULES_KEY = "gulidata-route-rules";

const DEFAULT_RULES: RouteRule[] = [
  { id: "summary", task: "文档摘要", primary: "qwen2.5:1.5b", fallback: "gpt-4o", conditions: ["普通文档", "客户资料"], enabled: true },
  { id: "tags", task: "标签生成", primary: "qwen2.5:0.5b", fallback: "qwen2.5:1.5b", conditions: ["批量文件", "轻量任务"], enabled: true },
  { id: "classify", task: "内容分类", primary: "qwen2.5:1.5b", fallback: "gpt-4o-mini", conditions: ["资料库整理"], enabled: true },
  { id: "ocr", task: "图片理解 / OCR", primary: "gpt-4o", fallback: "人工确认", conditions: ["图片", "扫描件", "票据"], enabled: true },
  { id: "analysis", task: "复杂分析", primary: "gpt-4o", fallback: "qwen2.5:7b", conditions: ["长文", "合同", "报告"], enabled: true },
  { id: "embedding", task: "向量检索", primary: "本地 embedding", fallback: "云端 embedding", conditions: ["知识库搜索"], enabled: true },
];

const DEFAULT_PREFERENCES: RoutePreferences = {
  localFirst: true,
  cloudFallback: true,
  costFirst: false,
  sensitiveLocal: true,
  qualityFirst: false,
  humanReview: true,
};

function isCloudModel(model: string) {
  return /gpt|claude|云端|deepseek|qwen-plus/i.test(model);
}

function ModelBadge({ model }: { model: string }) {
  const cloud = isCloudModel(model);
  const manual = model === "人工确认";
  return (
    <span className={`inline-flex max-w-full items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium ${manual ? "bg-amber-50 text-amber-700" : cloud ? "bg-violet-50 text-violet-700" : "bg-emerald-50 text-emerald-700"}`}>
      {manual ? <ShieldCheck className="h-3 w-3" /> : cloud ? <Cloud className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
      <span className="truncate">{model}</span>
    </span>
  );
}

function SettingRow({ icon, title, description, control }: { icon: ReactNode; title: string; description: string; control: ReactNode }) {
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

export default function RoutingPage() {
  const { data: settings } = useSettings();
  const updateSettings = useUpdateSettings();
  const [rules, setRules] = useState(DEFAULT_RULES);
  const [preferences, setPreferences] = useState(DEFAULT_PREFERENCES);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, RouteRule>>({});
  const [message, setMessage] = useState("路由规则保存在当前设备，云端兜底状态同步到工作空间。");

  useEffect(() => {
    try {
      const savedRules = window.localStorage.getItem(RULES_KEY);
      const savedPreferences = window.localStorage.getItem(STORAGE_KEY);
      if (savedRules) setRules(JSON.parse(savedRules) as RouteRule[]);
      if (savedPreferences) setPreferences({ ...DEFAULT_PREFERENCES, ...JSON.parse(savedPreferences) as Partial<RoutePreferences> });
    } catch {
      window.localStorage.removeItem(RULES_KEY);
      window.localStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  function persistRules(next: RouteRule[], success: string) {
    setRules(next);
    window.localStorage.setItem(RULES_KEY, JSON.stringify(next));
    setMessage(success);
  }

  function updatePreference<K extends keyof RoutePreferences>(key: K, value: RoutePreferences[K]) {
    const next = { ...preferences, [key]: value };
    setPreferences(next);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setMessage("路由策略已保存到当前设备。");
  }

  async function updateCloudFallback(checked: boolean) {
    updatePreference("cloudFallback", checked);
    if (!settings) return;
    try {
      await updateSettings.mutateAsync({
        system_config: {
          ...settings.system_config,
          ai_routing: {
            ...settings.system_config.ai_routing,
            rotation_enabled: checked,
          },
        },
      });
      setMessage(`云端兜底已${checked ? "开启" : "关闭"}。`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "云端兜底设置保存失败。");
    }
  }

  function toggleRule(rule: RouteRule) {
    persistRules(rules.map((item) => item.id === rule.id ? { ...item, enabled: !item.enabled } : item), `${rule.task}已${rule.enabled ? "停用" : "启用"}。`);
  }

  function saveRule(rule: RouteRule) {
    const draft = drafts[rule.id] || rule;
    persistRules(rules.map((item) => item.id === rule.id ? draft : item), `${draft.task}路由规则已保存。`);
    setEditingId(null);
  }

  function addRule() {
    const id = `custom-${Date.now()}`;
    const rule: RouteRule = { id, task: "新任务规则", primary: "qwen2.5:1.5b", fallback: "gpt-4o", conditions: ["待配置"], enabled: true };
    persistRules([...rules, rule], "已新增路由规则，请完成配置。");
    setDrafts((current) => ({ ...current, [id]: rule }));
    setEditingId(id);
  }

  const enabledCount = rules.filter((rule) => rule.enabled).length;

  return (
    <PageShell>
      <div className="flex flex-col gap-3">
        <section className="flex min-h-[78px] flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3">
          <div>
            <h1 className="text-xl font-semibold text-slate-950">能力路由</h1>
            <p className="mt-1 text-sm text-slate-500">设置不同任务默认调用哪个 AI 模型。</p>
          </div>
          <Button size="sm" onClick={addRule} className="bg-slate-900 text-white hover:bg-slate-800"><Plus className="mr-1.5 h-4 w-4" />新增规则</Button>
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "已启用规则", value: `${enabledCount} 条`, detail: "覆盖常用 AI 任务", icon: Workflow, active: enabledCount > 0 },
              { label: "本地优先", value: preferences.localFirst ? "已开启" : "关闭", detail: "敏感资料优先本地处理", icon: Lock, active: preferences.localFirst },
              { label: "云端兜底", value: preferences.cloudFallback ? "已开启" : "关闭", detail: "本地失败后自动切换", icon: Cloud, active: preferences.cloudFallback },
              { label: "成本优先", value: preferences.costFirst ? "已开启" : "关闭", detail: "优先选择低成本模型", icon: DollarSign, active: preferences.costFirst },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="flex h-[72px] min-w-0 flex-col justify-center border-b border-r border-slate-100 px-4">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-500"><Icon className={`h-3.5 w-3.5 ${item.active ? "text-emerald-600" : "text-slate-400"}`} />{item.label}</div>
                  <p className="mt-1 text-[13px] font-semibold text-slate-900">{item.value}</p>
                  <p className="mt-0.5 truncate text-xs text-slate-400">{item.detail}</p>
                </div>
              );
            })}
          </div>
          <div className="border-t border-slate-100 bg-slate-50/60 px-3 py-1.5 text-xs text-slate-500">{message}</div>
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">默认路由规则</h2>
              <p className="mt-0.5 text-xs text-slate-500">为常用任务配置默认模型、兜底模型和触发条件。</p>
            </div>
            <span className="text-xs text-slate-400">{rules.length} 条规则</span>
          </div>
          <div className="overflow-x-auto">
            <div className="min-w-[1040px]">
              <div className="grid grid-cols-[160px_180px_180px_minmax(240px,1fr)_80px_130px] gap-3 border-b border-slate-200 bg-slate-50/70 px-4 py-2 text-xs font-medium text-slate-500">
                <span>任务类型</span><span>默认模型</span><span>兜底模型</span><span>触发条件</span><span>状态</span><span className="text-right">操作</span>
              </div>
              <div className="divide-y divide-slate-100">
                {rules.map((rule) => {
                  const draft = drafts[rule.id] || rule;
                  return (
                    <div key={rule.id}>
                      <div className="grid min-h-[64px] grid-cols-[160px_180px_180px_minmax(240px,1fr)_80px_130px] items-center gap-3 px-4 py-2">
                        <p className="text-sm font-semibold text-slate-900">{rule.task}</p>
                        <ModelBadge model={rule.primary} />
                        <ModelBadge model={rule.fallback} />
                        <div className="flex flex-wrap gap-1">{rule.conditions.map((condition) => <span key={condition} className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">{condition}</span>)}</div>
                        <span className={`w-fit rounded px-1.5 py-0.5 text-xs font-medium ${rule.enabled ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{rule.enabled ? "已启用" : "未启用"}</span>
                        <div className="flex justify-end gap-1.5">
                          <Button variant="outline" size="sm" onClick={() => setEditingId(editingId === rule.id ? null : rule.id)} className="h-7 px-2 text-xs"><Edit2 className="mr-1 h-3 w-3" />编辑</Button>
                          <DropdownMenu.Root>
                            <DropdownMenu.Trigger asChild><Button variant="ghost" size="icon" className="h-7 w-7" title="更多操作"><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenu.Trigger>
                            <DropdownMenu.Portal>
                              <DropdownMenu.Content align="end" sideOffset={4} className="z-50 min-w-32 rounded-lg border border-slate-200 bg-white p-1 shadow-lg">
                                <DropdownMenu.Item onSelect={() => toggleRule(rule)} className="cursor-pointer rounded px-2 py-1.5 text-xs text-slate-700 outline-none hover:bg-slate-50">{rule.enabled ? "停用规则" : "启用规则"}</DropdownMenu.Item>
                                <DropdownMenu.Item onSelect={() => persistRules(rules.filter((item) => item.id !== rule.id), `${rule.task}规则已删除。`)} className="cursor-pointer rounded px-2 py-1.5 text-xs text-red-600 outline-none hover:bg-red-50">删除规则</DropdownMenu.Item>
                              </DropdownMenu.Content>
                            </DropdownMenu.Portal>
                          </DropdownMenu.Root>
                        </div>
                      </div>
                      {editingId === rule.id && (
                        <div className="grid grid-cols-[1fr_1fr_1fr_1.3fr_auto] items-end gap-3 border-t border-slate-100 bg-slate-50/70 px-4 py-3">
                          <label className="text-xs text-slate-500">任务类型<input value={draft.task} onChange={(event) => setDrafts((current) => ({ ...current, [rule.id]: { ...draft, task: event.target.value } }))} className="mt-1 h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-xs outline-none" /></label>
                          <label className="text-xs text-slate-500">默认模型<input value={draft.primary} onChange={(event) => setDrafts((current) => ({ ...current, [rule.id]: { ...draft, primary: event.target.value } }))} className="mt-1 h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-xs outline-none" /></label>
                          <label className="text-xs text-slate-500">兜底模型<input value={draft.fallback} onChange={(event) => setDrafts((current) => ({ ...current, [rule.id]: { ...draft, fallback: event.target.value } }))} className="mt-1 h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-xs outline-none" /></label>
                          <label className="text-xs text-slate-500">触发条件<input value={draft.conditions.join("、")} onChange={(event) => setDrafts((current) => ({ ...current, [rule.id]: { ...draft, conditions: event.target.value.split(/[、,]/).filter(Boolean) } }))} className="mt-1 h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-xs outline-none" /></label>
                          <Button size="sm" onClick={() => saveRule(rule)} className="h-8 bg-slate-900 text-white hover:bg-slate-800"><Save className="mr-1 h-3.5 w-3.5" />保存</Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <div className="grid gap-3 lg:grid-cols-2">
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-4 py-2.5"><h2 className="text-sm font-semibold text-slate-900">模型选择策略</h2></div>
            <div className="divide-y divide-slate-100">
              <SettingRow icon={<Lock className="h-4 w-4" />} title="优先本地模型" description="敏感资料默认使用本地模型。" control={<Switch checked={preferences.localFirst} onCheckedChange={(checked) => updatePreference("localFirst", checked)} />} />
              <SettingRow icon={<Cloud className="h-4 w-4" />} title="云端兜底" description="本地模型失败或质量不足时切换云端。" control={<Switch checked={preferences.cloudFallback} onCheckedChange={(checked) => void updateCloudFallback(checked)} />} />
              <SettingRow icon={<DollarSign className="h-4 w-4" />} title="成本优先" description="优先选择低成本模型。" control={<Switch checked={preferences.costFirst} onCheckedChange={(checked) => updatePreference("costFirst", checked)} />} />
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-4 py-2.5"><h2 className="text-sm font-semibold text-slate-900">安全与质量策略</h2></div>
            <div className="divide-y divide-slate-100">
              <SettingRow icon={<ShieldCheck className="h-4 w-4" />} title="敏感资料强制本地" description="客户资料、合同、报价单不自动上传云端。" control={<Switch checked={preferences.sensitiveLocal} onCheckedChange={(checked) => updatePreference("sensitiveLocal", checked)} />} />
              <SettingRow icon={<Sparkles className="h-4 w-4" />} title="高质量输出优先" description="复杂任务优先使用高质量模型。" control={<Switch checked={preferences.qualityFirst} onCheckedChange={(checked) => updatePreference("qualityFirst", checked)} />} />
              <SettingRow icon={<Tags className="h-4 w-4" />} title="人工确认" description="高风险任务完成后需要人工确认。" control={<Switch checked={preferences.humanReview} onCheckedChange={(checked) => updatePreference("humanReview", checked)} />} />
            </div>
          </section>
        </div>
      </div>
    </PageShell>
  );
}
