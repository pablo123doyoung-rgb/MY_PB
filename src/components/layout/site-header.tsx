"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, Search } from "lucide-react";
import { marketService } from "@/lib/services";
import { useAsync } from "@/hooks/use-async";
import { changeTone, cn, fmtNum, fmtPct } from "@/lib/utils";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { GlobalSearch } from "./global-search";
import { Logo } from "./logo";
import { isActive, NAV_ITEMS } from "./nav-items";
import { ThemeToggle } from "./theme-toggle";

function MarketStrip() {
  const { data, loading, error } = useAsync(() => marketService.coreIndicators(), []);
  return (
    <div className="bg-navy text-navy-fg">
      <div className="mx-auto flex h-8 max-w-[1440px] items-center gap-4 px-4 lg:px-6">
        <span className="hidden shrink-0 rounded-sm border border-white/15 px-1.5 text-[10px] font-medium text-navy-muted sm:inline">
          {data && !data.meta.isDemo ? "매크로 지표 · 전일 기준" : "예시 시세"}
        </span>
        <div className="flex min-w-0 flex-1 items-center gap-5 overflow-x-auto scrollbar-none text-xs">
          {error ? (
            <span className="text-navy-muted">시세를 불러오지 못했습니다</span>
          ) : loading || !data
            ? Array.from({ length: 8 }).map((_, i) => <span key={i} className="h-3 w-24 shrink-0 rounded-sm bg-white/10" />)
            : data.data.map((it) => {
                const tone = changeTone(it.changePct);
                return (
                  <Link key={it.id} href="/market/" className="flex shrink-0 items-baseline gap-1.5 hover:opacity-80">
                    <span className="text-navy-muted">{it.name}</span>
                    <span className="num text-navy-fg">{fmtNum(it.value, it.decimals > 2 ? 2 : it.decimals)}</span>
                    <span className={cn("num", tone === "up" ? "text-[#ff7a82]" : tone === "down" ? "text-[#78aefc]" : "text-navy-muted")}>
                      {it.changeUnit === "bp" ? `${it.change > 0 ? "+" : ""}${fmtNum(it.change, 1)}bp` : fmtPct(it.changePct)}
                    </span>
                  </Link>
                );
              })}
        </div>
      </div>
    </div>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40">
      <MarketStrip />
      <div className="border-b border-line bg-surface/95 backdrop-blur supports-[backdrop-filter]:bg-surface/85">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center gap-4 px-4 lg:px-6">
          {/* 모바일·태블릿 메뉴 */}
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <button className="-ml-1 inline-flex size-9 items-center justify-center rounded-md text-fg-muted hover:bg-surface-2 xl:hidden" aria-label="메뉴 열기">
                <Menu className="size-5" />
              </button>
            </SheetTrigger>
            <SheetContent side="left" title="전체 메뉴">
              <div className="flex h-14 items-center border-b border-line px-4">
                <Logo />
              </div>
              <nav className="flex-1 overflow-y-auto p-2" aria-label="전체 메뉴">
                {NAV_ITEMS.map((n) => {
                  const on = isActive(pathname, n.href);
                  return (
                    <Link
                      key={n.href}
                      href={n.href}
                      onClick={() => setMenuOpen(false)}
                      className={cn("flex items-center gap-3 rounded-md px-3 py-2.5", on ? "bg-surface-2 text-fg" : "text-fg-muted hover:bg-surface-2")}
                      aria-current={on ? "page" : undefined}
                    >
                      <n.icon className="size-[18px]" />
                      <span className="text-sm font-medium">{n.label}</span>
                      <span className="ml-auto text-2xs text-fg-subtle">{n.en}</span>
                    </Link>
                  );
                })}
              </nav>
              <p className="border-t border-line p-4 text-2xs leading-relaxed text-fg-subtle">Everyone deserves a private banker.</p>
            </SheetContent>
          </Sheet>

          <Logo className="shrink-0" />

          <nav className="hidden h-full items-stretch xl:flex" aria-label="주 메뉴">
            {NAV_ITEMS.map((n) => {
              const on = isActive(pathname, n.href);
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  aria-current={on ? "page" : undefined}
                  className={cn(
                    "relative flex items-center px-2.5 text-[13.5px] font-medium transition-colors 2xl:px-3",
                    on ? "text-fg after:absolute after:inset-x-2.5 after:bottom-0 after:h-[2px] after:bg-fg" : "text-fg-muted hover:text-fg",
                  )}
                >
                  {n.label}
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-1.5">
            <GlobalSearch className="hidden w-[280px] md:block 2xl:w-[320px]" />
            <Sheet open={searchOpen} onOpenChange={setSearchOpen}>
              <SheetTrigger asChild>
                <button className="inline-flex size-9 items-center justify-center rounded-md text-fg-muted hover:bg-surface-2 md:hidden" aria-label="종목 검색">
                  <Search className="size-5" />
                </button>
              </SheetTrigger>
              <SheetContent side="top" title="종목 검색" className="min-h-[60vh] p-4 pt-14">
                <GlobalSearch autoFocus onNavigate={() => setSearchOpen(false)} />
              </SheetContent>
            </Sheet>
            <ThemeToggle />
          </div>
        </div>
      </div>
    </header>
  );
}

/** 모바일 하단 탭바 — 핵심 5개 메뉴 */
export function MobileTabBar() {
  const pathname = usePathname();
  const items = [NAV_ITEMS[0], NAV_ITEMS[1], NAV_ITEMS[3], NAV_ITEMS[7], NAV_ITEMS[8]];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden" aria-label="하단 메뉴">
      <ul className="grid grid-cols-5">
        {items.map((n) => {
          const on = isActive(pathname, n.href);
          return (
            <li key={n.href}>
              <Link href={n.href} aria-current={on ? "page" : undefined} className={cn("flex flex-col items-center gap-0.5 py-2 text-[10.5px]", on ? "text-fg" : "text-fg-subtle")}>
                <n.icon className={cn("size-5", on && "stroke-[2.25]")} />
                {n.label === "데일리 브리핑" ? "브리핑" : n.label === "종목 분석" ? "종목" : n.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
