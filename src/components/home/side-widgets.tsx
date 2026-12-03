"use client";

import Link from "next/link";
import { useState } from "react";
import type { Mover } from "@/lib/types";
import { marketService, stockService, newsService } from "@/lib/services";
import { useAsync } from "@/hooks/use-async";
import { useWatchlist } from "@/hooks/use-watchlist";
import { cn, fmtPriceBare, fmtTradingValue } from "@/lib/utils";
import { Change, EmptyState, ErrorState, ImpactBadge, Panel } from "@/components/common/primitives";
import { Segmented } from "@/components/ui/tabs";
import { SkeletonLines } from "@/components/ui/skeleton";

export function MoversPanel() {
  const [kind, setKind] = useState<"gainers" | "losers" | "value">("gainers");
  const { data, loading, error, reload } = useAsync(() => marketService.movers(kind), [kind]);
  return (
    <Panel
      title="국내 주요 종목"
      actions={
        <Segmented
          label="종목 구분"
          size="xs"
          value={kind}
          onChange={setKind}
          options={[
            { value: "gainers", label: "상승" },
            { value: "losers", label: "하락" },
            { value: "value", label: "거래대금" },
          ]}
        />
      }
      flush
    >
      {error ? <ErrorState error={error} onRetry={reload} /> : loading || !data ? <SkeletonLines lines={6} className="p-4" /> : <MoverTable rows={data.data} />}
    </Panel>
  );
}

function MoverTable({ rows }: { rows: Mover[] }) {
  return (
    <table className="w-full text-[13px]">
      <thead className="sr-only">
        <tr>
          <th>종목</th>
          <th>현재가</th>
          <th>등락률</th>
          <th>거래대금</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {rows.map((m, i) => (
          <tr key={m.ticker} className="hover:bg-surface-2">
            <td className="py-2 pl-4">
              <Link href={`/stocks/${m.ticker}/`} className="flex items-center gap-2">
                <span className="num w-3 text-2xs text-fg-subtle">{i + 1}</span>
                <span className="truncate font-medium text-fg">{m.name}</span>
              </Link>
            </td>
            <td className="num py-2 pl-2 text-right text-fg">{fmtPriceBare(m.price, m.currency)}</td>
            <td className="py-2 pl-3 pr-4 text-right sm:pr-0">
              <Change pct={m.changePct} showArrow={false} />
            </td>
            <td className="num hidden py-2 pr-4 text-right text-2xs text-fg-subtle sm:table-cell sm:pl-3">{fmtTradingValue(m.tradingValue, m.currency)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function LeadingSectors() {
  const { data, loading, error, reload } = useAsync(() => marketService.sectors("KR"), []);
  const sorted = data ? [...data.data].sort((a, b) => b.change1D - a.change1D) : [];
  const max = Math.max(...sorted.map((s) => Math.abs(s.change1D)), 1);
  return (
    <Panel title="시장 주도 섹터" en="Sector leaders" actions={<Link href="/market/#heatmap" className="text-xs text-accent hover:underline">히트맵</Link>}>
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading ? (
        <SkeletonLines lines={6} />
      ) : (
        <ul className="space-y-1.5">
          {sorted.slice(0, 4).concat(sorted.slice(-2)).map((s) => (
            <li key={s.id} className="grid grid-cols-[5.5rem_1fr_3.5rem] items-center gap-2 text-[12.5px]">
              <span className="truncate text-fg-muted">{s.name}</span>
              <span className="relative h-2">
                <span className="absolute left-1/2 top-0 h-full w-px bg-line-strong" />
                <span
                  className={cn("absolute top-0 h-full rounded-[1px]", s.change1D >= 0 ? "left-1/2 bg-up" : "right-1/2 bg-down")}
                  style={{ width: `${(Math.abs(s.change1D) / max) * 50}%` }}
                />
              </span>
              <Change pct={s.change1D} showArrow={false} className="justify-end text-xs" />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function PopularStocks() {
  const { data, loading, error, reload } = useAsync(() => stockService.popular(), []);
  return (
    <Panel title="인기 검색 종목" flush>
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading || !data ? (
        <SkeletonLines lines={5} className="p-4" />
      ) : (
        <ol className="grid grid-cols-2 gap-px bg-line">
          {data.data.map((s, i) => (
            <li key={s.ticker} className="bg-surface">
              <Link href={`/stocks/${s.ticker}/`} className="flex items-center gap-2 px-3 py-2 hover:bg-surface-2">
                <span className="num w-3 text-2xs text-fg-subtle">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-fg">{s.name}</span>
                <Change pct={s.changePct} showArrow={false} className="text-2xs" />
              </Link>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}

export function WatchlistIssues() {
  const wl = useWatchlist();
  const tickers = wl.allTickers;
  const { data, loading, error, reload } = useAsync(() => newsService.list({ tickers, limit: 4 }), [tickers.join(",")]);
  return (
    <Panel title="관심종목 주요 이슈" actions={<Link href="/watchlist/" className="text-xs text-accent hover:underline">관심종목</Link>}>
      {tickers.length === 0 ? (
        <EmptyState title="관심종목이 없습니다" description="종목 페이지에서 ☆ 버튼을 눌러 추가하면 관련 이슈를 모아 보여드립니다." className="py-6" />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading || !data ? (
        <SkeletonLines lines={5} />
      ) : data.data.length === 0 ? (
        <EmptyState title="최근 관련 이슈가 없습니다" className="py-6" />
      ) : (
        <ul className="space-y-3">
          {data.data.map((n) => (
            <li key={n.id}>
              <p className="text-[13px] font-medium leading-snug text-fg">{n.title}</p>
              <div className="mt-1 flex items-center gap-2">
                <ImpactBadge impact={n.impact} />
                <span className="truncate text-2xs text-fg-subtle">{n.impactNote}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
