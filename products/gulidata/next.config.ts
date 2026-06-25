import type { NextConfig } from "next";

const isDesktopExport = process.env.GULIDATA_DESKTOP_EXPORT === "1";
const backendOrigin = process.env.GULIDATA_BACKEND_ORIGIN || "http://127.0.0.1:3001";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  ...(isDesktopExport
    ? {
        output: "export" as const,
        trailingSlash: true,
      }
    : {}),
  experimental: isDesktopExport
    ? {}
    : {
        optimizePackageImports: ["lucide-react"],
      },
  images: {
    unoptimized: isDesktopExport,
    remotePatterns: [{ protocol: "https", hostname: "**" }],
  },
  ...(isDesktopExport
    ? {}
    : {
        async rewrites() {
          return [
            {
              source: "/api/:path*",
              destination: `${backendOrigin}/api/:path*`,
            },
          ];
        },
        async headers() {
          return [
            {
              source: "/api/:path*",
              headers: [
                { key: "Access-Control-Allow-Origin", value: "*" },
                {
                  key: "Access-Control-Allow-Methods",
                  value: "GET, POST, PUT, DELETE, OPTIONS",
                },
                {
                  key: "Access-Control-Allow-Headers",
                  value: "Content-Type, Authorization",
                },
              ],
            },
          ];
        },
      }),
};

export default nextConfig;
