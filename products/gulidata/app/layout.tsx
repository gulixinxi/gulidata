import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/components/providers";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";

export const metadata: Metadata = {
  title: {
    default: "谷粒资料宝 - 面向本地资料的 AI 资产与知识工作台",
    template: "%s | 谷粒资料宝",
  },
  description: "面向本地资料场景的 AI 资产与知识工作台，用统一资产、知识和关系图管理长期资料价值。",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <body className="font-sans antialiased">
        <Providers>
          <div className="min-h-screen overflow-x-auto bg-[linear-gradient(135deg,#f8fbff,#f6f4ff_55%,#ffffff)] text-slate-900">
            <div className="flex min-h-screen min-w-[1180px]">
              <Sidebar />
              <div className="flex min-w-0 flex-1 flex-col">
                <Header />
                <main className="flex-1 px-4 pb-5 sm:px-5 lg:px-6">{children}</main>
              </div>
            </div>
          </div>
        </Providers>
      </body>
    </html>
  );
}
