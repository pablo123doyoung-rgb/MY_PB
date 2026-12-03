"use client";

import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ChartPeriod, Currency, PricePoint } from "@/lib/types";
import { changeTone, cn, fmtDate, fmtNum, fmtPct, fmtPriceBare, fmtTime } from "@/lib/utils";
import { useAsync } from "@/hooks/use-async";
import { stockService } from "@/lib/services";
import { Segmented } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState, MetaLine } from "./primitives";

const AXIS = { stroke: "var(--line)", tickLine: false, axisLine: false } as const;

function TooltipBox({ children }: { children: React.ReactNode }) {
  return <div className="rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs shadow-sm">{children}</div>;
}

const PERIODS: ChartPeriod[] = ["1D", "1W", "1M", "3M", "6M", "1Y", "5Y"];
const PERIOD_LABEL: Record<ChartPeriod, string> = { "1D": "1일", "1W": "1주", "1M": "1개월", "3M": "3개월", "6M": "6개월", "1Y": "1년", "5Y": "5년" };

/* ───────── 종목 주가 차트 ───────── */

export function StockPriceChart({ ticker, currency, prevClose, height = 300 }: { ticker: string; currency: Currency; prevClose: number; height?: number }) {
  const [period, setPeriod] = useState<ChartPeriod>("3M");
  const { data, loading, error, reload } = useAsync(() => stockService.priceHistory(ticker, period), [ticker, period]);
  const points = data?.data ?? [];
  const first = period === "1D" ? prevClose : points[0]?.v;
  const last = points[points.length - 1]?.v;
  const periodChange = first && last ? ((last - first) / first) * 100 : 0;
  const tone = changeTone(periodChange);
  const color = tone === "up" ? "var(--up)" : tone === "down" ? "var(--down)" : "var(--flat)";

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Segmented label="차트 기간" value={period} onChange={setPeriod} options={PERIODS.map((p) => ({ value: p, label: PERIOD_LABEL[p] }))} />
        {!loading && points.length > 0 && (
          <p className="text-xs text-fg-subtle">
            기간 수익률 <span className={cn("num font-medium", tone === "up" ? "text-up" : tone === "down" ? "text-down" : "text-flat")}>{fmtPct(periodChange)}</span>
          </p>
        )}
      </div>
      <div style={{ height }} className="w-full">
        {error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : loading ? (
          <Skeleton className="h-full w-full" />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={points} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
              <XAxis
                dataKey="t"
                {...AXIS}
                minTickGap={48}
                tickFormatter={(t: string) => (period === "1D" ? fmtTime(t) : fmtDate(t, period === "5Y" ? { day: undefined } : { year: undefined }))}
              />
              <YAxis
                {...AXIS}
                orientation="right"
                width={currency === "KRW" ? 64 : 52}
                domain={["auto", "auto"]}
                tickFormatter={(v: number) => fmtPriceBare(v, currency)}
              />
              {period === "1D" && <ReferenceLine y={prevClose} stroke="var(--fg-subtle)" strokeDasharray="3 3" label={{ value: "전일 종가", position: "insideTopLeft", fill: "var(--fg-subtle)", fontSize: 10 }} />}
              <Tooltip
                cursor={{ stroke: "var(--line-strong)" }}
                content={({ active, payload }) =>
                  active && payload?.length ? (
                    <TooltipBox>
                      <p className="text-fg-subtle">{period === "1D" ? fmtTime(String(payload[0].payload.t)) : fmtDate(String(payload[0].payload.t))}</p>
                      <p className="num font-semibold text-fg">{fmtPriceBare(Number(payload[0].value), currency)}</p>
                    </TooltipBox>
                  ) : null
                }
              />
              <Area type="monotone" dataKey="v" stroke={color} strokeWidth={2} fill={color} fillOpacity={0.06} dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--surface)" }} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
      {data && <MetaLine meta={data.meta} compact className="mt-2" />}
    </div>
  );
}

/* ───────── 범용 라인 차트 (지표 비교 등) ───────── */

export interface SeriesDef {
  key: string;
  name: string;
  color: string;
}

export function MultiLineChart({
  data,
  series,
  height = 260,
  valueFormatter = (v) => fmtNum(v, 1),
  xFormatter = (t) => fmtDate(t, { year: undefined }),
  referenceY,
}: {
  data: Record<string, number | string>[];
  series: SeriesDef[];
  height?: number;
  valueFormatter?: (v: number) => string;
  xFormatter?: (t: string) => string;
  referenceY?: number;
}) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
          <XAxis dataKey="t" {...AXIS} minTickGap={40} tickFormatter={xFormatter} />
          <YAxis {...AXIS} width={48} domain={["auto", "auto"]} tickFormatter={valueFormatter} />
          {referenceY !== undefined && <ReferenceLine y={referenceY} stroke="var(--line-strong)" />}
          <Tooltip
            cursor={{ stroke: "var(--line-strong)" }}
            content={({ active, payload, label }) =>
              active && payload?.length ? (
                <TooltipBox>
                  <p className="mb-1 text-fg-subtle">{xFormatter(String(label))}</p>
                  {payload.map((p) => (
                    <p key={String(p.dataKey)} className="flex items-center gap-2">
                      <span className="inline-block h-0.5 w-3" style={{ background: p.color }} />
                      <span className="text-fg-muted">{p.name}</span>
                      <span className="num ml-auto font-medium text-fg">{valueFormatter(Number(p.value))}</span>
                    </p>
                  ))}
                </TooltipBox>
              ) : null
            }
          />
          {series.length > 1 && <Legend iconType="plainline" wrapperStyle={{ fontSize: 12, color: "var(--fg-muted)" }} />}
          {series.map((s) => (
            <Line key={s.key} type={data.length < 16 ? "linear" : "monotone"} dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={2} dot={data.length < 16 ? { r: 3, strokeWidth: 0, fill: s.color } : false} isAnimationActive={false} connectNulls />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ───────── 막대 차트 (재무) ───────── */

export function FinancialBarChart({
  data,
  series,
  height = 240,
  unit,
  highlightLastAsEstimate,
}: {
  data: Record<string, number | string>[];
  series: SeriesDef[];
  height?: number;
  unit: string;
  highlightLastAsEstimate?: boolean;
}) {
  const estIdx = useMemo(() => data.findIndex((d) => String(d.period).includes("E")), [data]);
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barGap={2}>
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
          <XAxis dataKey="period" {...AXIS} />
          <YAxis {...AXIS} width={44} tickFormatter={(v: number) => fmtNum(v, 0)} />
          <ReferenceLine y={0} stroke="var(--line-strong)" />
          <Tooltip
            cursor={{ fill: "var(--surface-2)" }}
            content={({ active, payload, label }) =>
              active && payload?.length ? (
                <TooltipBox>
                  <p className="mb-1 text-fg-subtle">
                    {String(label)} {String(label).includes("E") && "(추정)"}
                  </p>
                  {payload.map((p) => (
                    <p key={String(p.dataKey)} className="flex items-center gap-2">
                      <span className="inline-block size-2 rounded-[1px]" style={{ background: p.color }} />
                      <span className="text-fg-muted">{p.name}</span>
                      <span className="num ml-auto font-medium text-fg">
                        {fmtNum(Number(p.value), 1)}
                        {unit}
                      </span>
                    </p>
                  ))}
                </TooltipBox>
              ) : null
            }
          />
          {series.length > 1 && <Legend iconType="square" iconSize={8} wrapperStyle={{ fontSize: 12, color: "var(--fg-muted)" }} />}
          {series.map((s) => (
            <Bar key={s.key} dataKey={s.key} name={s.name} fill={s.color} radius={[3, 3, 0, 0]} maxBarSize={28} isAnimationActive={false}>
              {highlightLastAsEstimate &&
                data.map((_, i) => <Cell key={i} fill={s.color} fillOpacity={i === estIdx ? 0.45 : 1} />)}
            </Bar>
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ───────── 수급 막대 (양/음) ───────── */

export function FlowBarChart({ data, height = 200 }: { data: { label: string; value: number }[]; height?: number }) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
          <XAxis dataKey="label" {...AXIS} />
          <YAxis {...AXIS} width={48} tickFormatter={(v: number) => fmtNum(v, 0)} />
          <ReferenceLine y={0} stroke="var(--line-strong)" />
          <Tooltip
            cursor={{ fill: "var(--surface-2)" }}
            content={({ active, payload, label }) =>
              active && payload?.length ? (
                <TooltipBox>
                  <p className="text-fg-subtle">{String(label)}</p>
                  <p className="num font-medium text-fg">{fmtNum(Number(payload[0].value))}억원</p>
                </TooltipBox>
              ) : null
            }
          />
          <Bar dataKey="value" radius={[3, 3, 0, 0]} maxBarSize={22} isAnimationActive={false}>
            {data.map((d, i) => (
              <Cell key={i} fill={d.value >= 0 ? "var(--up)" : "var(--down)"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function seriesToRows(map: Record<string, PricePoint[]>) {
  const keys = Object.keys(map);
  const len = Math.max(...keys.map((k) => map[k].length));
  const rows: Record<string, number | string>[] = [];
  for (let i = 0; i < len; i++) {
    const row: Record<string, number | string> = { t: map[keys[0]][i]?.t ?? "" };
    keys.forEach((k) => {
      const p = map[k][i];
      if (p) row[k] = p.v;
    });
    rows.push(row);
  }
  return rows;
}
