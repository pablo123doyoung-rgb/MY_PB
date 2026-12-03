"use client";

import Link from "next/link";
import type { Indicator } from "@/lib/types";
import { marketService } from "@/lib/services";
import { useAsync } from "@/hooks/use-async";
import { changeTone, cn, fmtAsOf, fmtNum } from "@/lib/utils";
import { Change, ErrorState, MetaLine, Sparkline } from "@/components/common/primitives";
import { Skeleton } from "@/components/ui/skeleton";

const SESSION_LABEL = { open: "장중", closed: "마감", "24h": "24h" } as const;

export function IndicatorTile({ it, className }: { it: Indicator; className?: string }) {
  const tone = changeTone(it.changePct);
  return (
    <div className={cn("flex flex-col gap-1 bg-surface px-2.5 py-2.5 sm:gap-1.5 sm:px-3.5 sm:py-3", className)}>
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-[11.5px] font-medium text-fg-muted sm:text-[12.5px]" title={it.nameEn}>
          {it.name}
        </p>
        {it.session && it.session !== "24h" && (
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
      <p className="num hidden text-[10px] text-fg-subtle sm:block">
        <time dateTime={it.updatedAt}>{fmtAsOf(it.updatedAt, true)}</time> 기준
      </p>
    </div>
  );
}

export function IndicatorGrid() {
  const { data, loading, error, reload } = useAsync(() => marketService.coreIndicators(), []);
  return (
    <section aria-label="주요 시장 지표">
      <div className="overflow-hidden rounded-lg border border-line">
        {error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : (
          <div className="grid grid-cols-3 gap-px bg-line md:grid-cols-4 xl:grid-cols-6">
            {loading || !data
              ? Array.from({ length: 12 }).map((_, i) => (
                  <div key={i} className="space-y-2 bg-surface px-3.5 py-3">
                    <Skeleton className="h-3 w-16" />
                    <Skeleton className="h-5 w-24" />
                    <Skeleton className="h-3 w-12" />
                  </div>
                ))
              : data.data.map((it) => (
                  <Link key={it.id} href="/market/" className="group contents">
                    <IndicatorTile it={it} className="transition-colors group-hover:bg-surface-2" />
                  </Link>
                ))}
          </div>
        )}
      </div>
      {data && <MetaLine meta={data.meta} className="mt-2" />}
    </section>
  );
}
