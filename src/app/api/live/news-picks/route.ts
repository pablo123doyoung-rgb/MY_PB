import { NextResponse } from "next/server";
import { db } from "@/lib/server/db";

export const dynamic = "force-dynamic";

/** AI가 고른 주요 기사 + PB 코멘트 (최근 36시간, 공개) */
export async function GET() {
  const c = db();
  if (!c) return NextResponse.json({ data: [] });
  const { data } = await c
    .from("news_picks")
    .select("id,headline,comment,impact,importance,category,tickers,url,published_at,picked_at")
    .gte("picked_at", new Date(Date.now() - 36 * 3600_000).toISOString())
    .order("picked_at", { ascending: false })
    .limit(40);
  return NextResponse.json({ data: data ?? [] }, { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } });
}
