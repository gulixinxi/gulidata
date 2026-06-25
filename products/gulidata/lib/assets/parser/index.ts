import type { SourceAssetEntity } from "@/lib/assets/types";

export function assetSubtitle(asset: SourceAssetEntity) {
  return [asset.type, asset.origin, asset.extension ? `.${asset.extension}` : null]
    .filter(Boolean)
    .join(" · ");
}
