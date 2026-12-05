import { NextResponse } from "next/server";
import { db } from "@/lib/server/db";

export const dynamic = "force-dynamic";

/** PB 맵: 섹터 → 종목, 크기(분기 매출·영업이익)와 색(PB 포지션·영업이익 증가율)에 쓸 값 (공개) */
export async function GET() {
  const c = db();
  if (!c) return NextResponse.json({ date: null, sectors: [] });
  const { data } = await c
    .from("stock_verdicts")
    .select("ticker,action,previous,reason,detail,created_at")
    .is("detail->>tier", null)
    .gte("created_at", new Date(Date.now() - 5 * 86_400_000).toISOString())
    .order("created_at", { ascending: false })
    .limit(2000);
  const seen = new Set<string>();
  const latest = (data ?? []).filter((r) => (seen.has(r.ticker) ? false : (seen.add(r.ticker), true)));
  const sectors = new Map<string, { sector: string; position: string | null; headline: string | null; stocks: unknown[] }>();
  const sec = (name: string) => {
    if (!sectors.has(name)) sectors.set(name, { sector: name, position: null, headline: null, stocks: [] });
    return sectors.get(name)!;
  };
  for (const r of latest) {
    const d = (r.detail ?? {}) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    if (r.ticker.startsWith("SECTOR:")) {
      const s = sec(r.ticker.slice(7));
      s.position = r.action;
      s.headline = d.headline ?? r.reason;
      continue;
    }
    const f = d.fin ?? {};
    sec(d.sector ?? "기타").stocks.push({
      ticker: r.ticker,
      name: d.name ?? r.ticker,
      position: r.action,
      previous: r.previous,
      confidence: d.confidence ?? "medium",
      headline: r.reason,
      revenueQ: f.revenueQ ?? null,
      opQ: f.opQ ?? null,
      opYoY: f.opYoY ?? null,
      revenueYoY: f.revenueYoY ?? null,
      opMargin: f.opMargin ?? null,
      period: f.period ?? null,
    });
  }
  return NextResponse.json(
    { date: latest[0]?.created_at ?? null, sectors: [...sectors.values()].filter((s) => s.stocks.length) },
    { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900" } },
  );
}
