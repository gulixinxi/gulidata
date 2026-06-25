import {
  Boxes,
  Home,
  Search,
  Settings2,
  Wand2,
  type LucideIcon,
} from "lucide-react";

export interface NavigationItem {
  icon: LucideIcon;
  label: string;
  href: string;
}

export interface NavigationSection {
  id: string;
  label: string;
  items: NavigationItem[];
}

export function getActiveMenuKey(pathname: string): string {
  const normalizedPathname = pathname.split("?")[0].split("#")[0].replace(/\/+$/, "") || "/";

  if (
    normalizedPathname.startsWith("/library") ||
    normalizedPathname.startsWith("/repository") ||
    normalizedPathname.startsWith("/archive-library") ||
    normalizedPathname.startsWith("/data-library") ||
    normalizedPathname.startsWith("/assets")
  ) {
    return "library";
  }

  if (
    normalizedPathname.startsWith("/organize") ||
    normalizedPathname.startsWith("/pending") ||
    normalizedPathname.startsWith("/scan")
  ) {
    return "organize";
  }

  if (normalizedPathname.startsWith("/search")) {
    return "ai-search";
  }

  if (normalizedPathname.startsWith("/rules") || normalizedPathname.startsWith("/automation") || normalizedPathname.startsWith("/auto-archive")) {
    return "rules";
  }

  if (normalizedPathname.startsWith("/settings")) {
    return "settings";
  }

  return "overview";
}

export const appNavigation: NavigationSection[] = [
  {
    id: "home",
    label: "工作台",
    items: [{ icon: Home, label: "概览", href: "/" }],
  },
  { id: "organize", label: "整理工作台", items: [{ icon: Wand2, label: "整理工作台", href: "/organize" }] },
  { id: "assets", label: "资料库", items: [{ icon: Boxes, label: "资料库", href: "/assets" }] },
  { id: "search", label: "AI 搜索", items: [{ icon: Search, label: "AI 搜索", href: "/search" }] },
  { id: "auto", label: "自动规则", items: [{ icon: Wand2, label: "自动规则", href: "/auto-archive" }] },
  { id: "settings", label: "系统设置", items: [{ icon: Settings2, label: "系统设置", href: "/settings" }] },
];
