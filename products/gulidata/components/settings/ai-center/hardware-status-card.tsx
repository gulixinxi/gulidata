import { Cpu, HardDrive, Gauge, Wifi, WifiOff } from "lucide-react";
import type { ResourceProfile } from "@/lib/api/settings";

interface HardwareStatusCardProps {
  profile: ResourceProfile | undefined;
  isLoading: boolean;
}

export function HardwareStatusCard({ profile, isLoading }: HardwareStatusCardProps) {
  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="animate-pulse rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="h-4 w-16 rounded bg-slate-200" />
            <div className="mt-2 h-6 w-24 rounded bg-slate-200" />
            <div className="mt-1 h-3 w-20 rounded bg-slate-200" />
          </div>
        ))}
      </div>
    );
  }

  const gpuMemoryGB = profile?.gpu?.memoryGB ?? 0;
  const totalMemoryGB = profile?.memory?.totalGB ?? 0;
  const freeDiskGB = profile?.disk?.freeGB ?? 0;
  const formatGB = (value: number) => Number(value.toFixed(1));

  let level = "基础";
  let levelColor = "text-slate-600";
  if (gpuMemoryGB >= 16 || totalMemoryGB >= 32) {
    level = "高性能";
    levelColor = "text-emerald-600";
  } else if (gpuMemoryGB >= 8 || totalMemoryGB >= 16) {
    level = "中等";
    levelColor = "text-blue-600";
  } else if (gpuMemoryGB >= 4 || totalMemoryGB >= 8) {
    level = "入门";
    levelColor = "text-amber-600";
  } else {
    level = "受限";
    levelColor = "text-red-600";
  }

  return (
    <div className="grid gap-4 md:grid-cols-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center gap-2">
          <div className={`rounded-lg p-1.5 ${profile?.gpu?.present ? "bg-emerald-100" : "bg-slate-100"}`}>
            <Gauge className={`h-4 w-4 ${profile?.gpu?.present ? "text-emerald-600" : "text-slate-400"}`} />
          </div>
          <span className="text-xs font-medium text-slate-500">GPU</span>
        </div>
        <p className={`mt-2 break-words text-sm font-semibold leading-5 ${profile?.gpu?.present ? "text-slate-900" : "text-slate-400"}`}>
          {profile?.gpu?.present ? profile.gpu.name || "已检测" : "未检测到"}
        </p>
        <p className="mt-0.5 text-xs text-slate-500">
          {profile?.gpu?.present ? `显存 ${formatGB(gpuMemoryGB)}GB` : "无独立显卡"}
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center gap-2">
          <div className="rounded-lg bg-slate-100 p-1.5">
            <Cpu className="h-4 w-4 text-slate-600" />
          </div>
          <span className="text-xs font-medium text-slate-500">CPU</span>
        </div>
        <p className="mt-2 text-lg font-semibold text-slate-900">
          {profile?.cpu?.model?.substring(0, 12) || "未检测"}
        </p>
        <p className="mt-0.5 text-xs text-slate-500">
          {profile?.cpu?.cores ? `${profile.cpu.cores} 核心` : "未知"}
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center gap-2">
          <div className="rounded-lg bg-slate-100 p-1.5">
            <HardDrive className="h-4 w-4 text-slate-600" />
          </div>
          <span className="text-xs font-medium text-slate-500">内存</span>
        </div>
        <p className="mt-2 text-lg font-semibold text-slate-900">
          {totalMemoryGB > 0 ? `${formatGB(totalMemoryGB)}GB` : "未检测"}
        </p>
        <p className="mt-0.5 text-xs text-slate-500">
          可用 {formatGB(profile?.memory?.availableGB ?? 0)}GB
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center gap-2">
          <div className="rounded-lg bg-slate-100 p-1.5">
            {profile?.network?.connected ? (
              <Wifi className="h-4 w-4 text-emerald-600" />
            ) : (
              <WifiOff className="h-4 w-4 text-slate-400" />
            )}
          </div>
          <span className="text-xs font-medium text-slate-500">网络</span>
        </div>
        <p className={`mt-2 text-lg font-semibold ${levelColor}`}>{level}</p>
        <p className="mt-0.5 text-xs text-slate-500">
          磁盘剩余 {formatGB(freeDiskGB)}GB
        </p>
      </div>
    </div>
  );
}
