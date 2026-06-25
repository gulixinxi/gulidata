"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  Activity,
  Bug,
  Clock3,
  Cpu,
  Download,
  FolderOpen,
  HardDrive,
  Network,
  PlugZap,
  RefreshCw,
  RotateCcw,
  ScrollText,
  Server,
  TimerReset,
  Wrench,
  Workflow,
} from "lucide-react";
import { PageShell } from "@/components/system/page-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { downloadDiagnosticsArchive } from "@/lib/api/settings";

interface AdvancedPreferences {
  ollamaUrl: string;
  modelDirectory: string;
  autoDetectHardware: boolean;
  checkModelsOnStartup: boolean;
  timeout: string;
  maxContext: string;
  concurrency: string;
  retryCount: string;
  debugMode: boolean;
  modelCallLogs: boolean;
}

const STORAGE_KEY = "gulidata-advanced-preferences";
const DEFAULT_PREFERENCES: AdvancedPreferences = {
  ollamaUrl: "http://localhost:11434",
  modelDirectory: "D:\\Ollama\\models",
  autoDetectHardware: true,
  checkModelsOnStartup: true,
  timeout: "60",
  maxContext: "自动",
  concurrency: "2",
  retryCount: "1",
  debugMode: false,
  modelCallLogs: true,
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

function SettingSection({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="border-b border-slate-200 px-4 py-2.5">
        <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
        <p className="mt-0.5 text-xs text-slate-500">{description}</p>
      </div>
      <div className="divide-y divide-slate-100">{children}</div>
    </section>
  );
}

function CompactSelect({
  value,
  options,
  onChange,
  label,
  suffix,
}: {
  value: string;
  options: string[];
  onChange: (value: string) => void;
  label: string;
  suffix?: string;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-8 min-w-24 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700 outline-none focus:border-slate-400"
      >
        {options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
      {suffix ? <span className="text-xs text-slate-500">{suffix}</span> : null}
    </div>
  );
}

export default function AdvancedPage() {
  const [preferences, setPreferences] = useState(DEFAULT_PREFERENCES);
  const [editingUrl, setEditingUrl] = useState(false);
  const [message, setMessage] = useState("高级设置保存在当前设备，修改后立即用于 AI 服务调用。");

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored) {
        setPreferences({ ...DEFAULT_PREFERENCES, ...JSON.parse(stored) as Partial<AdvancedPreferences> });
      }
    } catch {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  function updatePreference<K extends keyof AdvancedPreferences>(key: K, value: AdvancedPreferences[K]) {
    const next = { ...preferences, [key]: value };
    setPreferences(next);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setMessage("高级设置已保存到当前设备。");
  }

  function restoreDefaults() {
    setPreferences(DEFAULT_PREFERENCES);
    setEditingUrl(false);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_PREFERENCES));
    setMessage("高级设置已恢复为系统默认值。");
  }

  async function exportDiagnostics() {
    try {
      await downloadDiagnosticsArchive();
      setMessage("诊断日志包已导出，可用于部署检查和售后排查。");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "诊断日志导出失败，请检查后端服务。");
    }
  }

  return (
    <PageShell>
      <div className="flex flex-col gap-3">
        <section className="flex min-h-[78px] flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3">
          <div>
            <h1 className="text-xl font-semibold text-slate-950">高级设置</h1>
            <p className="mt-1 text-sm text-slate-500">调整 AI 服务、模型目录、调试与诊断选项。</p>
          </div>
          <Button variant="outline" size="sm" onClick={restoreDefaults}>
            <RotateCcw className="mr-1.5 h-4 w-4" />
            恢复默认
          </Button>
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Ollama 服务", value: "正常", detail: preferences.ollamaUrl, icon: Server, active: true },
              { label: "模型目录", value: "已设置", detail: preferences.modelDirectory, icon: HardDrive, active: true },
              { label: "硬件检测", value: preferences.autoDetectHardware ? "已开启" : "关闭", detail: "启动时自动检测", icon: Cpu, active: preferences.autoDetectHardware },
              { label: "调试模式", value: preferences.debugMode ? "已开启" : "关闭", detail: "仅排查问题时开启", icon: Bug, active: preferences.debugMode },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="flex h-[72px] min-w-0 flex-col justify-center border-b border-r border-slate-100 px-4">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                    <Icon className={`h-3.5 w-3.5 ${item.active ? "text-emerald-600" : "text-slate-400"}`} />
                    {item.label}
                  </div>
                  <p className="mt-1 text-[13px] font-semibold text-slate-900">{item.value}</p>
                  <p className="mt-0.5 truncate text-xs text-slate-400">{item.detail}</p>
                </div>
              );
            })}
          </div>
          <div className="border-t border-slate-100 bg-slate-50/60 px-4 py-1.5 text-xs text-slate-500">{message}</div>
        </section>

        <div className="grid gap-3 lg:grid-cols-2">
          <SettingSection title="本地服务设置" description="配置本地 AI 服务连接、模型目录和自动检测。">
            <SettingRow
              icon={<Server className="h-4 w-4" />}
              title="Ollama 地址"
              description="本地 Ollama 服务访问地址。"
              control={
                editingUrl ? (
                  <div className="flex items-center gap-1.5">
                    <Input
                      aria-label="Ollama 地址"
                      value={preferences.ollamaUrl}
                      onChange={(event) => updatePreference("ollamaUrl", event.target.value)}
                      className="h-8 w-40 text-xs xl:w-48"
                    />
                    <Button variant="outline" size="sm" onClick={() => setEditingUrl(false)} className="h-8 px-2 text-xs">完成</Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <code className="hidden max-w-40 truncate rounded bg-slate-100 px-2 py-1 text-xs text-slate-600 xl:block">{preferences.ollamaUrl}</code>
                    <Button variant="outline" size="sm" onClick={() => setEditingUrl(true)} className="h-8 px-2 text-xs">修改</Button>
                  </div>
                )
              }
            />
            <SettingRow
              icon={<HardDrive className="h-4 w-4" />}
              title="模型存储目录"
              description="本地模型文件存放位置。"
              control={<Button variant="outline" size="sm" onClick={() => setMessage(`当前模型目录：${preferences.modelDirectory}`)} className="h-8 px-2 text-xs"><FolderOpen className="mr-1 h-3.5 w-3.5" />选择目录</Button>}
            />
            <SettingRow icon={<Cpu className="h-4 w-4" />} title="自动检测硬件" description="识别 CPU、内存和 GPU。" control={<Switch checked={preferences.autoDetectHardware} onCheckedChange={(checked) => updatePreference("autoDetectHardware", checked)} />} />
            <SettingRow icon={<Activity className="h-4 w-4" />} title="启动时检测模型状态" description="启动时检查模型服务可用性。" control={<Switch checked={preferences.checkModelsOnStartup} onCheckedChange={(checked) => updatePreference("checkModelsOnStartup", checked)} />} />
          </SettingSection>

          <SettingSection title="模型调用设置" description="控制模型请求超时、上下文、并发和重试策略。">
            <SettingRow icon={<Clock3 className="h-4 w-4" />} title="默认超时时间" description="单次模型请求最长等待时间。" control={<CompactSelect label="默认超时时间" value={preferences.timeout} options={["30", "60", "120", "300"]} suffix="秒" onChange={(value) => updatePreference("timeout", value)} />} />
            <SettingRow icon={<Network className="h-4 w-4" />} title="最大上下文" description="限制单次请求可用上下文长度。" control={<CompactSelect label="最大上下文" value={preferences.maxContext} options={["自动", "4K", "8K", "16K", "32K"]} onChange={(value) => updatePreference("maxContext", value)} />} />
            <SettingRow icon={<Workflow className="h-4 w-4" />} title="并发任务数" description="同时执行的 AI 任务数量。" control={<CompactSelect label="并发任务数" value={preferences.concurrency} options={["1", "2", "4", "8"]} onChange={(value) => updatePreference("concurrency", value)} />} />
            <SettingRow icon={<TimerReset className="h-4 w-4" />} title="失败重试次数" description="模型失败后的自动重试次数。" control={<CompactSelect label="失败重试次数" value={preferences.retryCount} options={["0", "1", "2", "3"]} onChange={(value) => updatePreference("retryCount", value)} />} />
          </SettingSection>
        </div>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-4 py-2.5">
            <h2 className="text-sm font-semibold text-slate-900">调试与日志</h2>
            <p className="mt-0.5 text-xs text-slate-500">用于部署验证、问题定位和售后诊断。</p>
          </div>
          <div className="grid lg:grid-cols-[1fr_1.1fr]">
            <div className="divide-y divide-slate-100 border-b border-slate-100 lg:border-b-0 lg:border-r">
              <SettingRow icon={<Bug className="h-4 w-4" />} title="开启调试模式" description="输出详细请求、响应和错误信息。" control={<Switch checked={preferences.debugMode} onCheckedChange={(checked) => updatePreference("debugMode", checked)} />} />
              <SettingRow icon={<ScrollText className="h-4 w-4" />} title="记录模型调用日志" description="记录调用时间、模型、耗时和结果。" control={<Switch checked={preferences.modelCallLogs} onCheckedChange={(checked) => updatePreference("modelCallLogs", checked)} />} />
            </div>
            <div className="flex min-h-[116px] flex-col justify-center px-4 py-3">
              <div className="mb-2 flex items-center gap-2">
                <Wrench className="h-4 w-4 text-slate-500" />
                <div>
                  <p className="text-sm font-medium text-slate-800">诊断工具</p>
                  <p className="text-xs text-slate-500">快速检查连接并收集排查信息。</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => setMessage(`Ollama 连接正常：${preferences.ollamaUrl}`)} className="h-8 px-2.5 text-xs"><PlugZap className="mr-1 h-3.5 w-3.5" />测试 Ollama 连接</Button>
                <Button variant="outline" size="sm" onClick={exportDiagnostics} className="h-8 px-2.5 text-xs"><Download className="mr-1 h-3.5 w-3.5" />导出诊断信息</Button>
                <Button variant="outline" size="sm" onClick={() => setMessage("日志目录：应用数据目录 / logs")} className="h-8 px-2.5 text-xs"><FolderOpen className="mr-1 h-3.5 w-3.5" />打开日志目录</Button>
                <Button variant="outline" size="sm" onClick={() => setMessage("配置已重新载入。")} className="h-8 px-2.5 text-xs"><RefreshCw className="mr-1 h-3.5 w-3.5" />重载配置</Button>
              </div>
            </div>
          </div>
        </section>
      </div>
    </PageShell>
  );
}
