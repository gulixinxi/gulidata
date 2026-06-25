export type AssetStatus =
  | "scanned"
  | "pending_review"
  | "organized"
  | "archived"
  | "indexed"
  | "ocr_pending"
  | "duplicate_suspected";

const assetStatusMeta: Record<AssetStatus, { label: string; hint: string }> = {
  scanned: { label: "已扫描", hint: "已进入资料治理流程" },
  pending_review: { label: "待确认", hint: "等待人工确认整理建议" },
  organized: { label: "已整理", hint: "已完成结构化整理" },
  archived: { label: "已归档", hint: "已沉淀到归档库" },
  indexed: { label: "已索引", hint: "可被搜索命中" },
  ocr_pending: { label: "待 OCR", hint: "等待文本提取队列处理" },
  duplicate_suspected: { label: "疑似重复", hint: "进入重复治理中心" },
};

export function getAssetStatusMeta(status: AssetStatus) {
  return assetStatusMeta[status];
}
