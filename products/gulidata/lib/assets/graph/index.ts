import type { AssetRelationEntity } from "@/lib/assets/types";

export function groupRelationsByType(relations: AssetRelationEntity[]) {
  return relations.reduce<Record<string, AssetRelationEntity[]>>((acc, relation) => {
    if (!acc[relation.type]) acc[relation.type] = [];
    acc[relation.type].push(relation);
    return acc;
  }, {});
}
