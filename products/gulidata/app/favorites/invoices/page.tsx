"use client";

import { Receipt } from "lucide-react";
import { CollectionPage } from "@/components/workbench/collection-page";

export default function InvoicesPage() {
  return (
    <CollectionPage
      eyebrow="收藏夹 / 发票"
      title="发票资料集合"
      description="将发票、票据和报销附件集中到一个高频集合里，便于进入 OCR、报销归类和客户映射。"
      statLabel="发票相关文件"
      statHint="按发票 / invoice 关键词聚合"
      searchPlaceholder="搜索发票资料..."
      emptyTitle="暂无发票相关文件"
      emptyDescription="扫描含发票关键词的文件后，这里会自动形成结果集合。"
      icon={Receipt}
      iconClass="text-rose-500"
      iconWrapClass="bg-rose-50"
      filterFn={(file) =>
        file.name.includes("发票") ||
        file.name.includes("票据") ||
        file.name.includes("报销") ||
        file.name.toLowerCase().includes("invoice")
      }
    />
  );
}
