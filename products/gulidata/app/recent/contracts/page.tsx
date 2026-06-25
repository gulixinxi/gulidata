"use client";

import { FileText } from "lucide-react";
import { CollectionPage } from "@/components/workbench/collection-page";

export default function ContractsPage() {
  return (
    <CollectionPage
      eyebrow="最近使用 / 合同库"
      title="合同资料集合"
      description="把合同、协议、报价等关键文件拉成一个独立集合，方便你快速找到需要确认、签署或归档的文档。"
      statLabel="合同相关文件"
      statHint="按合同关键词聚合"
      searchPlaceholder="搜索合同资料..."
      emptyTitle="暂无合同相关文件"
      emptyDescription="当文件名命中合同关键词后，这里会自动展示集合结果。"
      icon={FileText}
      iconClass="text-amber-500"
      iconWrapClass="bg-amber-50"
      filterFn={(file) =>
        file.name.includes("合同") || file.name.toLowerCase().includes("contract")
      }
    />
  );
}
