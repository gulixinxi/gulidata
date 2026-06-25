import type { AssetSearchResult } from "@/lib/assets/types";

export function groupAssetSearchResults(results: AssetSearchResult[]) {
  return results.reduce<Record<string, AssetSearchResult[]>>((acc, item) => {
    if (!acc[item.kind]) acc[item.kind] = [];
    acc[item.kind].push(item);
    return acc;
  }, {});
}
