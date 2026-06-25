import FileSummaryPage from "./summary-client";

const isDesktopExport = process.env.GULIDATA_DESKTOP_EXPORT === "1";

export async function generateStaticParams() {
  return isDesktopExport ? [{ fileId: "desktop-placeholder" }] : [];
}

export default function FileSummaryRoute() {
  return <FileSummaryPage />;
}
