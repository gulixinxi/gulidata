"use client";

import { MessageSquare } from "lucide-react";
import { CollectionPage } from "@/components/workbench/collection-page";

export default function WechatPage() {
  return (
    <CollectionPage
      eyebrow="最近使用 / 微信文件"
      title="微信文件集合"
      description="将微信接收文件整理成一个高频集合，方便你优先处理聊天里涌进来的资料、截图、文档和临时素材。"
      statLabel="微信相关文件"
      statHint="按路径和名称中的微信特征聚合"
      searchPlaceholder="搜索微信文件..."
      emptyTitle="暂无微信相关文件"
      emptyDescription="扫描到微信文件路径或命中文件名后，这里会自动出现结果。"
      icon={MessageSquare}
      iconClass="text-emerald-500"
      iconWrapClass="bg-emerald-50"
      filterFn={(file) =>
        file.path.toLowerCase().includes("wechat") || file.name.includes("微信")
      }
    />
  );
}
