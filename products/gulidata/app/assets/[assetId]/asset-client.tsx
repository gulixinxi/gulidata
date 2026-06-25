"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { assetStorageLabel } from "@/lib/assets/storage";
import { useAssetDetail } from "@/lib/api/assets";
import { Badge } from "@/components/ui/badge";
import { Boxes, GitBranch, ScanText } from "lucide-react";

export default function AssetDetailPage() {
  const params = useParams<{ assetId: string }>();
  const assetId = typeof params?.assetId === "string" ? params.assetId : null;
  const { data, isLoading } = useAssetDetail(assetId);

  if (isLoading) {
    return <div className="pb-6"><div className="rounded-panel border border-slate-200/80 bg-white/85 px-8 py-10 text-sm text-slate-500 shadow-soft">正在加载资产详情...</div></div>;
  }

  if (!data?.asset) {
    return <div className="pb-6"><div className="rounded-panel border border-dashed border-slate-200 px-8 py-10 text-sm text-slate-500">未找到对应资产。</div></div>;
  }

  const { asset, knowledgeItems, relations } = data;

  return (
    <div className="pb-6">
      <div className="grid grid-cols-[minmax(0,1fr)_330px] gap-5">
        <div className="flex min-w-0 flex-col gap-5">
          <section className="rounded-panel border border-slate-200/80 bg-white/85 px-8 py-7 shadow-soft">
            <p className="mb-2 flex items-center gap-2 text-sm font-medium text-indigo-500"><Boxes className="h-4 w-4" />资产详情</p>
            <h1 className="text-[30px] font-semibold tracking-tight text-slate-950">{asset.title}</h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-500">{asset.description || "当前还没有详细描述，完成解析与知识沉淀后会补全。"}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Badge className="rounded-full bg-indigo-50 text-indigo-700 hover:bg-indigo-50">{asset.type}</Badge>
              <Badge className="rounded-full bg-slate-100 text-slate-700 hover:bg-slate-100">{asset.origin}</Badge>
              {asset.extension ? <Badge className="rounded-full bg-slate-100 text-slate-700 hover:bg-slate-100">.{asset.extension}</Badge> : null}
            </div>
          </section>

          <section className="grid grid-cols-3 gap-4">
            {[
              { label: "知识对象", value: knowledgeItems.length, hint: "绑定到当前资产的知识条目" },
              { label: "关系边", value: relations.length, hint: "当前资产的图谱邻接边" },
              { label: "指纹", value: asset.fingerprint ? "已生成" : "待补足", hint: asset.hash || "暂无哈希值" },
            ].map((item) => (
              <div key={item.label} className="rounded-card border border-slate-200/80 bg-white px-6 py-5 shadow-subtle">
                <p className="text-sm text-slate-500">{item.label}</p>
                <strong className="mt-2 block text-2xl font-semibold text-slate-950">{item.value}</strong>
                <p className="mt-1 text-xs text-slate-500">{item.hint}</p>
              </div>
            ))}
          </section>

          <section className="rounded-panel border border-slate-200/80 bg-white/85 px-6 py-6 shadow-soft">
            <div className="mb-5"><h2 className="text-lg font-semibold text-slate-950">知识对象</h2></div>
            {!knowledgeItems.length ? (
              <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-14 text-center text-sm text-slate-500">当前资产还没有知识对象。</div>
            ) : (
              <div className="space-y-4">
                {knowledgeItems.map((item) => (
                    <div key={item.id} className="rounded-card border border-slate-200 bg-white px-5 py-5 shadow-sm">
                    <div className="flex items-start gap-3">
                      <div className="rounded-2xl bg-indigo-50 p-3 text-indigo-500"><ScanText className="h-4 w-4" /></div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-base font-semibold text-slate-950">{item.type}</p>
                          {item.confidence !== null && item.confidence !== undefined ? (
                            <Badge className="rounded-full bg-slate-100 text-slate-700 hover:bg-slate-100">{item.confidence}</Badge>
                          ) : null}
                        </div>
                        <p className="mt-2 line-clamp-4 text-sm text-slate-600">{item.content}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="grid gap-5">
          <section className="rounded-panel border border-slate-200/80 bg-white/85 px-6 py-5 shadow-soft">
            <h2 className="text-lg font-semibold text-slate-950">元数据查看</h2>
            <div className="mt-4 rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-600">{assetStorageLabel(asset)}</div>
            <pre className="mt-4 overflow-auto rounded-2xl bg-slate-50 px-4 py-4 text-xs text-slate-600">{JSON.stringify(asset.metadata, null, 2)}</pre>
          </section>
          <section className="rounded-panel border border-slate-200/80 bg-white/85 px-6 py-5 shadow-soft">
            <h2 className="text-lg font-semibold text-slate-950">关系查看</h2>
            <div className="mt-4 space-y-3">
              {relations.map((relation) => (
                <div key={relation.id} className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
                  <GitBranch className="mr-2 inline h-4 w-4 text-indigo-500" />
                  {relation.type} → {relation.targetAssetId || relation.sourceAssetId}
                </div>
              ))}
              {!relations.length ? <div className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-500">当前资产还没有图谱关系。</div> : null}
            </div>
            <Link href="/assets/relations" className="mt-4 inline-block rounded-lg bg-slate-100 px-3 py-2 text-xs font-medium text-slate-700">打开全局关系视图</Link>
          </section>
        </aside>
      </div>
    </div>
  );
}
