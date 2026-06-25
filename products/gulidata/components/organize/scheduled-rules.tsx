"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { apiUrl } from "@/lib/api";
import {
  Clock,
  Play,
  Pencil,
  Trash2,
  Plus,
  X,
  FolderOpen,
  FolderOutput,
  Copy,
  Search,
  AlertTriangle,
  CheckCircle2,
  Loader2,
} from "lucide-react";

type ActionMode = "keep_in_place" | "move_to_archive" | "copy_to_archive" | "analyze_only";
type Frequency = "daily" | "weekly" | "monthly" | "manual";

interface ProtectionRule {
  softwarePackage: boolean;
  projectFolder: boolean;
  customerPackage: boolean;
  archiveNoExtract: boolean;
}

interface ScheduledRule {
  id: string;
  name: string;
  sourcePath: string;
  targetPath: string;
  actionMode: ActionMode;
  frequency: Frequency;
  recentFileProtectHours: number;
  protectionRules: ProtectionRule;
  needConfirm: boolean;
  firstRunsRequireConfirm: number;
  enabled: boolean;
}

interface RuleFormData {
  name: string;
  sourcePath: string;
  targetPath: string;
  actionMode: ActionMode;
  frequency: Frequency;
  recentFileProtectHours: number;
  protectionRules: ProtectionRule;
  needConfirm: boolean;
  firstRunsRequireConfirm: number;
  enabled: boolean;
}

interface TrialPreviewItem {
  id: string;
  name: string;
  path?: string;
  type?: string;
  objectType?: string;
  targetPath?: string;
  protected?: boolean;
  size?: number;
  extension?: string;
}

interface ScanFolderItem {
  id: string;
  name: string;
  path: string;
  type: string;
  protected?: boolean;
  size?: number;
  extension?: string;
}

interface ApiResponse<T> {
  success?: boolean;
  data?: T;
}

const ACTION_OPTIONS: { value: ActionMode; label: string; icon: typeof FolderOutput }[] = [
  { value: "keep_in_place", label: "当前目录整理", icon: FolderOpen },
  { value: "move_to_archive", label: "移动到归档", icon: FolderOutput },
  { value: "copy_to_archive", label: "复制到归档", icon: Copy },
  { value: "analyze_only", label: "只分析不移动", icon: Search },
];

const FREQUENCY_OPTIONS: { value: Frequency; label: string }[] = [
  { value: "daily", label: "每天" },
  { value: "weekly", label: "每周" },
  { value: "monthly", label: "每月" },
  { value: "manual", label: "手动" },
];

const PROTECT_HOURS_OPTIONS = [
  { value: 0, label: "0 小时" },
  { value: 24, label: "24 小时" },
  { value: 48, label: "48 小时" },
  { value: 168, label: "7 天" },
];

const MOCK_RULES: ScheduledRule[] = [
  {
    id: "rule-001",
    name: "下载目录每日整理",
    sourcePath: "C:\\Users\\Administrator\\Downloads",
    targetPath: "D:\\资料归档\\下载整理",
    actionMode: "move_to_archive",
    frequency: "daily",
    recentFileProtectHours: 24,
    protectionRules: { softwarePackage: true, projectFolder: true, customerPackage: true, archiveNoExtract: true },
    needConfirm: true,
    firstRunsRequireConfirm: 3,
    enabled: true,
  },
  {
    id: "rule-002",
    name: "桌面每周整理",
    sourcePath: "C:\\Users\\Administrator\\Desktop",
    targetPath: "D:\\资料归档\\桌面整理",
    actionMode: "copy_to_archive",
    frequency: "weekly",
    recentFileProtectHours: 48,
    protectionRules: { softwarePackage: true, projectFolder: true, customerPackage: true, archiveNoExtract: false },
    needConfirm: true,
    firstRunsRequireConfirm: 3,
    enabled: false,
  },
  {
    id: "rule-003",
    name: "文档自动归档",
    sourcePath: "C:\\Users\\Administrator\\Documents",
    targetPath: "D:\\资料归档\\文档整理",
    actionMode: "keep_in_place",
    frequency: "monthly",
    recentFileProtectHours: 0,
    protectionRules: { softwarePackage: false, projectFolder: true, customerPackage: true, archiveNoExtract: true },
    needConfirm: false,
    firstRunsRequireConfirm: 3,
    enabled: true,
  },
];

function frequencyLabel(freq: Frequency) {
  return FREQUENCY_OPTIONS.find((f) => f.value === freq)?.label || freq;
}

function actionLabel(mode: ActionMode) {
  return ACTION_OPTIONS.find((a) => a.value === mode)?.label || mode;
}

function RuleFormDialog({
  open,
  rule,
  onClose,
  onSave,
}: {
  open: boolean;
  rule?: ScheduledRule;
  onClose: () => void;
  onSave: (data: RuleFormData) => void;
}) {
  const [form, setForm] = useState<RuleFormData>(
    rule
      ? {
          name: rule.name,
          sourcePath: rule.sourcePath,
          targetPath: rule.targetPath,
          actionMode: rule.actionMode,
          frequency: rule.frequency,
          recentFileProtectHours: rule.recentFileProtectHours,
          protectionRules: { ...rule.protectionRules },
          needConfirm: rule.needConfirm,
          firstRunsRequireConfirm: rule.firstRunsRequireConfirm,
          enabled: rule.enabled,
        }
      : {
          name: "",
          sourcePath: "",
          targetPath: "",
          actionMode: "move_to_archive",
          frequency: "manual",
          recentFileProtectHours: 24,
          protectionRules: { softwarePackage: true, projectFolder: true, customerPackage: true, archiveNoExtract: true },
          needConfirm: true,
          firstRunsRequireConfirm: 3,
          enabled: true,
        }
  );

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-950">{rule ? "编辑规则" : "新建定期整理规则"}</h2>
          <button onClick={onClose} className="rounded-lg p-1 hover:bg-slate-100">
            <X className="h-5 w-5 text-slate-500" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">任务名称</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="例如：下载目录每日整理"
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-indigo-400"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">源文件夹</label>
            <input
              type="text"
              value={form.sourcePath}
              onChange={(e) => setForm({ ...form, sourcePath: e.target.value })}
              placeholder="例如：C:\Users\Administrator\Downloads"
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-indigo-400"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">目标归档目录</label>
            <input
              type="text"
              value={form.targetPath}
              onChange={(e) => setForm({ ...form, targetPath: e.target.value })}
              placeholder="例如：D:\资料归档\下载整理"
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-indigo-400"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">整理方式</label>
            <div className="grid grid-cols-2 gap-2">
              {ACTION_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setForm({ ...form, actionMode: opt.value })}
                  className={cn(
                    "flex items-center gap-2 rounded-xl border px-3 py-2 text-sm transition",
                    form.actionMode === opt.value
                      ? "border-indigo-300 bg-indigo-50 text-indigo-700"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                  )}
                >
                  <opt.icon className="h-4 w-4" />
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">执行频率</label>
            <div className="flex gap-2">
              {FREQUENCY_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setForm({ ...form, frequency: opt.value })}
                  className={cn(
                    "flex-1 rounded-xl border px-3 py-2 text-sm transition",
                    form.frequency === opt.value
                      ? "border-indigo-300 bg-indigo-50 text-indigo-700"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">最近文件保护</label>
            <select
              value={form.recentFileProtectHours}
              onChange={(e) => setForm({ ...form, recentFileProtectHours: Number(e.target.value) })}
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-indigo-400"
            >
              {PROTECT_HOURS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">前几次需要确认</label>
            <select
              value={form.firstRunsRequireConfirm}
              onChange={(e) => setForm({ ...form, firstRunsRequireConfirm: Number(e.target.value) })}
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-indigo-400"
            >
              {[1, 2, 3, 4].map((count) => (
                <option key={count} value={count}>{count} 次</option>
              ))}
            </select>
            <p className="mt-1 text-xs text-slate-500">默认建议前 3 次需要人工确认，稳定后再考虑自动执行。</p>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">保护规则</label>
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
              {[
                { key: "softwarePackage", label: "软件包整体保护" },
                { key: "projectFolder", label: "项目文件夹整体保护" },
                { key: "customerPackage", label: "客户资料包整体保护" },
                { key: "archiveNoExtract", label: "压缩包不解压" },
              ].map((item) => (
                <label key={item.key} className="flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.protectionRules[item.key as keyof ProtectionRule]}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        protectionRules: { ...form.protectionRules, [item.key]: e.target.checked },
                      })
                    }
                    className="h-4 w-4 rounded border-slate-300 text-indigo-500"
                  />
                  {item.label}
                </label>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3">
            <div>
              <p className="text-sm font-medium text-slate-700">执行前确认</p>
              <p className="mt-0.5 text-xs text-slate-500">启用后每次执行前需要你确认</p>
            </div>
            <Switch
              checked={form.needConfirm}
              onCheckedChange={(checked) => setForm({ ...form, needConfirm: checked })}
            />
          </div>

          {!form.needConfirm && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
              <p className="text-xs text-amber-700">注意：关闭确认后，整理将自动执行，可能导致文件被移动或复制，风险较大。</p>
            </div>
          )}

          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3">
            <div>
              <p className="text-sm font-medium text-slate-700">启用状态</p>
              <p className="mt-0.5 text-xs text-slate-500">关闭后规则将不会自动执行</p>
            </div>
            <Switch
              checked={form.enabled}
              onCheckedChange={(checked) => setForm({ ...form, enabled: checked })}
            />
          </div>
        </div>

        <div className="mt-6 flex gap-3">
          <Button variant="outline" onClick={onClose} className="flex-1 rounded-xl border-slate-200">
            取消
          </Button>
          <Button
            onClick={() => onSave(form)}
            disabled={!form.name || !form.sourcePath || !form.targetPath}
            className="flex-1 rounded-xl bg-indigo-500 text-white hover:bg-indigo-600"
          >
            保存规则
          </Button>
        </div>
      </div>
    </div>
  );
}

function TrialRunPreview({
  open,
  items,
  loading,
  onClose,
}: {
  open: boolean;
  items: TrialPreviewItem[];
  loading: boolean;
  onClose: () => void;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-emerald-500" />
            <h2 className="text-lg font-semibold text-slate-950">试运行预览结果</h2>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 hover:bg-slate-100">
            <X className="h-5 w-5 text-slate-500" />
          </button>
        </div>

        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
          <p className="text-sm text-emerald-700">
            <strong>试运行说明：</strong>此预览仅调用 scan-folder 和 organize-preview，不会执行真实文件移动。
            实际执行时请注意备份重要数据。
          </p>
        </div>

        {loading ? (
          <div className="flex flex-col items-center gap-3 py-12">
            <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
            <p className="text-sm text-slate-500">正在扫描和生成预览...</p>
          </div>
        ) : items.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500">未检测到对象</div>
        ) : (
          <div className="mt-4 max-h-80 overflow-y-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="pb-2 text-left font-medium text-slate-500">名称</th>
                  <th className="pb-2 text-left font-medium text-slate-500">类型</th>
                  <th className="pb-2 text-left font-medium text-slate-500">目标路径</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2 text-slate-700">{item.name}</td>
                    <td className="py-2">
                      <Badge className="rounded-full bg-slate-100 text-slate-600">{item.objectType || item.type}</Badge>
                    </td>
                    <td className="py-2 text-slate-500">{item.targetPath}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-6 flex justify-end">
          <Button onClick={onClose} className="rounded-xl bg-slate-900 text-white hover:bg-slate-800">
            关闭
          </Button>
        </div>
      </div>
    </div>
  );
}

export function ScheduledRules() {
  const [rules, setRules] = useState<ScheduledRule[]>(MOCK_RULES);
  const [formOpen, setFormOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<ScheduledRule | undefined>();
  const [trialOpen, setTrialOpen] = useState(false);
  const [trialItems, setTrialItems] = useState<TrialPreviewItem[]>([]);
  const [trialLoading, setTrialLoading] = useState(false);

  const handleAdd = () => {
    setEditingRule(undefined);
    setFormOpen(true);
  };

  const handleEdit = (rule: ScheduledRule) => {
    setEditingRule(rule);
    setFormOpen(true);
  };

  const handleSave = (data: RuleFormData) => {
    if (editingRule) {
      setRules((prev) => prev.map((r) => (r.id === editingRule.id ? { ...editingRule, ...data } : r)));
    } else {
      setRules((prev) => [
        ...prev,
        { id: `rule-${Date.now()}`, ...data },
      ]);
    }
    setFormOpen(false);
  };

  const handleDelete = (id: string) => {
    if (confirm("确定要删除这条规则吗？删除后无法恢复。")) {
      setRules((prev) => prev.filter((r) => r.id !== id));
    }
  };

  const handleToggle = (id: string) => {
    setRules((prev) => prev.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)));
  };

  const handleTrialRun = async (rule: ScheduledRule) => {
    setTrialLoading(true);
    setTrialOpen(true);
    setTrialItems([]);
    try {
      const scanRes = await fetch(apiUrl("/api/v1/files/scan-folder"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ folder_path: rule.sourcePath, recursive: true, max_depth: 1 }),
      });
      const scanData = await scanRes.json() as ApiResponse<{ items?: ScanFolderItem[] }>;
      if (scanData.success && scanData.data?.items) {
        const items: ScanFolderItem[] = scanData.data.items.map((item) => ({
          id: item.id,
          name: item.name,
          path: item.path,
          type: item.type,
          protected: item.protected,
          size: item.size,
          extension: item.extension,
        }));

        const previewRes = await fetch(apiUrl("/api/v1/files/organize-preview"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            task_id: `trial-${Date.now()}`,
            source_path: rule.sourcePath,
            target_base_path: rule.targetPath,
            action_mode: rule.actionMode,
            items,
          }),
        });
        const previewData = await previewRes.json() as ApiResponse<{ items?: TrialPreviewItem[] }>;
        if (previewData.success && previewData.data?.items) {
          setTrialItems(previewData.data.items);
        } else {
          setTrialItems(items.map((item) => ({ ...item, targetPath: `${rule.targetPath}/${item.name}`, objectType: item.type })));
        }
      } else {
        setTrialItems([]);
      }
    } catch {
      setTrialItems([]);
    } finally {
      setTrialLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-950">定期整理规则</h2>
          <p className="mt-1 text-sm text-slate-500">管理固定目录整理规则，试运行只做扫描与预览，不会真实移动文件。</p>
        </div>
        <Button onClick={handleAdd} className="rounded-xl bg-indigo-500 text-white hover:bg-indigo-600">
          <Plus className="mr-1.5 h-4 w-4" />
          新建规则
        </Button>
      </div>

      {rules.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 py-12 text-center">
          <Clock className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-3 text-sm text-slate-500">还没有定期整理规则</p>
          <Button onClick={handleAdd} variant="outline" className="mt-4 rounded-xl border-slate-200">
            创建第一条规则
          </Button>
        </div>
      ) : (
        <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
          {rules.map((rule) => (
            <div key={rule.id} className="flex items-center justify-between gap-4 p-4">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-semibold text-slate-900">{rule.name}</p>
                  <Badge className={cn("rounded-full", rule.enabled ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500")}>
                    {rule.enabled ? "启用" : "停用"}
                  </Badge>
                </div>
                <p className="mt-1 truncate text-xs text-slate-500">
                  {rule.sourcePath} → {rule.targetPath}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Badge variant="outline" className="rounded-full border-slate-200 text-xs text-slate-600">
                    {actionLabel(rule.actionMode)}
                  </Badge>
                  <Badge variant="outline" className="rounded-full border-slate-200 text-xs text-slate-600">
                    {frequencyLabel(rule.frequency)}
                  </Badge>
                  <Badge variant="outline" className="rounded-full border-slate-200 text-xs text-slate-600">
                    保护 {rule.recentFileProtectHours}h
                  </Badge>
                  <Badge variant="outline" className="rounded-full border-slate-200 text-xs text-slate-600">
                    前 {rule.firstRunsRequireConfirm} 次确认
                  </Badge>
                </div>
              </div>
              <div className="flex shrink-0 gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleTrialRun(rule)}
                  className="h-8 rounded-lg px-2 text-xs text-emerald-600 hover:bg-emerald-50"
                >
                  <Play className="mr-1 h-3.5 w-3.5" />
                  试运行
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleToggle(rule.id)}
                  className="h-8 rounded-lg px-2 text-xs text-slate-600 hover:bg-slate-50"
                >
                  {rule.enabled ? "停用" : "启用"}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleEdit(rule)}
                  className="h-8 rounded-lg px-2 text-xs text-slate-600 hover:bg-slate-50"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleDelete(rule.id)}
                  className="h-8 rounded-lg px-2 text-xs text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <RuleFormDialog open={formOpen} rule={editingRule} onClose={() => setFormOpen(false)} onSave={handleSave} />
      <TrialRunPreview open={trialOpen} items={trialItems} loading={trialLoading} onClose={() => setTrialOpen(false)} />
    </div>
  );
}
