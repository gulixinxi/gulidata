import type { SourceAssetEntity } from "@/lib/assets/types";
import { formatShortPath } from "@/lib/display/path";

export function assetStorageLabel(asset: SourceAssetEntity) {
  return formatShortPath(asset.storagePath || asset.sourceUrl || "未记录存储路径");
}
