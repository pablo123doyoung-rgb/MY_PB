"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAsync } from "@/hooks/use-async";
import { cn, fmtDateLong } from "@/lib/utils";
import { squarify } from "@/lib/treemap";
import { EmptyState, ErrorState } from "@/components/common/primitives";
import { SkeletonLines } from "@/components/ui/skeleton";
import { TradingViewWidget } from "@/components/common/tradingview";
import { POSITION_LABEL, PositionBadge, type Position } from "@/components/pb/pb-views";

interface MapStock {
  ticker: string;
  name: string;
  position: Position;
  previous: Position | null;
  confidence: "high" | "medium" | "low";
  headline: string;
  revenueQ: number | null;
  opQ: number | null;
  opYoY: number | null;
  revenueYoY: number | null;
  opMargin: number | null;
  period: string | null;
}
interface MapSector {
  sector: string;
  position: Position | null;
  headline: string | null;
  stocks: MapStock[];
}

type SizeBy = "revenue" | "op" | "cap" | "equal";
type ColorBy = "position" | "opYoY" | "pct";
interface Px {
  date: string;
  close: number;
  pct: number | null;
  capEok: number | null;
  valueEok: number | null;
}

/* ───────── 색: 한국식(빨강=긍정, 파랑=부정) ───────── */
const POS_COLOR: Record<Position, Record<MapStock["confidence"], string>> = {
  accumulate: { high: "#c8312f", medium: "#e0605c", low: "#ee9a96" },
  hold: { high: "#9aa3b1", medium: "#b3bac5", low: "#c9ced6" },
  reduce: { high: "#2559c4", medium: "#5584dc", low: "#93b2ec" },
};
const YOY_STEPS: [number, string][] = [
  [50, "#c8312f"],
  [20, "#e0605c"],
  [5, "#ee9a96"],
  [-5, "#b3bac5"],
  [-20, "#93b2ec"],
  [-50, "#5584dc"],
  [-Infinity, "#2559c4"],
];
/** 전일 등락률 (개인 모드) */
const PCT_STEPS: [number, string][] = [
  [3, "#b3261e"],
  [1.5, "#d64541"],
  [0.3, "#ee9a96"],
  [-0.3, "#b3bac5"],
  [-1.5, "#93b2ec"],
  [-3, "#4a78d6"],
  [-Infinity, "#1f4fb8"],
];
const pctColor = (v: number | null | undefined) => (v === null || v === undefined ? "#d5d9e0" : PCT_STEPS.find(([t]) => v >= t)![1]);
const yoyColor = (v: number | null) => (v === null ? "#d5d9e0" : YOY_STEPS.find(([t]) => v >= t)![1]);
const darkText = (hex: string) => ["#ee9a96", "#b3bac5", "#c9ced6", "#93b2ec", "#d5d9e0", "#9aa3b1"].includes(hex);

const won = (v: number | null) => {
  if (v === null) return "–";
  const a = Math.abs(v);
  return a >= 10_000 ? `${(v / 10_000).toLocaleString("ko-KR", { maximumFractionDigits: 1 })}조` : `${v.toLocaleString("ko-KR")}억`;
};
const pct = (v: number | null) => (v === null ? "–" : `${v > 0 ? "+" : ""}${v.toLocaleString("ko-KR", { maximumFractionDigits: 1 })}%`);

function sizeOf(s: MapStock, by: SizeBy, floor: number, px?: Record<string, Px>) {
  if (by === "equal") return 1;
  const v = by === "cap" ? (px?.[s.ticker]?.capEok ?? null) : by === "revenue" ? s.revenueQ : s.opQ;
  return v !== null && v > 0 ? Math.max(v, floor) : floor; // 적자·자료 없음도 보이도록 최소 크기
}

function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-fg-subtle">{label}</span>
      <div role="group" aria-label={label} className="inline-flex rounded-md border border-line p-0.5">
        {options.map(([k, t]) => (
          <button
            key={k}
            type="button"
            onClick={() => onChange(k)}
            aria-pressed={value === k}
            className={cn("rounded px-2.5 py-1 text-xs font-medium", value === k ? "bg-fg text-bg" : "text-fg-muted hover:text-fg")}
          >
            {t}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ═══════════ 국내 섹터 맵 (투자의견) ═══════════ */
function KrMap() {
  const { data, loading, error, reload } = useAsync<{ date: string | null; sectors: MapSector[] }>(async () => {
    const r = await fetch("/api/live/pb-map", { cache: "no-store" });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json();
  }, []);
  // 기본은 종목마다 같은 크기 — 매출 기준이면 은행처럼 매출 개념이 다른 업종이 지나치게 작아진다
  const [sizeBy, setSizeBy] = useState<SizeBy>("equal");
  const [colorBy, setColorBy] = useState<ColorBy>("position");
  // 개인 모드: 관리자 로그인 상태면 전일 종가·등락률·시가총액을 받아 옴 (공개 방문자에게는 401)
  const [px, setPx] = useState<{ asOf: string | null; prices: Record<string, Px> } | null>(null);
  useEffect(() => {
    fetch("/api/private/prices", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.asOf) {
          setPx(j);
          setColorBy("pct");
          setSizeBy("cap");
        }
      })
      .catch(() => {});
  }, []);
  const [hover, setHover] = useState<{ s: MapStock; sector: string; x: number; y: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(0);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.floor(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [data]);

  const H = W < 640 ? Math.round(W * 1.6) : Math.round(Math.min(720, Math.max(520, W * 0.56)));

  const layout = useMemo(() => {
    if (!data || !W) return [];
    const all = data.sectors.flatMap((s) => s.stocks);
    const vals = all.map((s) => (sizeBy === "cap" ? (px?.prices[s.ticker]?.capEok ?? null) : sizeBy === "revenue" ? s.revenueQ : s.opQ)).filter((v): v is number => v !== null && v > 0).sort((a, b) => a - b);
    const floor = vals.length ? vals[Math.floor(vals.length * 0.1)] * 0.6 : 1;
    const sectors = data.sectors.map((sec) => ({ sec, items: sec.stocks.map((s) => ({ value: sizeOf(s, sizeBy, floor, px?.prices), data: s })) }));
    const outer = squarify(
      sectors.map((x) => ({ value: x.items.reduce((a, b) => a + b.value, 0), data: x })),
      { x: 0, y: 0, w: W, h: H },
    );
    return outer.map((o) => {
      const head = o.h > 36 && o.w > 40 ? 22 : 0;
      const inner = squarify(o.data.items, { x: o.x + 1, y: o.y + head + 1, w: o.w - 2, h: o.h - head - 2 });
      return { ...o, head, inner };
    });
  }, [data, W, H, sizeBy, px]);

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading) return <SkeletonLines lines={12} />;
  if (!data?.sectors.length) return <EmptyState title="아직 섹터 맵이 없어요" description="매일 아침 투자의견이 나오면 지도가 채워집니다." />;

  const all = data.sectors.flatMap((s) => s.stocks);
  const count = (p: Position) => all.filter((s) => s.position === p).length;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4">
          <Seg
            label="색"
            value={colorBy}
            onChange={setColorBy}
            options={[...(px ? ([["pct", "전일 등락률"]] as [ColorBy, string][]) : []), ["position", "투자의견"], ["opYoY", "영업이익 증가율"]]}
          />
          <Seg
            label="크기"
            value={sizeBy}
            onChange={setSizeBy}
            options={[...(px ? ([["cap", "시가총액"]] as [SizeBy, string][]) : []), ["equal", "종목 수"], ["revenue", "분기 매출"], ["op", "분기 영업이익"]]}
          />
        </div>
        <p className="text-xs text-fg-subtle">
          {px?.asOf ? `시세 ${fmtDateLong(px.asOf)} 종가 (나만 보임) · ` : ""}
          {data.date ? `${fmtDateLong(data.date)} 아침 기준` : ""} · {all.length}종목 · 비중확대 {count("accumulate")} · 중립 {count("hold")} · 비중축소 {count("reduce")}
        </p>
      </div>

      <div ref={box} className="relative w-full select-none overflow-hidden rounded-lg bg-surface-2" style={{ height: H || 560 }} onMouseLeave={() => setHover(null)}>
        {layout.map((o) => (
          <div key={o.data.sec.sector}>
            <div className="absolute border border-bg" style={{ left: o.x, top: o.y, width: o.w, height: o.h }} />
            {o.head > 0 && (
              <Link
                href={`/pb/?sector=${encodeURIComponent(o.data.sec.sector)}`}
                className="absolute flex items-center justify-between gap-1 truncate bg-surface px-1.5 text-[12px] font-bold text-fg hover:underline"
                style={{ left: o.x, top: o.y, width: o.w, height: o.head }}
              >
                <span className="truncate">{o.data.sec.sector}</span>
                {o.data.sec.position && o.w > 110 && <PositionBadge p={o.data.sec.position} size="xs" />}
              </Link>
            )}
            {o.inner.map((r) => {
              const s = r.data;
              const p = px?.prices[s.ticker];
              const bg = colorBy === "pct" ? pctColor(p?.pct) : colorBy === "position" ? POS_COLOR[s.position][s.confidence] : yoyColor(s.opYoY);
              // 휴대폰처럼 칸이 작을 때도 이름이 비지 않게 — 작은 글씨로라도 보여 줌
              const narrow = W < 640;
              const fs = Math.max(narrow ? 9 : 10, Math.min(24, Math.sqrt(r.w * r.h) / 6.5));
              const showName = narrow ? r.w > 28 && r.h > 16 : r.w > 46 && r.h > 24;
              const showSub = r.w > 56 && r.h > fs * 2.6;
              const changed = s.previous && s.previous !== s.position;
              return (
                <Link
                  key={s.ticker}
                  href={`/pb/${s.ticker}/`}
                  aria-label={`${s.name} ${POSITION_LABEL[s.position]}`}
                  onMouseMove={(e) => {
                    const b = box.current!.getBoundingClientRect();
                    setHover({ s, sector: o.data.sec.sector, x: e.clientX - b.left, y: e.clientY - b.top });
                  }}
                  className={cn(
                    "absolute flex flex-col items-center justify-center overflow-hidden border border-bg text-center leading-tight outline-none hover:brightness-110 focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-fg",
                    darkText(bg) ? "text-[#1d2430]" : "text-white",
                  )}
                  style={{ left: r.x, top: r.y, width: r.w, height: r.h, background: bg }}
                >
                  {showName && (
                    <span className={cn("max-w-full px-0.5 font-bold", narrow && r.w < 60 ? "line-clamp-2 break-all leading-[1.1]" : "truncate")} style={{ fontSize: fs }}>
                      {s.name}
                    </span>
                  )}
                  {showSub && (
                    <span className="num font-medium opacity-95" style={{ fontSize: Math.max(10, fs * 0.72) }}>
                      {colorBy === "pct" ? pct(p?.pct ?? null) : colorBy === "position" ? POSITION_LABEL[s.position] : pct(s.opYoY)}
                    </span>
                  )}
                  {changed && showName && <span className="absolute right-1 top-0.5 text-[10px] font-bold">●</span>}
                </Link>
              );
            })}
          </div>
        ))}

        {hover && (
          <div
            className="pointer-events-none absolute z-20 w-[280px] rounded-lg border border-line bg-surface p-3 text-left shadow-lg"
            style={{
              left: Math.min(hover.x + 14, (W || 0) - 290),
              top: hover.y + 14 + 200 > H ? Math.max(4, hover.y - 210) : hover.y + 14,
            }}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[15px] font-bold text-fg">{hover.s.name}</p>
                <p className="num text-2xs text-fg-subtle">
                  {hover.s.ticker} · {hover.sector}
                </p>
              </div>
              <PositionBadge p={hover.s.position} />
            </div>
            <p className="mt-2 text-[13px] leading-snug text-fg">{hover.s.headline}</p>
            <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1 border-t border-line pt-2 text-xs">
              {px?.prices[hover.s.ticker] && (
                <>
                  <dt className="text-fg-subtle">종가</dt>
                  <dd className="num text-right text-fg">
                    {px.prices[hover.s.ticker].close.toLocaleString("ko-KR")}원 <span className="text-fg-subtle">{pct(px.prices[hover.s.ticker].pct)}</span>
                  </dd>
                  <dt className="text-fg-subtle">시가총액</dt>
                  <dd className="num text-right text-fg">{won(px.prices[hover.s.ticker].capEok)}</dd>
                </>
              )}
              <dt className="text-fg-subtle">분기 매출</dt>
              <dd className="num text-right text-fg">
                {won(hover.s.revenueQ)} <span className="text-fg-subtle">{pct(hover.s.revenueYoY)}</span>
              </dd>
              <dt className="text-fg-subtle">분기 영업이익</dt>
              <dd className="num text-right text-fg">
                {won(hover.s.opQ)} <span className="text-fg-subtle">{pct(hover.s.opYoY)}</span>
              </dd>
              <dt className="text-fg-subtle">영업이익률</dt>
              <dd className="num text-right text-fg">{hover.s.opMargin === null ? "–" : `${hover.s.opMargin}%`}</dd>
            </dl>
            <p className="mt-2 text-2xs text-fg-subtle">
              {hover.s.period ? `${hover.s.period} 기준 · ` : ""}누르면 판단 근거로 이동
            </p>
          </div>
        )}
      </div>

      {/* 범례 */}
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-fg-muted">
        {colorBy === "pct" ? (
          <span className="inline-flex items-center gap-1.5">
            <span>전일 등락률</span>
            <span className="flex">
              {[...PCT_STEPS].reverse().map(([t, c]) => (
                <span key={t} className="size-3" style={{ background: c }} />
              ))}
            </span>
            <span className="num">-3% … +3%</span>
          </span>
        ) : colorBy === "position" ? (
          <>
            {(["accumulate", "hold", "reduce"] as Position[]).map((p) => (
              <span key={p} className="inline-flex items-center gap-1.5">
                <span className="flex">
                  {(["high", "medium", "low"] as const).map((c) => (
                    <span key={c} className="size-3" style={{ background: POS_COLOR[p][c] }} />
                  ))}
                </span>
                {POSITION_LABEL[p]}
              </span>
            ))}
            <span>진할수록 근거가 충분</span>
          </>
        ) : (
          <span className="inline-flex items-center gap-1.5">
            <span>전년 대비 영업이익</span>
            <span className="flex">
              {[...YOY_STEPS].reverse().map(([t, c]) => (
                <span key={t} className="size-3" style={{ background: c }} />
              ))}
            </span>
            <span className="num">-50% … +50%</span>
          </span>
        )}
        <span>● 직전과 의견이 바뀐 종목</span>
        <span>크기: {sizeBy === "cap" ? "시가총액" : sizeBy === "revenue" ? "최근 분기 매출" : sizeBy === "op" ? "최근 분기 영업이익(적자는 최소 크기)" : "종목마다 같게"}</span>
      </div>
    </div>
  );
}

/* ═══════════ 미국 실시간 히트맵 ═══════════ */
function UsMap() {
  return (
    <div>
      <div className="overflow-hidden rounded-lg border border-line">
        <TradingViewWidget
          kind="stock-heatmap"
          height={640}
          config={{
            exchanges: [],
            dataSource: "SPX500",
            grouping: "sector",
            blockSize: "market_cap_basic",
            blockColor: "change",
            hasTopBar: false,
            isDataSetEnabled: false,
            isZoomEnabled: true,
            hasSymbolTooltip: true,
            isMonoSize: false,
            width: "100%",
            height: 640,
          }}
        />
      </div>
      <p className="mt-2 text-xs text-fg-subtle">S&P 500 종목의 실시간 등락률(크기: 시가총액). 국내 맵은 시세 대신 MY PB 투자의견으로 칠합니다.</p>
    </div>
  );
}

export function PBMapView() {
  const [tab, setTab] = useState<"kr" | "us">("kr");
  return (
    <div>
      <div role="tablist" aria-label="지도 선택" className="mb-4 flex gap-5 border-b border-line">
        {(
          [
            ["kr", "국내 투자의견"],
            ["us", "미국 S&P 500 실시간"],
          ] as const
        ).map(([k, t]) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={cn("-mb-px border-b-2 py-2 text-sm font-semibold", tab === k ? "border-fg text-fg" : "border-transparent text-fg-subtle hover:text-fg")}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === "kr" ? <KrMap /> : <UsMap />}
    </div>
  );
}
