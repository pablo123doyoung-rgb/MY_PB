import { NextResponse } from "next/server";
import { db } from "@/lib/server/db";

export const dynamic = "force-dynamic";

/** 뉴스 화면: PB 코멘트가 달린 주요 기사 + 국내 경제·증권 매체 최신 헤드라인(제목·링크만) */
export async function GET() {
  const c = db();
  if (!c) return NextResponse.json({ picks: [], headlines: [] });
  const [{ data: picks }, { data: heads }] = await Promise.all([
    c
      .from("news_picks")
      .select("id,headline,comment,impact,importance,category,tickers,url,published_at,picked_at")
      .gte("picked_at", new Date(Date.now() - 48 * 3600_000).toISOString())
      .order("picked_at", { ascending: false })
      .limit(60),
    c
      .from("news_items")
      .select("title,url,topic,published_at")
      .eq("source", "kr_rss")
      .gte("published_at", new Date(Date.now() - 36 * 3600_000).toISOString())
      .order("published_at", { ascending: false })
      .limit(400),
  ]);
  const seen = new Set<string>();
  const headlines = (heads ?? [])
    .filter((h) => {
      const k = h.title.replace(/[^가-힣a-zA-Z0-9]/g, "").slice(0, 30);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, 150);
  return NextResponse.json({ picks: picks ?? [], headlines }, { headers: { "Cache-Control": "public, s-maxage=120, stale-while-revalidate=600" } });
}
