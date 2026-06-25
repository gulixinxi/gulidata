"use client";
import { motion } from "framer-motion";
import {
  FileArchive,
  Copy,
  FolderSync,
  Sparkles,
  CheckCircle,
  AlertTriangle,
} from "lucide-react";

export interface ActivityItem {
  id: string;
  time: string;
  action: "archive" | "duplicate" | "classify" | "tag" | "delete" | "scan";
  title: string;
  description: string;
  fileName?: string;
  count?: number;
}

interface ActivityFeedProps {
  activities?: ActivityItem[];
  maxItems?: number;
}

const defaultActivities: ActivityItem[] = [
  {
    id: "1",
    time: "14:21",
    action: "archive",
    title: "AI 自动归档",
    description: "已归档至合同库",
    fileName: "合同_final.pdf",
  },
  {
    id: "2",
    time: "14:18",
    action: "duplicate",
    title: "发现重复文件",
    description: "可释放 234 MB 空间",
    count: 8,
  },
  {
    id: "3",
    time: "14:10",
    action: "classify",
    title: "自动分类",
    description: "微信文件 → 发票目录",
  },
  {
    id: "4",
    time: "13:55",
    action: "tag",
    title: "AI 生成标签",
    description: "为 45 个文件添加项目标签",
  },
  {
    id: "5",
    time: "13:42",
    action: "scan",
    title: "扫描完成",
    description: "下载目录已扫描",
  },
];

const actionConfig = {
  archive: {
    icon: FileArchive,
    color: "text-emerald-500",
    bg: "bg-emerald-500/10",
  },
  duplicate: {
    icon: Copy,
    color: "text-amber-500",
    bg: "bg-amber-500/10",
  },
  classify: {
    icon: FolderSync,
    color: "text-blue-500",
    bg: "bg-blue-500/10",
  },
  tag: {
    icon: Sparkles,
    color: "text-purple-500",
    bg: "bg-purple-500/10",
  },
  delete: {
    icon: AlertTriangle,
    color: "text-rose-500",
    bg: "bg-rose-500/10",
  },
  scan: {
    icon: CheckCircle,
    color: "text-cyan-500",
    bg: "bg-cyan-500/10",
  },
};

export function ActivityFeed({
  activities = defaultActivities,
  maxItems = 10,
}: ActivityFeedProps) {
  const displayActivities = activities.slice(0, maxItems);

  if (displayActivities.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200/70 dark:border-slate-800/70 px-4 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
        暂无实时活动，接入扫描或归档后会显示在这里
      </div>
    );
  }

  return (
    <div className="space-y-1">
      {displayActivities.map((activity, index) => {
        const config = actionConfig[activity.action];
        const Icon = config.icon;

        return (
          <motion.div
            key={activity.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05, duration: 0.3 }}
            className="group flex items-start gap-3 p-3 rounded-xl hover:bg-white/5 transition-colors cursor-pointer"
          >
            {/* Icon */}
            <div className={`p-2 rounded-lg ${config.bg} shrink-0`}>
              <Icon className={`h-4 w-4 ${config.color}`} />
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-gray-900 dark:text-white">
                  {activity.title}
                </p>
                <span className="text-xs text-gray-500 dark:text-gray-400 shrink-0">
                  {activity.time}
                </span>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                {activity.fileName
                  ? `${activity.fileName} · ${activity.description}`
                  : activity.description}
                {activity.count && ` · ${activity.count} 个文件`}
              </p>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
