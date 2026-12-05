"use client";

import Link from "next/link";
import type { Indicator } from "@/lib/types";
import { marketService } from "@/lib/services";
import { useAsync } from "@/hooks/use-async";
import { changeTone, cn, fmtAsOf, fmtNum, lagDays, newestOf, STALE_LAG_DAYS } from "@/lib/utils";
import { Change, ErrorState, MetaLine, Sparkline } from "@/components/common/primitives";
import { Skeleton } from "@/components/ui/skeleton";

const SESSION_LABEL = { open: "장중", closed: "마감", "24h": "24h" } as const;

export function IndicatorTile({ it, className, lag = 0 }: { it: Indicator; className?: string; lag?: number }) {
  const tone = changeTone(it.changePct);
  // 다른 지표보다 기준일이 많이 늦은 것(주간 발표 등)은 '마감' 대신 '지연'으로, 기준일을 항상 보이게
  const stale = lag > STALE_LAG_DAYS;
  return (
    <div className={cn("flex flex-col gap-1 bg-surface px-2.5 py-2.5 sm:gap-1.5 sm:px-3.5 sm:py-3", className)}>
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-[11.5px] font-medium text-fg-muted sm:text-[12.5px]" title={it.nameEn}>
          {it.name}
        </p>
        {stale ? (
          <span className="shrink-0 rounded-sm bg-warn/15 px-1 text-[10px] font-medium text-warn" title="다른 지표보다 발표가 늦은 지표입니다">
            지연
          </span>
        ) : it.session && it.session !== "24h" && (
          <span className={cn("shrink-0 text-[10px]", it.session === "open" ? "text-ok" : "text-fg-subtle")}>
            {it.session === "open" && <span className="mr-1 inline-block size-1.5 rounded-full bg-ok align-middle" />}
            {SESSION_LABEL[it.session]}
          </span>
        )}
      </div>
      <div className="flex items-end justify-between gap-2">
        <div className="min-w-0">
          <p className="num truncate text-[15px] font-semibold leading-tight text-fg sm:text-[19px]">
            {it.unit === "$" && <span className="mr-0.5 text-sm text-fg-subtle">$</span>}
            {fmtNum(it.value, it.decimals)}
            {it.unit === "%" && <span className="ml-0.5 text-sm text-fg-subtle">%</span>}
          </p>
          {it.changeUnit === "bp" ? <Change value={it.change} unit="bp" className="text-xs" /> : <Change pct={it.changePct} className="text-xs" />}
        </div>
        <Sparkline data={it.spark} tone={tone} width={64} height={26} className="hidden shrink-0 min-[480px]:block" />
      </div>
      <p className={cn("num text-[10px]", stale ? "block text-warn" : "hidden text-fg-subtle sm:block")}>
        <time dateTime={it.updatedAt}>{fmtAsOf(it.updatedAt, true)}</time> 기준
      </p>
    </div>
  );
}

/** 홈에는 핵심 8개만 (전체는 마켓 화면) */
const HOME_IDS = ["kospi", "kosdaq", "usdkrw", "us10y", "us2y", "kr3y", "wti", "usdjpy"];
/** 홈 대체 후보 — 홈 지표가 지연되면 이 순서로 채움 */
const HOME_SPARE = ["us10yreal", "kr10y", "us2s10s", "brent"];
function pickHome<T extends { id: string; updatedAt: string }>(list: T[]) {
  const newest = newestOf(list);
  const fresh = (x: T) => lagDays(x.updatedAt, newest) <= STALE_LAG_DAYS;
  const picked = HOME_IDS.map((id) => list.find((x) => x.id === id)).filter((x): x is T => Boolean(x));
  if (picked.length < 4) return list.slice(0, 8);
  // 아침 첫 화면에는 오래된 숫자를 두지 않는다: 지연된 지표는 최신 대체 지표로 바꿈
  const spares = HOME_SPARE.map((id) => list.find((x) => x.id === id)).filter((x): x is T => Boolean(x) && fresh(x as T) && !picked.includes(x as T));
  return picked.map((x) => (fresh(x) ? x : (spares.shift() ?? x)));
}

export function IndicatorGrid({ all = false }: { all?: boolean }) {
  const { data, loading, error, reload } = useAsync(() => marketService.coreIndicators(), []);
  // 실데이터를 못 받았을 때 예시 숫자를 보여 주지 않는다
  if (data?.meta.isDemo) return <ErrorState error={new Error("지표를 불러오지 못했습니다")} onRetry={reload} />;
  return (
    <section aria-label="주요 시장 지표">
      <div className="overflow-hidden rounded-lg border border-line">
        {error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : (
          <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
            {loading || !data
              ? Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="space-y-2 bg-surface px-3.5 py-3">
                    <Skeleton className="h-3 w-16" />
                    <Skeleton className="h-5 w-24" />
                    <Skeleton className="h-3 w-12" />
                  </div>
                ))
              : (all ? data.data : pickHome(data.data)).map((it) => (
                  <Link key={it.id} href="/market/" className="group contents">
                    <IndicatorTile it={it} lag={lagDays(it.updatedAt, newestOf(data.data))} className="transition-colors group-hover:bg-surface-2" />
                  </Link>
                ))}
          </div>
        )}
      </div>
      {data && <MetaLine meta={data.meta} className="mt-2" />}
    </section>
  );
}
