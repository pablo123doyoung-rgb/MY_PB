import { NextResponse } from "next/server";
import { db } from "@/lib/server/db";

export const dynamic = "force-dynamic";

/** 최신 섹터·종목 PB 포지션 (공개) */
export async function GET() {
  const c = db();
  if (!c) return NextResponse.json({ stocks: [], sectors: [] });
  const { data } = await c
    .from("stock_verdicts")
    .select("ticker,action,previous,reason,detail,created_at")
    .is("detail->>tier", null)
    .gte("created_at", new Date(Date.now() - 5 * 86_400_000).toISOString())
    .order("created_at", { ascending: false })
    .limit(2000);
  const seen = new Set<string>();
  const latest = (data ?? []).filter((r) => (seen.has(r.ticker) ? false : (seen.add(r.ticker), true)));
  const sectors = latest.filter((r) => r.ticker.startsWith("SECTOR:")).map((r) => ({ ...r.detail, previous: r.previous, createdAt: r.created_at }));
  const stocks = latest
    .filter((r) => !r.ticker.startsWith("SECTOR:"))
    .map((r) => {
      const d = r.detail as Record<string, unknown>;
      return { ticker: r.ticker, name: d.name, sector: d.sector, position: r.action, previous: r.previous, headline: r.reason, confidence: d.confidence, date: d.date };
    });
  return NextResponse.json({ stocks, sectors }, { headers: { "Cache-Control": "public, s-maxage=120, stale-while-revalidate=600" } });
}
