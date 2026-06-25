"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Archive,
  ArrowRight,
  CheckCircle2,
  FileText,
  FolderTree,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Wand2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FallbackNotice } from "@/components/common/status/FallbackNotice";
import { EmptyState } from "@/components/system/empty-state";
import { PageHero, PageShell } from "@/components/system/page-shell";
import { StatCard } from "@/components/system/stat-card";
import { StatusBadge } from "@/components/common/status/StatusBadge";
import { StatusBadgeGroup } from "@/components/common/status/StatusBadgeGroup";
import { usePendingFiles } from "@/lib/api/files";
import { useCreateRule, useRules, type RuleItem } from "@/lib/api/rules";
import { useSettings } from "@/lib/api/settings";
import { formatShortPath } from "@/lib/display/path";
import { organizeLocalDataChangedEvent, readOrganizeHistory } from "@/lib/organize-history";
import type { OrganizeRecord } from "@/lib/types/files";

const presetRules = [
  {
    key: "contracts",
    title: "合同资料自动归档",
    description: "文件名包含“合同”或“协议”时，建议归档到合同资料目录。",
    conditions: { name_contains: "合同" },
    actions: [{ action: "archive", target_path: "资料库/合同与协议", tags: ["合同", "重要资料"] }],
  },
  {
    key: "plans",
    title: "方案流程自动归档",
    description: "文件名包含“方案”或“流程”时，建议归档到方案与流程目录。",
    conditions: { name_contains: "方案" },
    actions: [{ action: "archive", target_path: "资料库/方案与流程", tags: ["方案", "知识素材"] }],
  },
  {
    key: "spreadsheets",
    title: "数据报表自动归档",
    description: "CSV 或表格类文件优先建议归档到数据与报表目录。",
    conditions: { file_type: ".csv" },
    actions: [{ action: "archive", target_path: "资料库/数据与报表", tags: ["数据", "报表"] }],
  },
];

function ruleConditionText(rule: RuleItem) {
  if (rule.conditions.name_contains) return `名称包含：${rule.conditions.name_contains}`;
  if (rule.conditions.file_type) return `文件类型：${rule.conditions.file_type}`;
  if (rule.conditions.name_pattern) return `名称匹配：${rule.conditions.name_pattern}`;
  return "自定义条件";
}

function ruleActionText(rule: RuleItem) {
  const action = rule.actions[0];
  if (!action) return "暂无处理方式";
  if (action.action === "archive") return "归档/复制到资料库";
  if (action.action === "delete") return "跳过或清理建议";
  return action.action;
}

function ruleStatusText(rule: RuleItem, hitCount: number) {
  if (rule.enabled) {
    return { label: "已启用规则", tone: "bg-emerald-50 text-emerald-700 hover:bg-emerald-50" };
  }
  if (hitCount > 0) {
    return { label: "可推荐规则", tone: "bg-indigo-50 text-indigo-700 hover:bg-indigo-50" };
  }
  return { label: "观察中", tone: "bg-slate-100 text-slate-600 hover:bg-slate-100" };
}

export default function AutoArchivePage() {
  const { data: pendingFiles = [] } = usePendingFiles();
  const { data: preferences } = useSettings();
  const { data: rules = [] } = useRules();
  const createRuleMutation = useCreateRule();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedRuleId, setSelectedRuleId] = useState<string | null>(null);
  const [localRecords, setLocalRecords] = useState<OrganizeRecord[]>([]);

  useEffect(() => {
    const sync = () => setLocalRecords(readOrganizeHistory(80));
    sync();
    window.addEventListener(organizeLocalDataChangedEvent, sync);
    return () => window.removeEventListener(organizeLocalDataChangedEvent, sync);
  }, []);

  const ruleHitStats = useMemo(() => {
    const stats = new Map<string, number>();
    for (const file of pendingFiles) {
      const ruleId = file.suggestion?.rule_id;
      if (!ruleId) continue;
      stats.set(ruleId, (stats.get(ruleId) || 0) + 1);
    }
    return stats;
  }, [pendingFiles]);

  const filteredRules = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return rules.filter((rule) => {
      if (!query) return true;
      return (
        rule.name.toLowerCase().includes(query) ||
        (rule.description || "").toLowerCase().includes(query) ||
        ruleConditionText(rule).toLowerCase().includes(query) ||
        (rule.actions[0]?.target_path || "").toLowerCase().includes(query)
      );
    });
  }, [rules, searchQuery]);

  const selectedRule = rules.find((rule) => rule.id === selectedRuleId) || filteredRules[0] || null;
  const existingRuleNames = new Set(rules.map((rule) => rule.name));
  const enabledCount = rules.filter((rule) => rule.enabled).length;
  const hitCount = Array.from(ruleHitStats.values()).reduce((sum, value) => sum + value, 0);
  const learnedRuleSuggestions = useMemo(() => {
    const grouped = new Map<string, OrganizeRecord[]>();
    for (const record of localRecords) {
      if (record.status !== "success" || record.action === "skip" || record.action === "keep") continue;
      grouped.set(record.category, [...(grouped.get(record.category) || []), record]);
    }
    return Array.from(grouped.entries())
      .filter(([, records]) => records.length >= 2)
      .map(([category, records]) => {
        const sample = records[0];
        const extension = /\.([^.]+)$/.exec(sample.fileName)?.[1] || "";
        return {
          category,
          count: records.length,
          title: `${category}自动建议`,
          condition: extension ? `文件扩展名 .${extension} 或名称命中 ${category}` : `名称命中 ${category}`,
          targetPath: sample.targetPath.replace(/[/\\][^/\\]+$/, ""),
        };
      });
  }, [localRecords]);
  const observingCount = Math.max(rules.length - enabledCount - learnedRuleSuggestions.length, 0);

  const createPresetRule = (preset: (typeof presetRules)[number]) => {
    if (existingRuleNames.has(preset.title)) return;
    createRuleMutation.mutate({
      name: preset.title,
      description: preset.description,
      conditions: preset.conditions,
      actions: preset.actions,
      priority: 20,
      enabled: true,
    });
  };

  return (
    <PageShell>
      <div className="flex min-w-0 flex-col gap-5 pb-6">
        <PageHero
          eyebrow={
            <>
              <Archive className="h-4 w-4" />
              自动整理
            </>
          }
          title="把已确认经验沉淀成安全规则"
          description="自动规则只处理你确认过的模式。先试运行、再启用规则，避免系统静默移动真实文件。"
          actions={
            <>
              <Link href="/organize">
                <Button className="rounded-xl bg-slate-900 text-white hover:bg-slate-800">
                  <Plus className="mr-2 h-4 w-4" />
                  从已确认记录生成规则
                </Button>
              </Link>
              <Link href="/scan">
                <Button variant="outline" className="rounded-xl border-slate-200 bg-white">
                  添加扫描目录
                </Button>
              </Link>
            </>
          }
        />
        <StatusBadgeGroup>
          <StatusBadge variant="safe">自动规则只处理你确认过的模式</StatusBadge>
          <StatusBadge variant="mode">可推荐规则：来自确认记录</StatusBadge>
          <StatusBadge variant="muted">当前命中：{hitCount} 个</StatusBadge>
          <StatusBadge variant="muted">观察中：确认次数还不够</StatusBadge>
          <StatusBadge variant="muted">已启用规则：仍遵守安全模式</StatusBadge>
        </StatusBadgeGroup>
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="规则总数" value={rules.length} hint="保存到规则库的真实规则" />
          <StatCard label="启用规则" value={enabledCount} hint="当前参与建议或处理的规则" />
          <StatCard label="可推荐规则" value={learnedRuleSuggestions.length} hint="来自已确认整理记录的模式" />
          <StatCard label="观察中" value={observingCount} hint={preferences?.auto_archive ? "偏好已启用，仍建议先试运行" : "人工优先，默认不静默移动"} />
        </section>

        <section className="grid min-h-[620px] grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="rounded-panel border border-slate-200/80 bg-white/90 px-5 py-5 shadow-soft">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-950">规则表格</h2>
                <p className="mt-1 text-sm text-slate-500">
                  规则只负责复用已确认经验；所有新规则建议都应先从待整理工作台验证。
                </p>
              </div>
              <div className="relative w-full md:w-[280px]">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="搜索规则名称或条件"
                  className="w-full rounded-2xl border border-slate-200 bg-white px-10 py-2.5 text-sm outline-none focus:border-indigo-400"
                />
              </div>
            </div>

            {filteredRules.length ? (
              <div className="overflow-x-auto">
                <div className="mb-2 text-xs text-slate-500">可左右滑动查看更多字段</div>
                <table className="min-w-[920px] w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                      <th className="px-3 py-3">规则名称</th>
                      <th className="px-3 py-3">触发条件</th>
                      <th className="px-3 py-3">处理方式</th>
                      <th className="px-3 py-3">适用目录</th>
                      <th className="px-3 py-3">命中次数</th>
                      <th className="px-3 py-3">状态</th>
                      <th className="px-3 py-3 text-right">操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRules.map((rule) => {
                      const active = selectedRule?.id === rule.id;
                      return (
                        <tr
                          key={rule.id}
                          onClick={() => setSelectedRuleId(rule.id)}
                          className={`cursor-pointer bg-white transition hover:bg-slate-50 ${active ? "bg-indigo-50/50" : ""}`}
                        >
                          <td className="px-3 py-3 font-medium text-slate-950">{rule.name}</td>
                          <td className="px-3 py-3 text-slate-600">{ruleConditionText(rule)}</td>
                          <td className="px-3 py-3 text-slate-600">{ruleActionText(rule)}</td>
                          <td className="max-w-[180px] px-3 py-3 text-slate-500">
                            <span className="block truncate">
                              {formatShortPath(rule.actions[0]?.target_path || "全部已扫描目录", 34)}
                            </span>
                          </td>
                          <td className="px-3 py-3 text-slate-600">{ruleHitStats.get(rule.id) || 0}</td>
                          <td className="px-3 py-3">
                            <StatusBadge
                              variant={
                                rule.enabled
                                  ? "success"
                                  : (ruleHitStats.get(rule.id) || 0) > 0
                                    ? "mode"
                                    : "muted"
                              }
                            >
                              {ruleStatusText(rule, ruleHitStats.get(rule.id) || 0).label}
                            </StatusBadge>
                          </td>
                          <td className="px-3 py-3 text-right">
                            <Link href={`/organize?ruleId=${rule.id}`}>
                              <Button size="sm" variant="outline" className="rounded-xl border-slate-200 bg-white">
                                试运行
                              </Button>
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                title="暂无自动整理规则"
                description="你可以从待整理工作台确认建议后生成规则，也可以先创建一条基础规则模板。"
                action={
                  <Link href="/organize">
                    <Button className="rounded-xl bg-slate-900 text-white hover:bg-slate-800">
                      从已确认记录生成规则
                    </Button>
                  </Link>
                }
              />
            )}

            <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-950">基础规则模板</h3>
                  <p className="mt-1 text-xs text-slate-500">这些模板只用于你已经确认过的模式，建议先试运行再启用。</p>
                </div>
                {createRuleMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin text-slate-400" /> : null}
              </div>
              <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                {presetRules.map((preset) => (
                  <div key={preset.key} className="rounded-2xl border border-slate-200 bg-white px-4 py-4">
                    <p className="text-sm font-semibold text-slate-950">{preset.title}</p>
                    <p className="mt-1 min-h-[48px] text-xs leading-5 text-slate-500">{preset.description}</p>
                    <Button
                      onClick={() => createPresetRule(preset)}
                      disabled={existingRuleNames.has(preset.title) || createRuleMutation.isPending}
                      variant="outline"
                      className="mt-3 w-full rounded-xl border-slate-200 bg-white"
                    >
                      {existingRuleNames.has(preset.title) ? "已创建" : "创建规则"}
                    </Button>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-5 rounded-2xl border border-emerald-100 bg-emerald-50/80 p-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-emerald-950">可推荐规则来自确认记录</h3>
                  <p className="mt-1 text-xs text-emerald-700">
                    这些建议来自已确认整理记录。启用前仍建议先试运行，不会静默移动真实文件。
                  </p>
                </div>
                <Badge className="rounded-full bg-white text-emerald-700 hover:bg-white">
                  {localRecords.length} 条记录
                </Badge>
              </div>
              <FallbackNotice scene="autoArchive" compact className="mb-3" />
              {learnedRuleSuggestions.length ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {learnedRuleSuggestions.map((suggestion) => (
                    <div key={suggestion.category} className="rounded-2xl border border-emerald-100 bg-white px-4 py-4">
                      <p className="text-sm font-semibold text-slate-950">{suggestion.title}</p>
                      <p className="mt-1 text-xs leading-5 text-slate-500">已确认 {suggestion.count} 次，可沉淀为规则。</p>
                      <p className="mt-2 text-xs text-slate-600">条件：{suggestion.condition}</p>
                      <p className="mt-1 truncate text-xs text-slate-500">目标：{formatShortPath(suggestion.targetPath, 46)}</p>
                      <Link href="/organize?tab=temp">
                        <Button variant="outline" className="mt-3 w-full rounded-xl border-emerald-200 bg-white">
                          去临时整理试运行
                        </Button>
                      </Link>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="还没有足够的确认记录"
                  description="完成几次临时整理并确认同类文件后，这里会出现可沉淀的规则建议。"
                />
              )}
            </div>
          </div>

          <aside className="sticky top-4 grid h-fit gap-5">
            <div className="rounded-panel border border-slate-200/80 bg-white/90 px-5 py-5 shadow-soft">
              <h2 className="text-lg font-semibold text-slate-950">规则详情</h2>
              {!selectedRule ? (
                <EmptyState
                  title="请选择一条规则"
                  description="选择后会显示触发条件、处理方式、适用目录、命中情况和推荐操作。"
                />
              ) : (
                <div className="mt-4 space-y-4">
                  <div className="rounded-2xl bg-slate-50 px-4 py-4">
                    <p className="text-sm font-semibold text-slate-950">{selectedRule.name}</p>
                    <p className="mt-2 text-sm leading-6 text-slate-500">{selectedRule.description || "暂无规则描述。"}</p>
                  </div>
                  <InfoItem icon={FileText} label="触发条件" value={ruleConditionText(selectedRule)} />
                  <InfoItem icon={Wand2} label="处理方式" value={ruleActionText(selectedRule)} />
                  <InfoItem icon={FolderTree} label="适用目录" value={selectedRule.actions[0]?.target_path || "全部已扫描目录"} />
                  <InfoItem icon={Sparkles} label="命中次数" value={`${ruleHitStats.get(selectedRule.id) || 0} 次`} />
                  <div className="space-y-2">
                    <Link href={`/organize?ruleId=${selectedRule.id}`} className="block">
                      <Button className="w-full rounded-xl bg-slate-900 text-white hover:bg-slate-800">
                        去待整理工作台试运行
                      </Button>
                    </Link>
                    <Link href="/organize" className="block">
                      <Button variant="outline" className="w-full rounded-xl border-slate-200 bg-white">
                        从已确认记录生成规则
                        <ArrowRight className="ml-2 h-4 w-4" />
                      </Button>
                    </Link>
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-panel border border-emerald-100 bg-emerald-50/80 px-5 py-5 shadow-soft">
              <h2 className="flex items-center gap-2 text-lg font-semibold text-emerald-950">
                <CheckCircle2 className="h-5 w-5" />
                自动整理边界
              </h2>
              <div className="mt-4 space-y-3 text-sm leading-6 text-emerald-800">
                <p>待整理工作台：所有扫描结果都进入这里等待人工确认。</p>
                <p>自动整理：确认过的规则沉淀下来，之后类似文件可以自动处理或自动建议。</p>
                <p>默认仍坚持人工确认，不静默移动真实文件。移动、复制、重命名前会生成整理记录。</p>
              </div>
            </div>
          </aside>
        </section>
      </div>
    </PageShell>
  );
}

function InfoItem({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof FileText;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
      <p className="flex items-center gap-2 text-xs font-medium text-slate-500">
        <Icon className="h-4 w-4 text-indigo-500" />
        {label}
      </p>
      <p className="mt-2 break-words text-sm font-medium text-slate-900">{value}</p>
    </div>
  );
}
