import { KR_UNIVERSE, type UniverseStock } from "@/lib/kr-universe";
import { db } from "./db";
import { round } from "./market-data";

/** 종목 재무 요약 (최근 분기, 연결 우선). 금액 단위: 억원 */
export interface FinSummary {
  period: string; // 예: 2026 3분기
  basis: string; // 연결/별도
  revenueQ: number | null;
  revenueYoY: number | null; // %
  opQ: number | null;
  opYoY: number | null;
  opMargin: number | null; // %
  netQ: number | null;
  revenueCum: number | null;
  opCum: number | null;
  opCumYoY: number | null;
  debtRatio: number | null; // %
  equity: number | null;
}

type Obs = { series_id: string; observed_on: string; value: number | null; meta: Record<string, unknown> };

const eok = (v: number | null | undefined) => (v === null || v === undefined || !Number.isFinite(v) ? null : round(v / 1e8, 0));
const pct = (a: number | null | undefined, b: number | null | undefined) =>
  a === null || a === undefined || b === null || b === undefined || b === 0 ? null : round(((a - b) / Math.abs(b)) * 100, 1);

export async function loadUniverse(): Promise<UniverseStock[]> {
  const c = db();
  if (!c) return KR_UNIVERSE;
  const { data } = await c
    .from("observations")
    .select("series_id,observed_on")
    .eq("source", "kr_universe")
    .gte("observed_on", new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10))
    .limit(3000);
  const ok = new Set((data ?? []).map((r) => r.series_id as string));
  return ok.size ? KR_UNIVERSE.filter((s) => ok.has(s.ticker)) : KR_UNIVERSE;
}

/** 여러 종목의 최근 분기 재무 요약 */
export async function loadFinancials(tickers: string[]): Promise<Map<string, FinSummary>> {
  const out = new Map<string, FinSummary>();
  const c = db();
  if (!c || !tickers.length) return out;
  const rows: Obs[] = [];
  for (let i = 0; i < tickers.length; i += 40) {
    const chunk = tickers.slice(i, i + 40);
    const { data } = await c
      .from("observations")
      .select("series_id,observed_on,value,meta")
      .eq("source", "dart_fin")
      .or(chunk.map((t) => `series_id.like.${t}|*`).join(","))
      .gte("observed_on", new Date(Date.now() - 400 * 86_400_000).toISOString().slice(0, 10))
      .limit(2000);
    rows.push(...((data ?? []) as Obs[]));
  }
  const byTicker = new Map<string, Obs[]>();
  for (const r of rows) {
    const t = r.series_id.split("|")[0];
    byTicker.set(t, [...(byTicker.get(t) ?? []), r]);
  }
  for (const [t, list] of byTicker) {
    const latest = list.map((r) => r.observed_on).sort().pop()!;
    const cur = list.filter((r) => r.observed_on === latest);
    const get = (...accs: string[]) => accs.map((acc) => cur.find((r) => r.series_id === `${t}|${acc}`)).find(Boolean);
    const rev = get("매출액", "수익(매출액)", "영업수익");
    const op = get("영업이익", "영업이익(손실)");
    const net = get("당기순이익", "당기순이익(손실)", "분기순이익", "분기순이익(손실)", "반기순이익", "반기순이익(손실)");
    const debt = get("부채총계");
    const eq = get("자본총계");
    const m = (o: Obs | undefined, k: string) => (o?.meta?.[k] as number | null | undefined) ?? null;
    const isAnnual = (rev?.meta?.reprt ?? op?.meta?.reprt) === "11011";
    out.set(t, {
      period: `${rev?.meta?.year ?? op?.meta?.year ?? latest.slice(0, 4)} ${rev?.meta?.report ?? op?.meta?.report ?? ""}`.trim(),
      basis: String(rev?.meta?.fs ?? op?.meta?.fs ?? ""),
      revenueQ: eok(rev?.value),
      revenueYoY: pct(rev?.value, m(rev, "prev")),
      opQ: eok(op?.value),
      opYoY: pct(op?.value, m(op, "prev")),
      opMargin: rev?.value && op?.value !== undefined && op?.value !== null ? round((op.value / rev.value) * 100, 1) : null,
      netQ: eok(net?.value),
      revenueCum: isAnnual ? eok(rev?.value) : eok(m(rev, "cum")),
      opCum: isAnnual ? eok(op?.value) : eok(m(op, "cum")),
      opCumYoY: isAnnual ? pct(op?.value, m(op, "prev")) : pct(m(op, "cum"), m(op, "prevCum")),
      debtRatio: debt?.value && eq?.value ? round((debt.value / eq.value) * 100, 0) : null,
      equity: eok(eq?.value),
    });
  }
  return out;
}

/** 국내 시장 요약 (한국은행 일별) */
export async function loadKrMarket() {
  const c = db();
  if (!c) return null;
  const { data } = await c
    .from("observations")
    .select("series_id,observed_on,value")
    .eq("source", "ecos")
    .in("series_id", ["KOSPI", "KOSDAQ", "KOSPI_VALUE", "KOSPI_FOREIGN"])
    .gte("observed_on", new Date(Date.now() - 45 * 86_400_000).toISOString().slice(0, 10))
    .order("observed_on", { ascending: true });
  const s = (id: string) => (data ?? []).filter((r) => r.series_id === id).map((r) => ({ d: r.observed_on as string, v: Number(r.value) }));
  const kospi = s("KOSPI");
  const kosdaq = s("KOSDAQ");
  const foreign = s("KOSPI_FOREIGN");
  const value = s("KOSPI_VALUE");
  if (kospi.length < 2) return null;
  const chg = (arr: { v: number }[], back: number) => (arr.length > back ? round(((arr[arr.length - 1].v - arr[arr.length - 1 - back].v) / arr[arr.length - 1 - back].v) * 100, 2) : null);
  const last = <T,>(arr: T[]) => arr[arr.length - 1];
  const foreign5 = foreign.slice(-5).reduce((a, b) => a + b.v, 0);
  return {
    date: last(kospi).d,
    kospi: { value: last(kospi).v, chg1d: chg(kospi, 1), chg5d: chg(kospi, 5), chg20d: chg(kospi, 20) },
    kosdaq: kosdaq.length > 1 ? { value: last(kosdaq).v, chg1d: chg(kosdaq, 1), chg5d: chg(kosdaq, 5), chg20d: chg(kosdaq, 20) } : null,
    foreignNet: foreign.length ? { last: last(foreign).v, sum5d: round(foreign5, 0), streak: streak(foreign.map((x) => x.v)) } : null,
    tradingValue: value.length ? { last: last(value).v } : null,
    series: { kospi: kospi.slice(-30), kosdaq: kosdaq.slice(-30), foreign: foreign.slice(-30) },
  };
}

function streak(vals: number[]) {
  let n = 0;
  const sign = Math.sign(vals[vals.length - 1] ?? 0);
  for (let i = vals.length - 1; i >= 0 && Math.sign(vals[i]) === sign && sign !== 0; i--) n++;
  return sign * n; // +3 = 3일 연속 순매수, -2 = 2일 연속 순매도
}
