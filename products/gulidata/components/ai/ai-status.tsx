"use client";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2 } from "lucide-react";

interface FileStats {
  contracts: number;
  images: number;
  videos: number;
  documents: number;
}

export interface AITask {
  id: string;
  text: string;
  icon: "scan" | "analyze" | "duplicate" | "classify";
}

interface AILiveStatusProps {
  isScanning?: boolean;
  scannedCount?: number;
  fileStats?: FileStats;
  currentTask?: AITask | null;
}

export function AILiveStatus({
  isScanning = true,
  scannedCount = 12481,
  fileStats = { contracts: 328, images: 2138, videos: 421, documents: 892 },
  currentTask,
}: AILiveStatusProps) {
  const tasks: AITask[] = [
    { id: "1", text: "正在扫描微信文件", icon: "scan" },
    { id: "2", text: "AI 正在识别合同", icon: "analyze" },
    { id: "3", text: "发现 8 个重复视频", icon: "duplicate" },
    { id: "4", text: "自动分类文档中", icon: "classify" },
  ];

  const activeTask = currentTask || tasks[0];

  return (
    <div className="space-y-4">
      {/* Status Indicators */}
      <div className="flex items-center gap-3">
        <div className="relative">
          <motion.div
            className="h-3 w-3 rounded-full bg-emerald-500"
            animate={{
              scale: [1, 1.2, 1],
              opacity: [1, 0.7, 1],
            }}
            transition={{ duration: 1.5, repeat: Infinity }}
          />
          {isScanning && (
            <motion.div
              className="absolute inset-0 h-3 w-3 rounded-full bg-emerald-500"
              animate={{ scale: [1, 2], opacity: [0.5, 0] }}
              transition={{ duration: 1.5, repeat: Infinity }}
            />
          )}
        </div>
        <span className="text-sm text-emerald-400 font-medium">
          {isScanning ? "AI 工作中" : "待机中"}
        </span>
      </div>

      {/* Stats Row */}
      <div className="flex items-center gap-6 text-sm">
        <div>
          <span className="text-white/60">已扫描：</span>
          <motion.span
            className="text-white font-semibold"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            key={scannedCount}
          >
            {scannedCount.toLocaleString()}
          </motion.span>
          <span className="text-white/60"> 个文件</span>
        </div>
      </div>

      {/* File Type Stats */}
      <div className="flex items-center gap-4 text-xs">
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10">
          <span className="text-blue-400">📄</span>
          <span className="text-white/80">合同 {fileStats.contracts}</span>
        </div>
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10">
          <span className="text-purple-400">🖼</span>
          <span className="text-white/80">图片 {fileStats.images}</span>
        </div>
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10">
          <span className="text-rose-400">🎬</span>
          <span className="text-white/80">视频 {fileStats.videos}</span>
        </div>
      </div>

      {/* Current Task */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeTask.id}
          className="flex items-center gap-2"
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 10 }}
          transition={{ duration: 0.3 }}
        >
          <Loader2 className="h-3.5 w-3.5 text-blue-400 animate-spin" />
          <span className="text-sm text-blue-300">{activeTask.text}</span>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
