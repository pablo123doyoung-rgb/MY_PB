import type { Indicator } from "@/lib/types";
import { db } from "./db";

/**
 * 수집된 시계열(observations)을 화면용 지표(Indicator)로 바꾸는 정의.
 * 지수 시세(코스피·S&P 등)는 재배포 권리 문제로 넣지 않고, 공개 매크로 지표만 씁니다.
 */
export const LIVE_SERIES: {
  id: string;
  source: string;
  series: string;
  name: string;
  nameEn: string;
  category: Indicator["category"];
  country: Indicator["country"];
  unit?: string;
  decimals: number;
  bp?: boolean; // 금리류: 변화를 bp로 표시
}[] = [
  { id: "kospi", source: "ecos", series: "KOSPI", name: "코스피", nameEn: "KOSPI (close)", category: "index", country: "KR", decimals: 2 },
  { id: "kosdaq", source: "ecos", series: "KOSDAQ", name: "코스닥", nameEn: "KOSDAQ (close)", category: "index", country: "KR", decimals: 2 },
  { id: "usdkrw", source: "ecos", series: "KRW_USD", name: "원·달러", nameEn: "USD/KRW", category: "fx", country: "KR", decimals: 2 },
  { id: "us10y", source: "fred", series: "DGS10", name: "미 10년물", nameEn: "US 10Y", category: "rate", country: "US", unit: "%", decimals: 2, bp: true },
  { id: "us2y", source: "fred", series: "DGS2", name: "미 2년물", nameEn: "US 2Y", category: "rate", country: "US", unit: "%", decimals: 2, bp: true },
  { id: "us2s10s", source: "fred", series: "T10Y2Y", name: "미 장단기 금리차", nameEn: "US 10Y-2Y", category: "bond", country: "US", unit: "%p", decimals: 2, bp: true },
  { id: "fedfunds", source: "fred", series: "DFF", name: "미 연방기금금리", nameEn: "Fed Funds (eff.)", category: "rate", country: "US", unit: "%", decimals: 2, bp: true },
  { id: "bokrate", source: "ecos", series: "BOK_BASE_RATE", name: "한은 기준금리", nameEn: "BOK Base Rate", category: "rate", country: "KR", unit: "%", decimals: 2, bp: true },
  { id: "kr3y", source: "ecos", series: "KTB_3Y", name: "국고채 3년", nameEn: "KTB 3Y", category: "rate", country: "KR", unit: "%", decimals: 3, bp: true },
  { id: "kr10y", source: "ecos", series: "KTB_10Y", name: "국고채 10년", nameEn: "KTB 10Y", category: "rate", country: "KR", unit: "%", decimals: 3, bp: true },
  { id: "wti", source: "eia", series: "RWTC", name: "WTI", nameEn: "WTI Crude", category: "commodity", country: "GLOBAL", unit: "$", decimals: 2 },
  { id: "brent", source: "eia", series: "RBRTE", name: "브렌트유", nameEn: "Brent Crude", category: "commodity", country: "GLOBAL", unit: "$", decimals: 2 },
  { id: "usdjpy", source: "fred", series: "DEXJPUS", name: "엔·달러", nameEn: "USD/JPY", category: "fx", country: "JP", decimals: 2 },
  { id: "usdcny", source: "fred", series: "DEXCHUS", name: "위안·달러", nameEn: "USD/CNY", category: "fx", country: "CN", decimals: 4 },
  { id: "us10yreal", source: "fred", series: "DFII10", name: "미 10년 실질금리", nameEn: "US 10Y TIPS", category: "rate", country: "US", unit: "%", decimals: 2, bp: true },
  { id: "us10ybe", source: "fred", series: "T10YIE", name: "미 기대인플레이션(10년)", nameEn: "US 10Y Breakeven", category: "rate", country: "US", unit: "%", decimals: 2, bp: true },
  { id: "us3m", source: "fred", series: "DGS3MO", name: "미 3개월물", nameEn: "US 3M", category: "rate", country: "US", unit: "%", decimals: 2, bp: true },
  { id: "usdbroad", source: "fred", series: "DTWEXBGS", name: "달러지수(광의)", nameEn: "Broad Dollar Index", category: "fx", country: "US", decimals: 2 },
];

/** 월간 지표 — 전년 대비 변화율로 해석 */
export const MONTHLY_SERIES = [
  { source: "fred", series: "CPIAUCSL", name: "미 CPI" },
  { source: "fred", series: "PCEPILFE", name: "미 근원 PCE" },
  { source: "fred", series: "UNRATE", name: "미 실업률", level: true },
  { source: "fred", series: "PAYEMS", name: "미 비농업 고용(천 명)", level: true },
  { source: "fred", series: "ICSA", name: "미 신규 실업수당 청구(주간, 건)", level: true },
  { source: "eia", series: "WCESTUS1", name: "미 상업용 원유재고(천 배럴)", level: true },
];

interface Obs {
  source: string;
  series_id: string;
  observed_on: string;
  value: number;
}

export async function loadObservations(days = 120): Promise<Obs[]> {
  const c = db();
  if (!c) return [];
  const since = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
  const out: Obs[] = [];
  // 1,000행 단위로 페이지 조회
  for (let from = 0; from < 20_000; from += 1000) {
    const { data, error } = await c
      .from("observations")
      .select("source,series_id,observed_on,value")
      .in("source", ["fred", "ecos", "eia"])
      .gte("observed_on", since)
      .order("observed_on", { ascending: true })
      .range(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...((data ?? []) as Obs[]));
    if (!data || data.length < 1000) break;
  }
  return out;
}

function seriesOf(obs: Obs[], source: string, series: string) {
  return obs.filter((o) => o.source === source && o.series_id === series && o.value !== null);
}

/** 첫 화면 표시 순서 */
const HOME_ORDER = ["kospi", "kosdaq", "usdkrw", "us10y", "us2y", "us2s10s", "krus10y", "kr3y", "kr10y", "bokrate", "fedfunds", "us3m", "us10yreal", "us10ybe", "wti", "brent", "usdjpy", "usdcny", "usdbroad"];

export function buildIndicators(obs: Obs[]): Indicator[] {
  const out: Indicator[] = [];
  for (const d of LIVE_SERIES) {
    const s = seriesOf(obs, d.source, d.series);
    if (s.length < 2) continue;
    const last = s[s.length - 1];
    const prev = s[s.length - 2];
    const change = last.value - prev.value;
    out.push({
      id: d.id,
      name: d.name,
      nameEn: d.nameEn,
      category: d.category,
      country: d.country,
      value: last.value,
      change: d.bp ? Math.round(change * 1000) / 10 : change, // bp 단위
      changePct: prev.value ? (change / Math.abs(prev.value)) * 100 : 0,
      changeUnit: d.bp ? "bp" : "pct",
      unit: d.unit,
      decimals: d.decimals,
      spark: s.slice(-30).map((o) => o.value),
      updatedAt: `${last.observed_on}T00:00:00+09:00`,
      session: "closed",
    });
  }
  // 파생: 한미 10년물 금리차 (국고 10년 - 미 10년)
  const kr = seriesOf(obs, "ecos", "KTB_10Y");
  const us = new Map(seriesOf(obs, "fred", "DGS10").map((o) => [o.observed_on, o.value]));
  const spread = kr.filter((o) => us.has(o.observed_on)).map((o) => ({ d: o.observed_on, v: o.value - (us.get(o.observed_on) as number) }));
  if (spread.length >= 2) {
    const last = spread[spread.length - 1];
    const prev = spread[spread.length - 2];
    out.push({
      id: "krus10y",
      name: "한미 10년 금리차",
      nameEn: "KR-US 10Y",
      category: "bond",
      country: "KR",
      value: round(last.v, 3),
      change: Math.round((last.v - prev.v) * 1000) / 10,
      changePct: 0,
      changeUnit: "bp",
      unit: "%p",
      decimals: 2,
      spark: spread.slice(-30).map((x) => x.v),
      updatedAt: `${last.d}T00:00:00+09:00`,
      session: "closed",
    });
  }
  return out.sort((a, b) => HOME_ORDER.indexOf(a.id) - HOME_ORDER.indexOf(b.id));
}

/** AI 입력용 사실 목록 (id로 근거를 추적) */
export function buildMacroFacts(obs: Obs[]) {
  const facts: Record<string, unknown>[] = [];
  for (const d of LIVE_SERIES) {
    const s = seriesOf(obs, d.source, d.series);
    if (s.length < 2) continue;
    const last = s[s.length - 1];
    const prev = s[s.length - 2];
    const weekAgo = s.find((o) => o.observed_on >= shift(last.observed_on, -7)) ?? s[0];
    const monthAgo = s.find((o) => o.observed_on >= shift(last.observed_on, -30)) ?? s[0];
    facts.push({
      id: `obs:${d.id}`,
      name: d.name,
      date: last.observed_on,
      value: round(last.value, 4),
      unit: d.unit ?? "",
      prevDate: prev.observed_on,
      prevValue: round(prev.value, 4),
      change: d.bp ? `${round((last.value - prev.value) * 100, 1)}bp` : `${round(((last.value - prev.value) / prev.value) * 100, 2)}%`,
      change1w: d.bp ? `${round((last.value - weekAgo.value) * 100, 1)}bp` : `${round(((last.value - weekAgo.value) / weekAgo.value) * 100, 2)}%`,
      change1m: d.bp ? `${round((last.value - monthAgo.value) * 100, 1)}bp` : `${round(((last.value - monthAgo.value) / monthAgo.value) * 100, 2)}%`,
      high3m: round(Math.max(...s.map((o) => o.value)), 4),
      low3m: round(Math.min(...s.map((o) => o.value)), 4),
    });
  }
  for (const m of MONTHLY_SERIES) {
    const s = seriesOf(obs, m.source, m.series);
    if (s.length < 2) continue;
    const last = s[s.length - 1];
    const prev = s[s.length - 2];
    const yearAgo = s.find((o) => o.observed_on >= shift(last.observed_on, -366));
    facts.push({
      id: `obs:${m.series}`,
      name: m.name,
      date: last.observed_on,
      value: round(last.value, 3),
      prevValue: round(prev.value, 3),
      ...(m.level
        ? { change: round(last.value - prev.value, 3) }
        : {
            mom: `${round(((last.value - prev.value) / prev.value) * 100, 2)}%`,
            yoy: yearAgo ? `${round(((last.value - yearAgo.value) / yearAgo.value) * 100, 2)}%` : null,
          }),
    });
  }
  return facts;
}

function shift(date: string, days: number) {
  return new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);
}
export function round(v: number, d: number) {
  const k = 10 ** d;
  return Math.round(v * k) / k;
}
