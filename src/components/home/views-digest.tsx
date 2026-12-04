"use client";

import Link from "next/link";
import { useAsync } from "@/hooks/use-async";
import { Change, PositionBadge, type Position } from "@/components/pb/pb-views";

interface Row {
  ticker: string;
  name: string;
  sector: string;
  position: Position;
  previous: Position | null;
  headline: string;
  date: string;
}
interface Sec {
  sector: string;
  position: Position;
  previous?: Position | null;
  date: string;
}

/** 홈: 오늘 아침 투자의견이 바뀐 섹터·종목 (없으면 그리지 않음) */
export function ViewsDigest() {
  const { data } = useAsync(async () => {
    const r = await fetch("/api/live/pb", { cache: "no-store" });
    return r.ok ? ((await r.json()) as { stocks: Row[]; sectors: Sec[] }) : null;
  }, []);
  if (!data?.stocks.length) return null;
  const date = data.stocks.map((s) => s.date).sort().at(-1);
  const rank = { accumulate: 2, hold: 1, reduce: 0 } as const;
  const changes = data.stocks
    .filter((s) => s.date === date && s.previous && s.previous !== s.position)
    .sort((x, y) => Math.abs(rank[y.position] - rank[y.previous!]) - Math.abs(rank[x.position] - rank[x.previous!]));
  const secChanges = data.sectors.filter((s) => s.date === date && s.previous && s.previous !== s.position);
  if (!changes.length && !secChanges.length) return null;

  return (
    <section aria-label="오늘 바뀐 투자의견">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-[17px] font-bold text-fg">오늘 바뀐 투자의견</h2>
        <Link href="/pb/" className="text-xs text-fg-muted hover:text-fg">
          투자의견 전체
        </Link>
      </div>
      {secChanges.length > 0 && (
        <div className="mb-2.5 flex flex-wrap gap-2">
          {secChanges.map((s) => (
            <Link key={s.sector} href={`/pb/?sector=${encodeURIComponent(s.sector)}`} className="inline-flex items-center gap-2 rounded-full border border-line px-3 py-1.5 text-[13px] hover:bg-surface-2">
              <b className="text-fg">{s.sector} 섹터</b>
              <Change prev={s.previous ?? null} now={s.position} />
            </Link>
          ))}
        </div>
      )}
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {changes.slice(0, 6).map((s) => (
          <li key={s.ticker}>
            <Link href={`/pb/${s.ticker}`} className="flex h-full items-start gap-3 rounded-lg border border-line p-3 hover:bg-surface-2">
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  <p className="truncate text-[15px] font-bold text-fg">{s.name}</p>
                  <p className="shrink-0 text-2xs text-fg-subtle">{s.sector}</p>
                </div>
                <div className="mt-1">
                  <Change prev={s.previous} now={s.position} strong />
                </div>
                <p className="mt-1 line-clamp-2 text-[12.5px] leading-snug text-fg-muted">{s.headline}</p>
              </div>
              <PositionBadge p={s.position} />
            </Link>
          </li>
        ))}
      </ul>
      {changes.length > 6 && (
        <Link href="/pb/" className="mt-2 inline-block text-xs font-semibold text-fg-muted hover:text-fg">
          바뀐 종목 {changes.length}개 모두 보기
        </Link>
      )}
    </section>
  );
}
