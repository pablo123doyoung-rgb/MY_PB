import { db, upsertChunks } from "./db";

/**
 * 종목별 '최신 투자의견' 한 줄 요약. stock_verdicts는 이력이 계속 쌓이므로
 * 목록·검색 화면은 이 요약(observations, source=pb_latest, 종목당 1행)만 읽는다.
 */
export interface PbLatest {
  ticker: string;
  name: string;
  sector: string;
  market: string; // KOSPI | KOSDAQ | NASDAQ | ETF | US_ETF | SECTOR
  position: "accumulate" | "hold" | "reduce";
  previous: string | null;
  headline: string;
  confidence?: string;
  date: string;
  tier: "core" | "lite";
}

const FIXED_DAY = "2000-01-01";

export async function savePbLatest(items: PbLatest[]) {
  if (!items.length) return 0;
  return upsertChunks(
    "observations",
    items.map((it) => ({ source: "pb_latest", series_id: it.ticker, observed_on: FIXED_DAY, value: null, unit: null, meta: it as unknown as Record<string, unknown> })),
    "source,series_id,observed_on",
  );
}

export async function loadPbLatest(filter?: (x: PbLatest) => boolean): Promise<PbLatest[]> {
  const c = db();
  if (!c) return [];
  const out: PbLatest[] = [];
  for (let from = 0; from < 10_000; from += 1000) {
    const { data } = await c.from("observations").select("meta").eq("source", "pb_latest").eq("observed_on", FIXED_DAY).range(from, from + 999);
    for (const r of data ?? []) {
      const m = r.meta as PbLatest;
      if (!filter || filter(m)) out.push(m);
    }
    if ((data ?? []).length < 1000) break;
  }
  return out;
}

/** 요약이 비어 있을 때 최근 판단 이력에서 채움 (처음 한 번) */
export async function backfillPbLatest() {
  const c = db();
  if (!c) return 0;
  const rows: { ticker: string; action: string; previous: string | null; reason: string; detail: Record<string, unknown> | null; created_at: string }[] = [];
  for (let from = 0; from < 8000; from += 1000) {
    const { data } = await c
      .from("stock_verdicts")
      .select("ticker,action,previous,reason,detail,created_at")
      .gte("created_at", new Date(Date.now() - 10 * 86_400_000).toISOString())
      .order("created_at", { ascending: false })
      .range(from, from + 999);
    rows.push(...((data ?? []) as typeof rows));
    if ((data ?? []).length < 1000) break;
  }
  const seen = new Set<string>();
  const items: PbLatest[] = [];
  for (const r of rows) {
    if (seen.has(r.ticker)) continue;
    seen.add(r.ticker);
    const d = (r.detail ?? {}) as Record<string, string>;
    const isSec = r.ticker.startsWith("SECTOR:");
    items.push({
      ticker: r.ticker,
      name: isSec ? r.ticker.slice(7) : d.name ?? r.ticker,
      sector: isSec ? r.ticker.slice(7) : d.sector ?? "",
      market: isSec ? "SECTOR" : d.market ?? "KR",
      position: r.action as PbLatest["position"],
      previous: r.previous,
      headline: r.reason,
      confidence: d.confidence,
      date: d.date ?? r.created_at.slice(0, 10),
      tier: d.tier === "lite" ? "lite" : "core",
    });
  }
  return savePbLatest(items);
}
