"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import type { StockSummary } from "@/lib/types";
import { stockService } from "@/lib/services";
import { useAsync } from "@/hooks/use-async";
import { cn, fmtMarketCap, fmtPriceBare } from "@/lib/utils";
import { Change, EmptyState, ErrorState, MetaLine } from "@/components/common/primitives";
import { StancePill } from "@/components/common/stance";
import { WatchButton } from "@/components/common/actions";
import { Segmented } from "@/components/ui/tabs";
import { SkeletonLines } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";

export function StockSearch() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const q0 = params.get("q") ?? "";
  const [q, setQ] = useState(q0);
  const [country, setCountry] = useState<"all" | "KR" | "US">("all");
  const [sector, setSector] = useState("전체");
  useEffect(() => setQ(q0), [q0]);

  const all = useAsync(() => stockService.list(), []);
  const searched = useAsync(() => (q0 ? stockService.search(q0, 50) : Promise.resolve(null)), [q0]);
  const stances = useAsync(() => stockService.stances(all.data?.data.map((s) => s.ticker) ?? []), [all.data]);

  const base: StockSummary[] = q0 ? searched.data ?? [] : all.data?.data ?? [];
  const sectors = useMemo(() => ["전체", ...Array.from(new Set((all.data?.data ?? []).map((s) => s.sector)))], [all.data]);
  const list = base.filter((s) => (country === "all" || s.country === country) && (sector === "전체" || s.sector === sector));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(q.trim() ? `${pathname}?q=${encodeURIComponent(q.trim())}` : pathname);
  };

  return (
    <div className="space-y-5">
      <form onSubmit={submit} className="relative max-w-2xl" role="search">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-fg-subtle" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="종목명, 영문명 또는 티커를 입력하세요 (예: 하이닉스, Tesla, 005380)"
          aria-label="종목 검색"
          className="h-12 w-full rounded-lg border border-line-strong bg-surface pl-12 pr-24 text-[15px] focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
        />
        <button type="submit" className="absolute right-1.5 top-1.5 h-9 rounded-md bg-navy px-4 text-sm font-medium text-navy-fg dark:bg-accent dark:text-accent-fg">
          검색
        </button>
      </form>

      <div className="flex flex-wrap items-center gap-3">
        <Segmented label="국가" value={country} onChange={setCountry} options={[{ value: "all", label: "전체" }, { value: "KR", label: "국내" }, { value: "US", label: "미국" }]} />
        <div className="flex gap-1 overflow-x-auto scrollbar-none">
          {sectors.map((s) => (
            <button key={s} onClick={() => setSector(s)} aria-pressed={sector === s} className={cn("shrink-0 rounded-sm px-2 py-1 text-xs", sector === s ? "bg-fg text-bg" : "text-fg-muted hover:bg-surface-2")}>
              {s}
            </button>
          ))}
        </div>
      </div>

      {q0 && (
        <p className="text-sm text-fg-muted">
          ‘<span className="font-semibold text-fg">{q0}</span>’ 검색 결과 <span className="num font-semibold text-fg">{searched.loading ? "…" : list.length}</span>건
          <Link href={pathname} className="ml-2 text-xs text-accent hover:underline">
            검색 초기화
          </Link>
        </p>
      )}

      {all.error || searched.error ? (
        <ErrorState error={all.error ?? searched.error} onRetry={() => (all.reload(), searched.reload())} className="rounded-lg border border-line" />
      ) : all.loading || searched.loading ? (
        <SkeletonLines lines={10} />
      ) : list.length === 0 ? (
        <EmptyState
          className="rounded-lg border border-dashed border-line-strong"
          title={q0 ? `‘${q0}’와 일치하는 종목이 없습니다` : "조건에 맞는 종목이 없습니다"}
          description="종목명(한글·영문)이나 티커를 다시 확인해 보세요. 현재 프로토타입은 국내외 대표 종목 18개를 제공합니다."
          action={
            <div className="flex flex-wrap justify-center gap-1.5">
              {["삼성전자", "SK하이닉스", "엔비디아", "테슬라"].map((x) => (
                <Link key={x} href={`${pathname}?q=${encodeURIComponent(x)}`} className="rounded-sm border border-line px-2 py-1 text-xs text-fg-muted hover:border-accent hover:text-accent">
                  {x}
                </Link>
              ))}
            </div>
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line">
          <table className="w-full min-w-[720px] text-[13.5px]">
            <thead className="bg-surface-2 text-left text-2xs text-fg-subtle">
              <tr>
                <th className="w-8 px-3 py-2.5" />
                <th className="py-2.5 font-medium">종목</th>
                <th className="py-2.5 font-medium">시장·업종</th>
                <th className="py-2.5 text-right font-medium">현재가</th>
                <th className="py-2.5 text-right font-medium">등락률</th>
                <th className="py-2.5 text-right font-medium">시가총액</th>
                <th className="px-4 py-2.5 font-medium">AI 스탠스</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {list.map((s) => (
                <tr key={s.ticker} className="cursor-pointer hover:bg-surface-2" onClick={() => router.push(`/stocks/${s.ticker}/`)}>
                  <td className="px-3 py-2.5">
                    <WatchButton ticker={s.ticker} name={s.name} variant="icon" />
                  </td>
                  <td className="py-2.5">
                    <Link href={`/stocks/${s.ticker}/`} className="font-medium text-fg hover:text-accent" onClick={(e) => e.stopPropagation()}>
                      {s.name}
                    </Link>
                    <span className="num ml-2 text-2xs text-fg-subtle">{s.ticker}</span>
                  </td>
                  <td className="py-2.5 text-xs text-fg-muted">
                    <Badge tone={s.country === "KR" ? "neutral" : "accent"} className="mr-1.5">
                      {s.market}
                    </Badge>
                    {s.sector}
                  </td>
                  <td className="num py-2.5 text-right text-fg">{fmtPriceBare(s.price, s.currency)}</td>
                  <td className="py-2.5 text-right">
                    <Change pct={s.changePct} />
                  </td>
                  <td className="num py-2.5 text-right text-xs text-fg-muted">{fmtMarketCap(s.marketCap, s.currency)}</td>
                  <td className="px-4 py-2.5">
                    <StancePill stance={stances.data?.[s.ticker]} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {all.data && <MetaLine meta={all.data.meta} />}
    </div>
  );
}
