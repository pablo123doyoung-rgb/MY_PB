"use client";

import { useEffect, useState } from "react";
import { KR_UNIVERSE } from "@/lib/kr-universe";
import { GLOBAL_ITEMS } from "@/lib/global-universe";

export interface ListingRow {
  t: string;
  n: string;
  e?: string;
  m: "KOSPI" | "KOSDAQ" | "ETF" | "NASDAQ" | "US_ETF";
  s: string;
  c?: string | null;
  d?: string;
}

export const MARKET_LABEL: Record<ListingRow["m"], string> = { KOSPI: "코스피", KOSDAQ: "코스닥", ETF: "국내 ETF", NASDAQ: "나스닥", US_ETF: "미국 ETF" };

// 서버 목록을 받기 전에도 바로 검색되도록 기본 목록
const FALLBACK: ListingRow[] = [
  ...KR_UNIVERSE.map((s) => ({ t: s.ticker, n: s.name, m: "KOSPI" as const, s: s.sector })),
  ...GLOBAL_ITEMS.map((g) => ({ t: g.ticker, n: g.name, e: g.nameEn, m: g.market, s: g.sector, d: g.desc })),
];
let cached: ListingRow[] | null = null;
let inflight: Promise<ListingRow[]> | null = null;

function load() {
  if (cached) return Promise.resolve(cached);
  inflight ??= fetch("/api/live/listings")
    .then((r) => (r.ok ? r.json() : { rows: [] }))
    .then((j: { rows: ListingRow[] }) => (cached = j.rows?.length ? j.rows : FALLBACK))
    .catch(() => FALLBACK);
  return inflight;
}

export function useListings() {
  const [rows, setRows] = useState<ListingRow[]>(cached ?? FALLBACK);
  useEffect(() => {
    let alive = true;
    load().then((r) => alive && setRows(r));
    return () => {
      alive = false;
    };
  }, []);
  return rows;
}

export function searchListings(rows: ListingRow[], q: string, limit = 8) {
  const k = q.trim().toLowerCase();
  if (!k) return [];
  const score = (r: ListingRow) => {
    const n = r.n.toLowerCase();
    const e = (r.e ?? "").toLowerCase();
    const t = r.t.toLowerCase();
    if (t === k || n === k) return 0;
    if (n.startsWith(k) || t.startsWith(k) || e.startsWith(k)) return 1;
    if (n.includes(k) || e.includes(k) || t.includes(k)) return 2;
    return 9;
  };
  return rows
    .map((r) => [score(r), r] as const)
    .filter(([s]) => s < 9)
    .sort((a, b) => a[0] - b[0] || a[1].n.length - b[1].n.length)
    .slice(0, limit)
    .map(([, r]) => r);
}
