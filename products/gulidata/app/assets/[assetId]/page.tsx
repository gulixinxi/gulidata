import AssetDetailPage from "./asset-client";

const isDesktopExport = process.env.GULIDATA_DESKTOP_EXPORT === "1";

export async function generateStaticParams() {
  return isDesktopExport ? [{ assetId: "desktop-placeholder" }] : [];
}

export default function AssetDetailRoute() {
  return <AssetDetailPage />;
}
