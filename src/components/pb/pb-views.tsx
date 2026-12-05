"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, ExternalLink, Search } from "lucide-react";
import { useAsync } from "@/hooks/use-async";
import { cn, fmtDate } from "@/lib/utils";
import { EmptyState, ErrorState, Panel } from "@/components/common/primitives";
import { SkeletonLines } from "@/components/ui/skeleton";
import { PrivateQuote } from "./private-quote";
import { TradingViewWidget } from "@/components/common/tradingview";
import { quoteUrl } from "@/components/common/price-cell";
import { KR_SECTORS } from "@/lib/kr-universe";

export type Position = "accumulate" | "hold" | "reduce";
/** 증권사 리서치의 투자의견 표기(비중확대·중립·비중축소)를 따른다 */
export const POSITION_LABEL: Record<Position, string> = { accumulate: "비중확대", hold: "중립", reduce: "비중축소" };
export const POSITION_HINT: Record<Position, string> = {
  accumulate: "실적·업황·매크로가 우호적 — 비중을 늘려 볼 만한 구간",
  hold: "좋고 나쁜 신호가 섞임 — 보유는 유지하고 확인할 때",
  reduce: "실적 악화나 구조적 악재 — 비중을 줄여 볼 구간",
};
export const POSITION_ICON: Record<Position, string> = { accumulate: "▲", hold: "■", reduce: "▼" };
const CONF_LABEL = { high: "근거 충분", medium: "근거 보통", low: "근거 부족" } as const;

interface StockRow {
  ticker: string;
  name: string;
  sector: string;
  position: Position;
  previous: Position | null;
  headline: string;
  confidence: keyof typeof CONF_LABEL;
  date: string;
}
interface Sector {
  sector: string;
  position: Position;
  headline: string;
  comment: string;
  drivers: string[];
  risks: string[];
  leaders: string[];
  date: string;
  previous?: Position | null;
}

async function getJson<T>(url: string): Promise<T> {
  const r = await fetch(url, { cache: "no-store" });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

/** 투자의견 배지 — 화면에서 가장 먼저 눈에 들어와야 하는 정보라 색을 꽉 채운다 (한국식: 빨강=확대, 파랑=축소) */
export function PositionBadge({ p, size = "sm", className }: { p: Position; size?: "xs" | "sm" | "md" | "lg"; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-1 rounded-md font-bold tracking-[-0.01em]",
        size === "lg" ? "px-4 py-2 text-[18px]" : size === "md" ? "px-2.5 py-1 text-[13.5px]" : size === "sm" ? "min-w-[4.25rem] px-2 py-[3px] text-[12.5px]" : "px-1.5 py-px text-[11px]",
        p === "accumulate" ? "bg-up text-white" : p === "reduce" ? "bg-down text-white" : "bg-fg/10 text-fg",
        className,
      )}
    >
      <span aria-hidden className={size === "xs" ? "text-[8px]" : "text-[10px]"}>
        {POSITION_ICON[p]}
      </span>
      {POSITION_LABEL[p]}
    </span>
  );
}

export function Change({ prev, now, strong }: { prev: Position | null; now: Position; strong?: boolean }) {
  if (!prev || prev === now) return null;
  return (
    <span className={cn("inline-flex items-center gap-1 font-semibold", strong ? "text-[13px] text-fg" : "text-[11.5px] text-fg-muted")}>
      <span className="text-fg-subtle line-through decoration-fg-subtle/50">{POSITION_LABEL[prev]}</span>
      <ArrowRight className="size-3.5" aria-hidden />
      <span className={now === "accumulate" ? "text-up" : now === "reduce" ? "text-down" : "text-fg"}>{POSITION_LABEL[now]}</span>
    </span>
  );
}

/* ═══════════ 목록 ═══════════ */

export function PBList() {
  const { data, loading, error, reload } = useAsync(() => getJson<{ stocks: StockRow[]; sectors: Sector[] }>("/api/live/pb"), []);
  const [q, setQ] = useState("");
  const [only, setOnly] = useState<Position | "all" | "changed">("all");
  useEffect(() => {
    const sec = new URLSearchParams(window.location.search).get("sector");
    if (sec) setQ(sec); // 리포트의 섹터 줄에서 들어온 경우
  }, []);

  const grouped = useMemo(() => {
    if (!data) return [];
    const kw = q.trim().toLowerCase();
    const filtered = data.stocks.filter(
      (s) =>
        (!kw || s.name.toLowerCase().includes(kw) || s.ticker.includes(kw) || s.sector.toLowerCase().includes(kw)) &&
        (only === "all" || (only === "changed" ? s.previous && s.previous !== s.position : s.position === only)),
    );
    // 섹터 순서는 고정(반도체부터) — 매일 같은 자리에서 찾을 수 있게
    const order = Array.from(new Set([...KR_SECTORS, ...data.sectors.map((s) => s.sector), ...data.stocks.map((s) => s.sector)]));
    return order
      .map((sec) => ({ sector: data.sectors.find((s) => s.sector === sec) ?? null, name: sec, stocks: filtered.filter((s) => s.sector === sec) }))
      .filter((g) => g.stocks.length || (!kw && only === "all" && g.sector));
  }, [data, q, only]);

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading || !data) return <SkeletonLines lines={10} />;
  if (!data.stocks.length)
    return <EmptyState title="아직 투자의견이 없습니다" description="매일 아침 06시대에 공시·실적·뉴스·매크로를 바탕으로 새로 판단합니다." />;

  const count = (p: Position) => data.stocks.filter((s) => s.position === p).length;
  const isChanged = (s: StockRow) => Boolean(s.previous && s.previous !== s.position);
  const changed = data.stocks.filter(isChanged).length;
  const date = data.stocks.map((s) => s.date).sort().at(-1);
  // 오늘 아침에 바뀐 의견 — 가장 궁금한 정보라 맨 위에
  const rank = { accumulate: 2, hold: 1, reduce: 0 } as const;
  const todayChanges = data.stocks
    .filter((s) => s.date === date && isChanged(s))
    .sort((x, y) => Math.abs(rank[y.position] - rank[y.previous!]) - Math.abs(rank[x.position] - rank[x.previous!]));
  const sectorChanges = data.sectors.filter((s) => s.date === date && s.previous && s.previous !== s.position);

  const FILTERS: [Position, string][] = [
    ["accumulate", "border-up/50"],
    ["hold", "border-line-strong"],
    ["reduce", "border-down/50"],
  ];

  return (
    <div className="space-y-7">
      {(todayChanges.length > 0 || sectorChanges.length > 0) && (
        <section aria-label="오늘 바뀐 투자의견" className="rounded-xl border border-line-strong p-4 md:p-5">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-[17px] font-bold text-fg">오늘 바뀐 투자의견</h2>
            {date && <span className="text-xs text-fg-subtle">{fmtDate(date)} 아침</span>}
          </div>
          {sectorChanges.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2">
              {sectorChanges.map((s) => (
                <li key={s.sector}>
                  <button onClick={() => setQ(s.sector)} className="inline-flex items-center gap-2 rounded-full border border-line px-3 py-1.5 text-[13px] hover:bg-surface-2">
                    <b className="text-fg">{s.sector} 섹터</b>
                    <Change prev={s.previous ?? null} now={s.position} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {todayChanges.length > 0 && (
            <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {todayChanges.slice(0, 9).map((s) => (
                <li key={s.ticker}>
                  <Link href={`/pb/${s.ticker}`} className="block h-full rounded-lg bg-surface-2 p-3 hover:bg-surface-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-[15px] font-bold text-fg">{s.name}</p>
                        <p className="text-2xs text-fg-subtle">{s.sector}</p>
                      </div>
                      <PositionBadge p={s.position} />
                    </div>
                    <div className="mt-1.5">
                      <Change prev={s.previous} now={s.position} strong />
                    </div>
                    <p className="mt-1 line-clamp-2 text-[12.5px] leading-snug text-fg-muted">{s.headline}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {todayChanges.length > 9 && (
            <button onClick={() => setOnly("changed")} className="mt-3 text-xs font-semibold text-fg-muted hover:text-fg">
              바뀐 종목 {todayChanges.length}개 모두 보기
            </button>
          )}
        </section>
      )}

      <div className="space-y-3">
        <div className="grid grid-cols-3 gap-2" role="group" aria-label="투자의견별로 보기">
          {FILTERS.map(([p, border]) => (
            <button
              key={p}
              onClick={() => setOnly(only === p ? "all" : p)}
              aria-pressed={only === p}
              className={cn("rounded-lg border-2 px-3 py-2.5 text-left transition-colors", only === p ? border + " bg-surface-2" : "border-line hover:border-line-strong")}
            >
              <PositionBadge p={p} size="xs" />
              <p className="num mt-1 text-[22px] font-bold leading-none text-fg">
                {count(p)}
                <span className="ml-0.5 text-[12px] font-medium text-fg-subtle">종목</span>
              </p>
              <p className="mt-1 hidden text-[11.5px] leading-snug text-fg-subtle sm:block">{POSITION_HINT[p]}</p>
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["all", `전체 ${data.stocks.length}`],
                ["changed", `의견 바뀜 ${changed}`],
              ] as const
            ).map(([k, l]) => (
              <button
                key={k}
                onClick={() => setOnly(k)}
                aria-pressed={only === k}
                className={cn("rounded-full border px-3 py-1.5 text-xs", only === k ? "border-fg bg-fg font-semibold text-bg" : "border-line text-fg-muted hover:border-line-strong")}
              >
                {l}
              </button>
            ))}
          </div>
          <label className="relative block sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-fg-subtle" aria-hidden />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="종목·섹터 검색" className="h-9 w-full rounded-md border border-line-strong bg-surface pl-8 pr-3 text-sm" aria-label="종목·섹터 검색" />
          </label>
        </div>
        {date && <p className="text-2xs text-fg-subtle">최근 판단 {fmtDate(date)} 아침 · 새 공시·뉴스가 있는 섹터는 매일 아침 다시 판단하고, 나머지는 직전 의견을 유지합니다</p>}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {grouped.map((g) => (
          <section key={g.name} className="min-w-0 rounded-lg border border-line bg-surface" aria-label={g.name}>
            <header className="border-b border-line px-4 py-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[16px] font-bold text-fg">{g.name}</h2>
                {g.sector && <PositionBadge p={g.sector.position} size="md" />}
              </div>
              {g.sector && (
                <>
                  <p className="mt-1.5 text-[13.5px] font-semibold leading-snug text-fg">{g.sector.headline}</p>
                  <p className="mt-1 line-clamp-3 text-[12.5px] leading-relaxed text-fg-muted">{g.sector.comment}</p>
                </>
              )}
            </header>
            <ul className="divide-y divide-line">
              {g.stocks.map((s) => (
                <li key={s.ticker}>
                  <Link href={`/pb/${s.ticker}`} className="flex items-start gap-3 px-4 py-2.5 hover:bg-surface-2">
                    <PositionBadge p={s.position} className="mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <p className="text-[14px] font-semibold text-fg">{s.name}</p>
                        <p className="num text-2xs text-fg-subtle">{s.ticker}</p>
                        <Change prev={s.previous} now={s.position} />
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[12.5px] leading-snug text-fg-muted">{s.headline}</p>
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

/* ═══════════ 상세 ═══════════ */

interface Fin {
  currency?: "USD";
  period: string;
  basis: string;
  revenueQ: number | null;
  revenueYoY: number | null;
  opQ: number | null;
  opYoY: number | null;
  opMargin: number | null;
  netQ: number | null;
  revenueCum: number | null;
  opCum: number | null;
  opCumYoY: number | null;
  debtRatio: number | null;
}
interface Detail {
  meta: { ticker: string; name: string; nameEn?: string; sector: string; market?: string; common?: string | null; desc?: string | null; core?: boolean } | null;
  latest: {
    date: string;
    position: Position;
    previous: Position | null;
    headline: string;
    reasons: { kind: string; text: string }[];
    risks: string[];
    checkpoints: string[];
    invalidation: string;
    confidence: keyof typeof CONF_LABEL;
  } | null;
  history: { date: string; position: Position; headline: string }[];
  fin: Fin | null;
  filings: { title: string; filed_at: string; url: string | null }[];
  news: { headline: string; comment: string; impact: string; url: string | null; picked_at: string }[];
  sector: Sector | null;
}

/** 억원 → 읽기 쉬운 금액 (1조 이상은 조, 소수 1자리) */
const won = (v: number | null) => {
  if (v === null) return "–";
  const a = Math.abs(v);
  if (a >= 10_000) return `${(v / 10_000).toLocaleString("ko-KR", { maximumFractionDigits: a >= 100_000 ? 1 : 2 })}조`;
  return `${v.toLocaleString("ko-KR")}억`;
};
const pctTxt = (v: number | null) => (v === null ? "–" : `${v > 0 ? "+" : ""}${v}%`);
/** 백만 달러 → $35.1B / $820M */
const usd = (v: number | null) => (v === null ? "–" : Math.abs(v) >= 1000 ? `$${(v / 1000).toFixed(1)}B` : `$${Math.round(v)}M`);
const MARKET_NAME: Record<string, string> = { KOSPI: "코스피", KOSDAQ: "코스닥", ETF: "국내 ETF", NASDAQ: "나스닥", US_ETF: "미국 ETF" };

export function PBDetail({ ticker }: { ticker: string }) {
  const { data, loading, error, reload } = useAsync(() => getJson<Detail>(`/api/live/pb/${ticker}`), [ticker]);
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading || !data) return <SkeletonLines lines={12} />;
  const { meta, latest: l, fin } = data;
  const isUS = meta?.market === "NASDAQ" || meta?.market === "US_ETF";
  const isEtf = meta?.market === "ETF" || meta?.market === "US_ETF";
  const backTab = meta?.core ? "core" : meta?.market === "NASDAQ" ? "nasdaq" : isEtf ? "etf" : "kospi";
  const money = (v: number | null) => (fin?.currency === "USD" ? usd(v) : won(v));

  return (
    <div className="space-y-5">
      <Link href={`/pb/?tab=${backTab}`} className="inline-flex items-center gap-1 text-xs text-fg-muted hover:text-fg">
        <ArrowLeft className="size-3.5" aria-hidden /> 투자의견 목록
      </Link>

      <section className="rounded-lg border border-line bg-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs text-fg-subtle">
              {MARKET_NAME[meta?.market ?? "KOSPI"] ?? ""} · {meta?.sector} · <span className="num">{ticker}</span>
            </p>
            <h1 className="mt-0.5 text-2xl font-bold tracking-[-0.02em] text-fg">{meta?.name ?? ticker}</h1>
            {meta?.nameEn && <p className="text-xs text-fg-subtle">{meta.nameEn}</p>}
            {meta?.desc && <p className="mt-1 text-[13px] text-fg-muted">{meta.desc}</p>}
            <a href={isUS ? quoteUrl(ticker, "US") : quoteUrl(ticker, "KR")} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-fg-muted hover:text-fg hover:underline">
              현재가·차트 보기 <ExternalLink className="size-3" aria-hidden />
            </a>
            {!isUS && <PrivateQuote ticker={ticker} />}
          </div>
          {l && (
            <div className="text-right">
              <p className="mb-1 text-2xs font-semibold text-fg-subtle">MY PB 투자의견</p>
              <PositionBadge p={l.position} size="lg" />
              {l.previous && l.previous !== l.position && (
                <div className="mt-1.5">
                  <Change prev={l.previous} now={l.position} strong />
                </div>
              )}
              <p className="mt-1 text-2xs text-fg-subtle">
                {fmtDate(l.date)} 아침 · {CONF_LABEL[l.confidence]}
              </p>
            </div>
          )}
        </div>
        {l ? (
          <p className="mt-4 text-[17px] font-semibold leading-snug text-fg">{l.headline}</p>
        ) : (
          <p className="mt-4 text-sm text-fg-muted">
            {meta?.common ? (
              <>
                우선주는 보통주 의견을 함께 참고하세요.{" "}
                <Link href={`/pb/${meta.common}`} className="font-semibold text-fg underline">
                  보통주 투자의견 보기
                </Link>
              </>
            ) : (
              "아직 이 종목의 투자의견이 없습니다. 새 공시·기사가 있거나 일주일마다 아침에 판단합니다."
            )}
          </p>
        )}
      </section>

      {l && (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <Panel title="판단 근거" en="Why">
            <ol className="space-y-3">
              {l.reasons.map((r, i) => (
                <li key={i} className="flex gap-3">
                  <span className="mt-0.5 shrink-0 rounded-sm bg-accent/10 px-1.5 py-0.5 text-2xs font-semibold text-accent">{r.kind}</span>
                  <p className="text-[13.5px] leading-relaxed text-fg">{r.text}</p>
                </li>
              ))}
            </ol>
          </Panel>
          <div className="space-y-4">
            <Panel title="리스크" en="Risks">
              <ul className="list-disc space-y-1 pl-4 text-[13px] text-fg-muted">
                {l.risks.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </Panel>
            <Panel title="다음에 확인할 것" en="Checkpoints">
              <ul className="list-disc space-y-1 pl-4 text-[13px] text-fg-muted">
                {l.checkpoints.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
              {l.invalidation && (
                <p className="mt-3 rounded-md bg-surface-2 p-2.5 text-[12.5px] leading-relaxed text-fg-muted">
                  <b className="text-fg">판단이 바뀌는 조건</b> · {l.invalidation}
                </p>
              )}
            </Panel>
          </div>
        </div>
      )}

      {isUS && (
        <div className="overflow-hidden rounded-lg border border-line">
          <TradingViewWidget
            kind="symbol-overview"
            height={320}
            config={{
              symbols: [[meta?.market === "NASDAQ" ? `NASDAQ:${ticker}` : ticker, `${meta?.market === "NASDAQ" ? `NASDAQ:${ticker}` : ticker}|1D`]],
              chartOnly: false,
              width: "100%",
              height: 320,
              showVolume: false,
              scalePosition: "right",
              scaleMode: "Normal",
              chartType: "area",
              dateRanges: ["1d|1", "1m|30", "3m|60", "12m|1D", "60m|1W"],
              lineWidth: 2,
            }}
          />
        </div>
      )}

      {fin && (
        <Panel title="최근 실적" en={`${fin.period} · ${fin.basis}`}>
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-md bg-line text-center sm:grid-cols-4">
            {[
              ["분기 매출", money(fin.revenueQ), `전년 같은 분기 ${pctTxt(fin.revenueYoY)}`],
              ["분기 영업이익", money(fin.opQ), `전년 같은 분기 ${pctTxt(fin.opYoY)}`],
              ["영업이익률", fin.opMargin === null ? "–" : `${fin.opMargin}%`, `분기 순이익 ${money(fin.netQ)}`],
              ...(fin.currency === "USD" ? [] : [["부채비율", fin.debtRatio === null ? "–" : `${fin.debtRatio}%`, `누적 영업이익 ${pctTxt(fin.opCumYoY)}`]]),
            ].map(([k, v, s]) => (
              <div key={k} className="bg-surface px-3 py-3">
                <p className="text-2xs text-fg-subtle">{k}</p>
                <p className="num mt-1 text-[17px] font-semibold text-fg">{v}</p>
                <p className="num mt-0.5 text-2xs text-fg-muted">{s}</p>
              </div>
            ))}
          </div>
        </Panel>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {data.sector && (
          <Panel title={`${data.sector.sector} 섹터 관점`} en="Sector">
            <div className="flex items-center gap-2">
              <PositionBadge p={data.sector.position} />
              <p className="text-[13.5px] font-medium text-fg">{data.sector.headline}</p>
            </div>
            <p className="mt-2 text-[13px] leading-relaxed text-fg-muted">{data.sector.comment}</p>
            {data.sector.drivers.length > 0 && (
              <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[12.5px] text-fg-muted">
                {data.sector.drivers.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            )}
          </Panel>
        )}
        <Panel title="관련 뉴스 PB 코멘트" en="News">
          {data.news.length ? (
            <ul className="space-y-3">
              {data.news.map((n, i) => (
                <li key={i}>
                  <p className="text-[13px] font-medium text-fg">{n.headline}</p>
                  <p className="mt-0.5 text-[12.5px] leading-relaxed text-fg-muted">{n.comment}</p>
                  {n.url && (
                    <a href={n.url} target="_blank" rel="noreferrer" className="mt-0.5 inline-flex items-center gap-1 text-2xs text-accent hover:underline">
                      원문 <ExternalLink className="size-3" />
                    </a>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[13px] text-fg-muted">최근 7일 안에 이 종목을 다룬 주요 기사가 없습니다.</p>
          )}
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="최근 공시" en="Filings">
          {data.filings.length ? (
            <ul className="divide-y divide-line">
              {data.filings.map((f, i) => (
                <li key={i} className="flex items-baseline justify-between gap-3 py-2">
                  {f.url ? (
                    <a href={f.url} target="_blank" rel="noreferrer" className="text-[13px] text-fg hover:text-accent">
                      {f.title}
                    </a>
                  ) : (
                    <span className="text-[13px] text-fg">{f.title}</span>
                  )}
                  <span className="num shrink-0 text-2xs text-fg-subtle">{String(f.filed_at).slice(0, 10)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[13px] text-fg-muted">최근 수집된 공시가 없습니다.</p>
          )}
        </Panel>
        <Panel title="포지션 이력" en="History">
          <ul className="divide-y divide-line">
            {data.history.map((h, i) => (
              <li key={i} className="flex items-start gap-3 py-2">
                <span className="num w-20 shrink-0 text-2xs text-fg-subtle">{h.date}</span>
                <PositionBadge p={h.position} />
                <p className="min-w-0 text-[12.5px] text-fg-muted">{h.headline}</p>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      <p className="text-2xs leading-relaxed text-fg-subtle">
        PB 포지션은 공개 데이터(공시·실적·뉴스·매크로)를 바탕으로 AI가 매일 작성한 참고 의견입니다. 개인의 투자 성향·자금 상황을 고려한 권유가 아니며 수익을 보장하지 않습니다.
      </p>
    </div>
  );
}
