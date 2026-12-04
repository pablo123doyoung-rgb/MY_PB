import { BriefcaseBusiness, CalendarDays, LayoutDashboard, LayoutGrid, Newspaper, Rss, Star, type LucideIcon } from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  en: string;
  icon: LucideIcon;
  /** 모바일 하단 탭에 쓰는 짧은 이름 */
  short?: string;
}

/** 실데이터로 매일 갱신되는 화면만 메뉴에 둔다 (예시 데이터 화면은 메뉴에서 뺌) */
export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "홈", en: "Home", icon: LayoutDashboard },
  { href: "/report/", label: "모닝 노트", en: "Morning Note", icon: Newspaper, short: "노트" },
  { href: "/pb/", label: "종목 PB", en: "Daily PB positions", icon: BriefcaseBusiness, short: "종목" },
  { href: "/map/", label: "PB 맵", en: "Daily PB map", icon: LayoutGrid, short: "맵" },
  { href: "/news/", label: "뉴스", en: "News", icon: Rss },
  { href: "/calendar/", label: "경제 일정", en: "Economic Calendar", icon: CalendarDays },
  { href: "/watchlist/", label: "관심종목", en: "Watchlist", icon: Star },
];

export function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname.startsWith(href.replace(/\/$/, ""));
}
