"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight, Settings, AlertTriangle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { SectionCard } from "@/components/system/section-card";

interface TabAdvancedProps {
  aiRouting: {
    text_model_id: string;
    vision_model_id: string;
    embedding_model_id: string;
    video_model_id: string;
    rotation_enabled: boolean;
  };
  onUpdateRouting: (routing: Partial<TabAdvancedProps["aiRouting"]>) => void;
}

export function TabAdvanced({ aiRouting, onUpdateRouting }: TabAdvancedProps) {
  const [expanded, setExpanded] = useState(false);
  const [timeout, setTimeout] = useState("20");
  const [retryCount, setRetryCount] = useState("3");
  const [logLevel, setLogLevel] = useState("info");

  if (!expanded) {
    return (
      <div className="flex flex-col gap-4">
        <button onClick={() => setExpanded(true)} className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-left hover:bg-slate-100 transition-colors">
          <div className="flex items-center gap-2">
            <Settings className="h-4 w-4 text-slate-500" />
            <span className="text-sm font-medium text-slate-700">高级设置</span>
          </div>
          <ChevronRight className="h-4 w-4 text-slate-400" />
        </button>
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-amber-800">高级设置面向技术人员</p>
              <p className="mt-1 text-xs text-amber-700">普通用户无需修改。错误配置可能导致 AI 功能不可用。</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <button onClick={() => setExpanded(false)} className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-100 px-4 py-3 text-left hover:bg-slate-50 transition-colors">
        <div className="flex items-center gap-2"><Settings className="h-4 w-4 text-slate-500" /><span className="text-sm font-medium text-slate-700">收起高级设置</span></div>
        <ChevronDown className="h-4 w-4 text-slate-400" />
      </button>

      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-amber-800">谨慎修改</p>
            <p className="mt-1 text-xs text-amber-700">这些参数通常不需要修改，错误的配置可能导致模型调用失败。</p>
          </div>
        </div>
      </div>

      <SectionCard title="策略与开关" description="模型调用策略和控制开关">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div><p className="text-sm font-medium text-slate-700">启用轮转</p><p className="text-xs text-slate-500">当配置多个模型时，自动轮转使用</p></div>
            <Switch checked={aiRouting.rotation_enabled} onCheckedChange={(checked) => onUpdateRouting({ rotation_enabled: checked })} />
          </div>
        </div>
      </SectionCard>

      <SectionCard title="请求配置" description="API 请求超时和重试设置">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2"><Label htmlFor="timeout">超时时间（秒）</Label><Input id="timeout" type="number" value={timeout} onChange={(e) => setTimeout(e.target.value)} className="rounded-xl" /></div>
          <div className="space-y-2"><Label htmlFor="retry">重试次数</Label><Input id="retry" type="number" value={retryCount} onChange={(e) => setRetryCount(e.target.value)} className="rounded-xl" /></div>
        </div>
      </SectionCard>

      <SectionCard title="日志与调试" description="日志级别和调试模式设置">
        <div className="space-y-4">
          <div className="space-y-2"><Label htmlFor="loglevel">日志级别</Label>
            <select id="loglevel" value={logLevel} onChange={(e) => setLogLevel(e.target.value)} className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm">
              <option value="debug">Debug</option><option value="info">Info</option><option value="warning">Warning</option><option value="error">Error</option>
            </select>
          </div>
          <div className="flex items-center justify-between">
            <div><p className="text-sm font-medium text-slate-700">调试模式</p><p className="text-xs text-slate-500">显示详细的请求和响应信息</p></div>
            <Switch />
          </div>
        </div>
      </SectionCard>

      
    </div>
  );
}
