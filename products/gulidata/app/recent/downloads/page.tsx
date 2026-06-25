"use client";

import { Download } from "lucide-react";
import { CollectionPage } from "@/components/workbench/collection-page";

export default function DownloadsPage() {
  return (
    <CollectionPage
      eyebrow="最近使用 / 下载目录"
      title="下载文件集合"
      description="把下载目录相关文件拉成一个高频集合，方便你优先处理那些最容易堆积、最容易失控的入口。"
      statLabel="下载相关文件"
      statHint="按名称和路径中的下载目录特征聚合"
      searchPlaceholder="搜索下载文件..."
      emptyTitle="暂无下载相关文件"
      emptyDescription="扫描包含下载目录的文件后，这里会自动形成集合。"
      icon={Download}
      iconClass="text-blue-500"
      iconWrapClass="bg-blue-50"
      filterFn={(file) =>
        file.path.toLowerCase().includes("download") ||
        file.name.toLowerCase().includes("download") ||
        file.path.includes("下载") ||
        file.name.includes("下载")
      }
    />
  );
}
