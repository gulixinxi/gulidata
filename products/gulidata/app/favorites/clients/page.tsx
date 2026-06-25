"use client";

import { Building2 } from "lucide-react";
import { CollectionPage } from "@/components/workbench/collection-page";

export default function ClientsPage() {
  return (
    <CollectionPage
      eyebrow="收藏夹 / 客户资料"
      title="客户资料集合"
      description="把客户资料、对外文档和客户相关附件聚成一个高频入口，方便对接客户归档与业务对象。"
      statLabel="客户相关文件"
      statHint="按客户 / client 关键词聚合"
      searchPlaceholder="搜索客户资料..."
      emptyTitle="暂无客户相关文件"
      emptyDescription="扫描命中客户关键词的资料后，这里会自动显示集合结果。"
      icon={Building2}
      iconClass="text-violet-500"
      iconWrapClass="bg-violet-50"
      filterFn={(file) =>
        file.name.includes("客户") ||
        file.name.includes("甲方") ||
        file.name.toLowerCase().includes("client") ||
        file.name.toLowerCase().includes("customer")
      }
    />
  );
}
