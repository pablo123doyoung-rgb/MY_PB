"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { useAsync } from "@/hooks/use-async";
import { cn, fmtDate } from "@/lib/utils";
import { EmptyState, ErrorState } from "@/components/common/primitives";
import { SkeletonLines } from "@/components/ui/skeleton";
import { Change, PBList, POSITION_HINT, PositionBadge, type Position } from "./pb-views";

interface Row {
  ticker: string;
  name: string;
  sector: string;
  market: string;
  position: Position;
  previous: Position | null;
  headline: string;
  date: string;
  core: boolean;
}

const TABS = [
  ["core", "주요 126종목"],
  ["kospi", "코스피 전체"],
  ["nasdaq", "나스닥100"],
  ["etf", "ETF"],
] as const;
type Tab = (typeof TABS)[number][0];

export function PBTabs() {
  const [tab, setTab] = useState<Tab>("core");
  const [q, setQ] = useState("");
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const t = p.get("tab") as Tab | null;
    if (t && TABS.some(([k]) => k === t)) setTab(t);
    if (p.get("q")) setQ(p.get("q")!);
  }, []);
  const pick = (t: Tab) => {
    setTab(t);
    const u = new URL(window.location.href);
    u.searchParams.set("tab", t);
    window.history.replaceState(null, "", u);
  };
  return (
    <div>
      <div role="tablist" aria-label="투자의견 범위" className="mb-5 flex gap-5 overflow-x-auto scrollbar-none border-b border-line">
        {TABS.map(([k, t]) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            onClick={() => pick(k)}
            className={cn("-mb-px shrink-0 border-b-2 py-2 text-[14.5px] font-semibold", tab === k ? "border-fg text-fg" : "border-transparent text-fg-subtle hover:text-fg")}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === "core" ? <PBList /> : <ViewsList key={tab} market={tab === "kospi" ? "KOSPI" : tab === "nasdaq" ? "NASDAQ" : "ETF"} initialQ={q} />}
    </div>
  );
}

const NOTE: Record<string, string> = {
  KOSPI: "코스피 상장 전 종목입니다. 핵심 126종목은 섹터 담당이 매일 아침, 나머지는 공시·기사 같은 새 재료가 있을 때와 일주일마다 다시 판단합니다.",
  NASDAQ: "나스닥100 종목입니다. 미국 공시(SEC) 실적과 해외 기사, 오늘의 하우스 뷰를 바탕으로 판단합니다.",
  ETF: "국내 주요 ETF(순자산 상위)와 미국 대표 ETF입니다. 따라가는 지수·섹터에 대한 하우스 뷰로 판단합니다.",
};

function ViewsList({ market, initialQ }: { market: "KOSPI" | "NASDAQ" | "ETF"; initialQ: string }) {
  const { data, loading, error, reload } = useAsync(async () => {
    const r = await fetch(`/api/live/views?market=${market}`, { cache: "no-store" });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return (await r.json()) as { rows: Row[] };
  }, [market]);
  const [q, setQ] = useState(initialQ);
  const [only, setOnly] = useState<Position | "all" | "changed">("all");

  const groups = useMemo(() => {
    const kw = q.trim().toLowerCase();
    const rows = (data?.rows ?? []).filter(
      (r) =>
        (!kw || r.name.toLowerCase().includes(kw) || r.ticker.toLowerCase().includes(kw) || r.sector.toLowerCase().includes(kw)) &&
        (only === "all" || (only === "changed" ? r.previous && r.previous !== r.position : r.position === only)),
    );
    const by = new Map<string, Row[]>();
    for (const r of rows) by.set(r.sector, [...(by.get(r.sector) ?? []), r]);
    const rank = { accumulate: 0, hold: 1, reduce: 2 } as const;
    return [...by.entries()]
      .map(([sector, list]) => ({ sector, list: list.sort((a, b) => rank[a.position] - rank[b.position] || a.name.localeCompare(b.name, "ko")) }))
      .sort((a, b) => b.list.length - a.list.length);
  }, [data, q, only]);

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading || !data) return <SkeletonLines lines={10} />;
  if (!data.rows.length)
    return <EmptyState title="아직 투자의견이 준비되지 않았어요" description="종목 목록과 재무를 모은 뒤 다음 날 아침부터 의견이 채워집니다. 그전에도 위 검색창에서 종목을 찾아 볼 수 있어요." />;

  const count = (p: Position) => data.rows.filter((r) => r.position === p).length;
  const date = data.rows.map((r) => r.date).sort().at(-1);
  const total = groups.reduce((a, g) => a + g.list.length, 0);

  return (
    <div className="space-y-5">
      <p className="text-[13px] leading-relaxed text-fg-muted">{NOTE[market]}</p>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="투자의견별로 보기">
        {(["accumulate", "hold", "reduce"] as Position[]).map((p) => (
          <button
            key={p}
            onClick={() => setOnly(only === p ? "all" : p)}
            aria-pressed={only === p}
            className={cn("rounded-lg border-2 px-3 py-2.5 text-left", only === p ? (p === "accumulate" ? "border-up/50" : p === "reduce" ? "border-down/50" : "border-line-strong") + " bg-surface-2" : "border-line hover:border-line-strong")}
          >
            <PositionBadge p={p} size="xs" />
            <p className="num mt-1 text-[22px] font-bold leading-none text-fg">
              {count(p)}
              <span className="ml-0.5 text-[12px] font-medium text-fg-subtle">개</span>
            </p>
            <p className="mt-1 hidden text-[11.5px] leading-snug text-fg-subtle sm:block">{POSITION_HINT[p]}</p>
          </button>
        ))}
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["all", `전체 ${data.rows.length}`],
              ["changed", "의견 바뀜"],
            ] as const
          ).map(([k, l]) => (
            <button key={k} onClick={() => setOnly(k)} aria-pressed={only === k} className={cn("rounded-full border px-3 py-1.5 text-xs", only === k ? "border-fg bg-fg font-semibold text-bg" : "border-line text-fg-muted hover:border-line-strong")}>
              {l}
            </button>
          ))}
        </div>
        <label className="relative block sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-fg-subtle" aria-hidden />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="종목·섹터 검색" className="h-9 w-full rounded-md border border-line-strong bg-surface pl-8 pr-3 text-sm" aria-label="종목·섹터 검색" />
        </label>
      </div>
      {date && <p className="text-2xs text-fg-subtle">최근 판단 {fmtDate(date)} 아침 · {total}개 표시</p>}

      <div className="space-y-4">
        {groups.map((g) => (
          <section key={g.sector} aria-label={g.sector} className="rounded-lg border border-line">
            <h2 className="border-b border-line bg-surface-2 px-4 py-2 text-[14px] font-bold text-fg">
              {g.sector} <span className="num text-xs font-medium text-fg-subtle">{g.list.length}</span>
            </h2>
            <ul className="divide-y divide-line">
              {g.list.map((r) => (
                <li key={r.ticker}>
                  <Link href={`/pb/${r.ticker}`} className="flex items-start gap-3 px-4 py-2.5 hover:bg-surface-2">
                    <PositionBadge p={r.position} className="mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <p className="text-[14px] font-semibold text-fg">{r.name}</p>
                        <p className="num text-2xs text-fg-subtle">{r.ticker}</p>
                        {r.core && <span className="text-2xs font-semibold text-accent">핵심</span>}
                        <Change prev={r.previous} now={r.position} />
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[12.5px] leading-snug text-fg-muted">{r.headline}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
