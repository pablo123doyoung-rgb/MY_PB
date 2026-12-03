"use client";

import { useEffect, useMemo, useState } from "react";
import type { ChartPeriod, Indicator, IndicatorGroup, PricePoint, SectorPerformance } from "@/lib/types";
import { marketService } from "@/lib/services";
import { useAsync } from "@/hooks/use-async";
import { cn, fmtDate, fmtNum, fmtTime } from "@/lib/utils";
import { Change, ErrorState, MetaLine, Panel, Sparkline } from "@/components/common/primitives";
import { FlowBarChart, MultiLineChart, seriesToRows } from "@/components/common/charts";
import { Segmented } from "@/components/ui/tabs";
import { Skeleton, SkeletonLines } from "@/components/ui/skeleton";

/* ───────── 지표 테이블 (시장별 필터) ───────── */

const FILTERS = [
  { id: "all", label: "전체" },
  { id: "kr", label: "국내" },
  { id: "us", label: "미국" },
  { id: "eu", label: "유럽" },
  { id: "asia", label: "중국·홍콩·일본" },
  { id: "rates", label: "금리" },
  { id: "fx", label: "환율" },
  { id: "bonds", label: "채권" },
  { id: "commodities", label: "원자재" },
  { id: "crypto", label: "가상자산" },
  { id: "vol", label: "변동성" },
];

function IndicatorRows({ list }: { list: Indicator[] }) {
  return (
    <table className="w-full text-[13px]">
      <thead>
        <tr className="text-left text-2xs text-fg-subtle">
          <th className="px-4 py-2 font-medium">지표</th>
          <th className="px-2 py-2 text-right font-medium">현재</th>
          <th className="px-2 py-2 text-right font-medium">등락</th>
          <th className="hidden px-2 py-2 font-medium sm:table-cell">추이(30일)</th>
          <th className="hidden px-4 py-2 text-right font-medium md:table-cell">기준</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {list.map((it) => (
          <tr key={it.id} className="hover:bg-surface-2">
            <td className="px-4 py-2">
              <p className="font-medium text-fg">{it.name}</p>
              <p className="text-2xs text-fg-subtle">{it.nameEn}</p>
            </td>
            <td className="num px-2 py-2 text-right text-fg">
              {it.unit === "$" && "$"}
              {fmtNum(it.value, it.decimals)}
              {it.unit && it.unit !== "$" && <span className="text-fg-subtle">{it.unit}</span>}
            </td>
            <td className="px-2 py-2 text-right">{it.changeUnit === "bp" ? <Change value={it.change} unit="bp" /> : <Change pct={it.changePct} />}</td>
            <td className="hidden px-2 py-2 sm:table-cell">
              <Sparkline data={it.spark} width={88} height={22} />
            </td>
            <td className="num hidden px-4 py-2 text-right text-2xs text-fg-subtle md:table-cell">
              {fmtDate(it.updatedAt, { year: undefined })} {fmtTime(it.updatedAt)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function IndicatorBoard() {
  const [filter, setFilter] = useState("all");
  const { data, loading, error, reload } = useAsync(() => marketService.indicatorGroups(), []);
  const groups: IndicatorGroup[] = data ? (filter === "all" ? data.data : data.data.filter((g) => g.id === filter)) : [];

  return (
    <section aria-label="시장별 지표">
      <div className="mb-3 flex gap-1 overflow-x-auto pb-1 scrollbar-none" role="toolbar" aria-label="시장 필터">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id)}
            aria-pressed={filter === f.id}
            className={cn("shrink-0 rounded-md border px-3 py-1.5 text-[13px]", filter === f.id ? "border-fg bg-fg text-bg" : "border-line text-fg-muted hover:border-line-strong")}
          >
            {f.label}
          </button>
        ))}
      </div>
      {error ? (
        <ErrorState error={error} onRetry={reload} className="rounded-lg border border-line" />
      ) : loading ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-56" />
          ))}
        </div>
      ) : (
        <div className={cn("grid gap-4", filter === "all" && "lg:grid-cols-2")}>
          {groups.map((g) => (
            <Panel key={g.id} title={g.title} en={g.titleEn} flush>
              <IndicatorRows list={g.indicators} />
            </Panel>
          ))}
        </div>
      )}
      {data && <MetaLine meta={data.meta} className="mt-2" />}
    </section>
  );
}

/* ───────── 지표 비교 차트 (기준일=100) ───────── */

const COMPARE_OPTIONS = [
  { id: "kospi", label: "코스피" },
  { id: "kosdaq", label: "코스닥" },
  { id: "spx", label: "S&P 500" },
  { id: "ndx", label: "나스닥" },
  { id: "n225", label: "닛케이225" },
  { id: "hsi", label: "항셍" },
  { id: "dax", label: "DAX" },
  { id: "gold", label: "금" },
  { id: "wti", label: "WTI" },
  { id: "btc", label: "비트코인" },
  { id: "usdkrw", label: "원·달러" },
];
const COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)"];

export function CompareChart() {
  const [selected, setSelected] = useState<string[]>(["kospi", "spx", "n225"]);
  const [period, setPeriod] = useState<ChartPeriod>("6M");
  const [series, setSeries] = useState<Record<string, PricePoint[]>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    Promise.all(selected.map((id) => marketService.indicatorHistory(id, period)))
      .then((res) => {
        if (!alive) return;
        const map: Record<string, PricePoint[]> = {};
        res.forEach((r, i) => {
          const base = r.data[0]?.v || 1;
          map[selected[i]] = r.data.map((p) => ({ t: p.t, v: (p.v / base) * 100 }));
        });
        setSeries(map);
      })
      .catch(() => alive && setSeries({}))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [selected, period]);

  const toggle = (id: string) =>
    setSelected((s) => (s.includes(id) ? (s.length > 1 ? s.filter((x) => x !== id) : s) : s.length >= 3 ? [...s.slice(1), id] : [...s, id]));

  const rows = useMemo(() => (Object.keys(series).length ? seriesToRows(series) : []), [series]);
  const defs = selected.map((id, i) => ({ key: id, name: COMPARE_OPTIONS.find((o) => o.id === id)?.label ?? id, color: COLORS[i] }));

  return (
    <Panel
      title="주요 지표 비교"
      en="Relative performance"
      actions={
        <Segmented
          label="비교 기간"
          size="xs"
          value={period}
          onChange={setPeriod}
          options={(["1M", "3M", "6M", "1Y", "5Y"] as ChartPeriod[]).map((p) => ({ value: p, label: p }))}
        />
      }
    >
      <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="비교할 지표 (최대 3개)">
        {COMPARE_OPTIONS.map((o) => {
          const idx = selected.indexOf(o.id);
          return (
            <button
              key={o.id}
              onClick={() => toggle(o.id)}
              aria-pressed={idx >= 0}
              className={cn("inline-flex items-center gap-1.5 rounded-sm border px-2 py-1 text-xs", idx >= 0 ? "border-fg text-fg" : "border-line text-fg-subtle hover:text-fg")}
            >
              {idx >= 0 && <span className="inline-block h-0.5 w-3" style={{ background: COLORS[idx] }} />}
              {o.label}
            </button>
          );
        })}
      </div>
      {loading ? (
        <Skeleton className="h-[280px] w-full" />
      ) : (
        <MultiLineChart data={rows} series={defs} height={280} referenceY={100} valueFormatter={(v) => fmtNum(v, 0)} xFormatter={(t) => fmtDate(t, period === "5Y" ? { day: undefined } : { year: undefined })} />
      )}
      <p className="mt-2 text-2xs text-fg-subtle">기간 시작일을 100으로 환산한 상대 수익률입니다. 최대 3개 지표를 선택할 수 있습니다. (Demo 시계열)</p>
    </Panel>
  );
}

/* ───────── 섹터 히트맵 ───────── */

function heatColor(v: number, scale: number) {
  const t = Math.min(Math.abs(v) / scale, 1);
  if (Math.abs(v) < scale * 0.08) return { bg: "var(--surface-3)", fg: "var(--fg)" };
  const base = v > 0 ? "var(--up)" : "var(--down)";
  return { bg: `color-mix(in oklab, ${base} ${Math.round(18 + t * 70)}%, var(--surface))`, fg: t > 0.45 ? "#fff" : "var(--fg)" };
}

export function SectorHeatmap() {
  const [market, setMarket] = useState<"KR" | "US">("KR");
  const [range, setRange] = useState<"change1D" | "change1W" | "change1M">("change1D");
  const { data, loading, error, reload } = useAsync(() => marketService.sectors(market), [market]);
  const scale = range === "change1D" ? 3 : range === "change1W" ? 6 : 15;
  const list: SectorPerformance[] = data ? [...data.data].sort((a, b) => b.weight - a.weight) : [];

  return (
    <Panel
      id="heatmap"
      title="섹터별 수익률 히트맵"
      en="Sector heatmap"
      actions={
        <>
          <Segmented label="시장" size="xs" value={market} onChange={setMarket} options={[{ value: "KR", label: "국내" }, { value: "US", label: "미국" }]} />
          <Segmented label="기간" size="xs" value={range} onChange={setRange} options={[{ value: "change1D", label: "1일" }, { value: "change1W", label: "1주" }, { value: "change1M", label: "1개월" }]} />
        </>
      }
    >
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading ? (
        <Skeleton className="h-[260px] w-full" />
      ) : (
        <>
          <div className="flex flex-wrap gap-[2px]">
            {list.map((s) => {
              const c = heatColor(s[range], scale);
              return (
                <div
                  key={s.id}
                  className="flex min-h-[72px] flex-col justify-between rounded-[3px] p-2"
                  style={{ background: c.bg, color: c.fg, flexGrow: s.weight, flexBasis: `${Math.max(s.weight * 2.4, 90)}px` }}
                  title={`${s.name} ${s[range] > 0 ? "+" : ""}${s[range]}%`}
                >
                  <span className="text-[12.5px] font-medium leading-tight">{s.name}</span>
                  <span className="num text-[15px] font-semibold">
                    {s[range] > 0 ? "+" : ""}
                    {fmtNum(s[range], 2)}%
                  </span>
                </div>
              );
            })}
          </div>
          <div className="mt-3 flex items-center gap-2 text-2xs text-fg-subtle">
            <span>하락</span>
            <span className="flex h-2 w-40 overflow-hidden rounded-sm">
              {[-1, -0.6, -0.3, 0, 0.3, 0.6, 1].map((k) => (
                <span key={k} className="flex-1" style={{ background: heatColor(k * scale, scale).bg }} />
              ))}
            </span>
            <span>상승</span>
            <span className="ml-auto">박스 크기 = 시가총액 비중</span>
          </div>
        </>
      )}
    </Panel>
  );
}

/* ───────── 투자자 수급 ───────── */

export function InvestorFlowPanel() {
  const [market, setMarket] = useState<"KOSPI" | "KOSDAQ">("KOSPI");
  const [who, setWho] = useState<"foreign" | "institution" | "individual">("foreign");
  const { data, loading, error, reload } = useAsync(() => marketService.investorFlows(market), [market]);
  const rows = data?.data ?? [];
  const sum = (k: "foreign" | "institution" | "individual") => rows.reduce((a, r) => a + r[k], 0);
  const latest = rows[rows.length - 1];

  return (
    <Panel
      title="투자자별 수급"
      en="Investor flows"
      actions={<Segmented label="시장" size="xs" value={market} onChange={setMarket} options={[{ value: "KOSPI", label: "코스피" }, { value: "KOSDAQ", label: "코스닥" }]} />}
    >
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading || !latest ? (
        <SkeletonLines lines={8} />
      ) : (
        <>
          <div className="grid grid-cols-3 gap-px overflow-hidden rounded-md border border-line bg-line text-center">
            {(["foreign", "institution", "individual"] as const).map((k) => (
              <button key={k} onClick={() => setWho(k)} aria-pressed={who === k} className={cn("bg-surface px-2 py-2.5", who === k && "bg-surface-2")}>
                <p className={cn("text-xs", who === k ? "font-semibold text-fg" : "text-fg-muted")}>{k === "foreign" ? "외국인" : k === "institution" ? "기관" : "개인"}</p>
                <p className={cn("num mt-0.5 text-[15px] font-semibold", latest[k] >= 0 ? "text-up" : "text-down")}>
                  {latest[k] > 0 ? "+" : ""}
                  {fmtNum(latest[k])}
                </p>
                <p className="num text-[10px] text-fg-subtle">
                  10일 {sum(k) > 0 ? "+" : ""}
                  {fmtNum(sum(k))}
                </p>
              </button>
            ))}
          </div>
          <p className="mb-1 mt-4 text-xs text-fg-muted">
            최근 10거래일 {who === "foreign" ? "외국인" : who === "institution" ? "기관" : "개인"} 순매수 (억원)
          </p>
          <FlowBarChart data={rows.map((r) => ({ label: fmtDate(r.date, { year: undefined }).slice(0, 6), value: r[who] }))} height={190} />
          {data && <MetaLine meta={data.meta} compact className="mt-2" />}
        </>
      )}
    </Panel>
  );
}

/* ───────── 경제지표 추이 ───────── */

export function EconomicSeriesPanel() {
  const { data, loading, error, reload } = useAsync(() => marketService.economicSeries(), []);
  const [sel, setSel] = useState("us-cpi");
  const s = data?.data.find((x) => x.id === sel);
  return (
    <Panel title="주요 경제지표 추이" en="Macro indicators">
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading || !data ? (
        <Skeleton className="h-[260px] w-full" />
      ) : (
        <>
          <div className="mb-3 flex flex-wrap gap-1.5">
            {data.data.map((x) => (
              <button key={x.id} onClick={() => setSel(x.id)} aria-pressed={sel === x.id} className={cn("rounded-sm border px-2 py-1 text-xs", sel === x.id ? "border-fg text-fg" : "border-line text-fg-subtle hover:text-fg")}>
                {x.name}
              </button>
            ))}
          </div>
          {s && (
            <>
              <p className="text-xs text-fg-muted">
                최근 <span className="num font-semibold text-fg">{s.points[s.points.length - 1].v}{s.unit}</span> ({s.points[s.points.length - 1].t})
              </p>
              <MultiLineChart
                data={s.points.map((p) => ({ t: p.t, v: p.v }))}
                series={[{ key: "v", name: s.name, color: "var(--chart-1)" }]}
                valueFormatter={(v) => `${fmtNum(v, 1)}`}
                xFormatter={(t) => t.slice(2).replace("-", ".")}
                height={230}
              />
            </>
          )}
          <MetaLine meta={data.meta} compact className="mt-2" />
        </>
      )}
    </Panel>
  );
}
