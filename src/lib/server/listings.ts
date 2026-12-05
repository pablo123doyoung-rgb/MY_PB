import { KR_UNIVERSE } from "@/lib/kr-universe";
import { GLOBAL_ITEMS, globalByTicker } from "@/lib/global-universe";
import { db } from "./db";

/** 검색·상세에 쓰는 종목 목록 한 줄 (이름·코드·시장·섹터만. 가격·순자산은 넣지 않음) */
export interface ListingRow {
  t: string;
  n: string;
  e?: string; // 영문 이름
  m: "KOSPI" | "KOSDAQ" | "ETF" | "NASDAQ" | "US_ETF";
  s: string;
  c?: string | null; // 우선주의 보통주
  d?: string; // ETF 설명·기초지수
}

let cache: { at: number; rows: ListingRow[] } | null = null;

export async function loadListings(): Promise<ListingRow[]> {
  if (cache && Date.now() - cache.at < 10 * 60_000) return cache.rows;
  const rows = new Map<string, ListingRow>();
  for (const s of KR_UNIVERSE) rows.set(s.ticker, { t: s.ticker, n: s.name, m: "KOSPI", s: s.sector });
  const c = db();
  if (c) {
    const since = new Date(Date.now() - 21 * 86_400_000).toISOString().slice(0, 10);
    for (const source of ["kr_listing", "kr_etf"]) {
      const seen = new Set<string>();
      for (let from = 0; from < 8000; from += 1000) {
        const { data } = await c.from("observations").select("series_id,meta").eq("source", source).gte("observed_on", since).order("observed_on", { ascending: false }).range(from, from + 999);
        for (const r of data ?? []) {
          if (seen.has(r.series_id)) continue;
          seen.add(r.series_id);
          const m = r.meta as { name: string; market: ListingRow["m"]; sector: string; common?: string | null; index?: string };
          rows.set(r.series_id, { t: r.series_id, n: m.name, m: m.market, s: m.sector, c: m.common ?? undefined, d: m.index ? `기초지수 ${m.index}` : undefined });
        }
        if ((data ?? []).length < 1000) break;
      }
    }
  }
  for (const g of GLOBAL_ITEMS) rows.set(g.ticker, { t: g.ticker, n: g.name, e: g.nameEn, m: g.market, s: g.sector, d: g.desc });
  cache = { at: Date.now(), rows: [...rows.values()] };
  return cache.rows;
}

export async function findListing(ticker: string): Promise<ListingRow | null> {
  const g = globalByTicker.get(ticker);
  if (g) return { t: g.ticker, n: g.name, e: g.nameEn, m: g.market, s: g.sector, d: g.desc };
  return (await loadListings()).find((r) => r.t === ticker) ?? null;
}
