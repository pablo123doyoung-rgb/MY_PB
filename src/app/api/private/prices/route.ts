import { NextResponse, type NextRequest } from "next/server";
import { isAdmin } from "@/lib/server/admin-auth";
import { db } from "@/lib/server/db";
import { kstDate } from "@/lib/server/collectors/types";

export const dynamic = "force-dynamic";

/**
 * 개인 모드 국내 시세 (공공데이터 '금융위원회_주식시세정보' 저장분).
 * 재배포 금지 데이터라 관리자 로그인 쿠키가 있을 때만 응답한다.
 *  - 기본: 종목별 최신 종가·등락
 *  - ?ticker=005930&days=365: 일별 종가 + 52주 고저
 */
export async function GET(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const c = db();
  if (!c) return NextResponse.json({ error: "db" }, { status: 503 });
  const ticker = req.nextUrl.searchParams.get("ticker");
  const headers = { "Cache-Control": "private, no-store" };

  if (ticker) {
    if (!/^\d{6}$/.test(ticker)) return NextResponse.json({ error: "ticker" }, { status: 400 });
    const days = Math.min(Number(req.nextUrl.searchParams.get("days")) || 365, 400);
    const { data } = await c
      .from("observations")
      .select("observed_on,value,meta")
      .eq("source", "krx_px")
      .eq("series_id", ticker)
      .gte("observed_on", kstDate(-days))
      .order("observed_on", { ascending: true })
      .limit(1000);
    const pts = (data ?? []).map((r) => ({ date: r.observed_on as string, close: Number(r.value), meta: r.meta as Record<string, number | null> }));
    const year = pts.filter((p) => p.date >= kstDate(-365));
    return NextResponse.json(
      {
        ticker,
        points: pts.map((p) => ({ date: p.date, close: p.close, vol: p.meta?.vol ?? null })),
        high52: year.length ? Math.max(...year.map((p) => p.meta?.high ?? p.close)) : null,
        low52: year.length ? Math.min(...year.map((p) => p.meta?.low ?? p.close)) : null,
      },
      { headers },
    );
  }

  const rows: { series_id: string; observed_on: string; value: number; meta: Record<string, unknown> }[] = [];
  for (let from = 0; from < 6000; from += 1000) {
    const { data } = await c
      .from("observations")
      .select("series_id,observed_on,value,meta")
      .eq("source", "krx_px")
      .gte("observed_on", kstDate(-12))
      .order("observed_on", { ascending: false })
      .range(from, from + 999);
    rows.push(...((data ?? []) as typeof rows));
    if (!data || data.length < 1000) break;
  }
  const prices: Record<string, unknown> = {};
  for (const r of rows) {
    if (prices[r.series_id]) continue;
    prices[r.series_id] = { date: r.observed_on, close: Number(r.value), ...r.meta };
  }
  const asOf = rows[0]?.observed_on ?? null;
  return NextResponse.json({ asOf, prices }, { headers });
}
