"use client";
import { motion } from "framer-motion";
import { FileText, Video, FileSpreadsheet, File } from "lucide-react";
import Image from "next/image";
import { Badge } from "@/components/ui/badge";
import { formatShortPath } from "@/lib/display/path";

export type FileType =
  | "document"
  | "image"
  | "video"
  | "spreadsheet"
  | "pdf"
  | "other";

export interface FileItem {
  id: string;
  name: string;
  path: string;
  type: FileType;
  size?: number;
  tags?: string[];
  thumbnailUrl?: string;
  dateModified?: string;
}

interface FileCardProps {
  file: FileItem;
  compact?: boolean;
  onClick?: () => void;
}

const fileTypeConfig = {
  document: {
    icon: FileText,
    emoji: "📄",
    color: "text-blue-500",
    bg: "bg-blue-500/10",
  },
  image: {
    icon: Image,
    emoji: "🖼",
    color: "text-purple-500",
    bg: "bg-purple-500/10",
  },
  video: {
    icon: Video,
    emoji: "🎬",
    color: "text-rose-500",
    bg: "bg-rose-500/10",
  },
  spreadsheet: {
    icon: FileSpreadsheet,
    emoji: "📊",
    color: "text-emerald-500",
    bg: "bg-emerald-500/10",
  },
  pdf: {
    icon: FileText,
    emoji: "📋",
    color: "text-amber-500",
    bg: "bg-amber-500/10",
  },
  other: {
    icon: File,
    emoji: "📁",
    color: "text-gray-500",
    bg: "bg-gray-500/10",
  },
};

function formatFileSize(bytes?: number): string {
  if (!bytes) return "";
  const units = ["B", "KB", "MB", "GB"];
  let size = bytes;
  let unitIndex = 0;
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex++;
  }
  return `${size.toFixed(1)} ${units[unitIndex]}`;
}

export function FileCard({ file, compact = false, onClick }: FileCardProps) {
  const config = fileTypeConfig[file.type];

  if (compact) {
    return (
      <motion.div
        whileHover={{ scale: 1.01 }}
        className="flex items-center gap-3 p-2.5 rounded-xl bg-white dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-700/50 transition-colors cursor-pointer border border-transparent hover:border-slate-200 dark:hover:border-slate-700"
        onClick={onClick}
      >
        {/* Icon */}
        <div className={`p-2 rounded-lg ${config.bg} shrink-0`}>
          <span className="text-lg">{config.emoji}</span>
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-gray-900 dark:text-white truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
            {file.name}
          </p>
          <p title={file.path} className="text-xs text-gray-500 dark:text-gray-400 truncate">
            {formatShortPath(file.path)}
          </p>
        </div>

        {/* Size */}
        {file.size && (
          <span className="text-xs text-gray-400 dark:text-gray-500 shrink-0">
            {formatFileSize(file.size)}
          </span>
        )}
      </motion.div>
    );
  }

  return (
    <motion.div
      whileHover={{ scale: 1.02, y: -2 }}
      className="group relative p-4 rounded-2xl bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 transition-all cursor-pointer overflow-hidden"
      onClick={onClick}
    >
      {/* Thumbnail / Icon */}
      <div className="aspect-video rounded-xl bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-700 dark:to-slate-800 flex items-center justify-center mb-3 overflow-hidden relative">
        {file.thumbnailUrl ? (
          <Image
            src={file.thumbnailUrl}
            alt={file.name}
            className="w-full h-full object-cover"
            fill={true}
          />
        ) : (
          <span className="text-5xl">{config.emoji}</span>
        )}
      </div>

      {/* Info */}
      <div className="space-y-2">
        <p className="text-sm font-medium text-gray-900 dark:text-white truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
          {file.name}
        </p>
        <p title={file.path} className="text-xs text-gray-500 dark:text-gray-400 truncate">
          {formatShortPath(file.path)}
        </p>

        {/* Tags */}
        {file.tags && file.tags.length > 0 && (
          <div className="flex items-center gap-1 flex-wrap">
            {file.tags.slice(0, 2).map((tag) => (
              <Badge
                key={tag}
                variant="secondary"
                className="text-[10px] px-1.5 py-0.5 bg-slate-100 dark:bg-slate-700 text-gray-600 dark:text-gray-300"
              >
                {tag}
              </Badge>
            ))}
            {file.tags.length > 2 && (
              <span className="text-[10px] text-gray-400">
                +{file.tags.length - 2}
              </span>
            )}
          </div>
        )}

        {/* Meta */}
        <div className="flex items-center justify-between text-xs text-gray-400 dark:text-gray-500">
          <span>{file.dateModified || "刚刚"}</span>
          {file.size && <span>{formatFileSize(file.size)}</span>}
        </div>
      </div>
    </motion.div>
  );
}
