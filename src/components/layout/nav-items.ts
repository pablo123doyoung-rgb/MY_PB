import {
  BookOpenText,
  BriefcaseBusiness,
  LayoutGrid,
  Newspaper,
  CalendarDays,
  CandlestickChart,
  Globe2,
  LayoutDashboard,
  Lightbulb,
  Library,
  MessageSquareText,
  Star,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  en: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "홈", en: "Home", icon: LayoutDashboard },
  { href: "/report/", label: "모닝 리포트", en: "Morning Report", icon: Newspaper },
  { href: "/pb/", label: "종목 PB", en: "Daily PB positions", icon: BriefcaseBusiness },
  { href: "/map/", label: "PB 맵", en: "Daily PB map", icon: LayoutGrid },
  { href: "/briefing/", label: "데일리 브리핑", en: "Daily Briefing", icon: BookOpenText },
  { href: "/market/", label: "마켓", en: "Market Overview", icon: Globe2 },
  { href: "/stocks/", label: "종목 분석", en: "Stock Research", icon: CandlestickChart },
  { href: "/ideas/", label: "투자 아이디어", en: "Investment Ideas", icon: Lightbulb },
  { href: "/research/", label: "리서치", en: "Research Center", icon: Library },
  { href: "/calendar/", label: "경제 일정", en: "Economic Calendar", icon: CalendarDays },
  { href: "/watchlist/", label: "관심종목", en: "Watchlist", icon: Star },
  { href: "/ai-pb/", label: "AI PB", en: "AI Personal PB", icon: MessageSquareText },
];

export function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname.startsWith(href.replace(/\/$/, ""));
}
