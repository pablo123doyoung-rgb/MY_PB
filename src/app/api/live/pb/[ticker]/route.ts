import { NextResponse } from "next/server";
import { universeByTicker } from "@/lib/kr-universe";
import { db } from "@/lib/server/db";
import { loadFinancials } from "@/lib/server/kr-data";
import { findListing } from "@/lib/server/listings";

export const dynamic = "force-dynamic";

/** 종목 PB 상세: 최신 판단 + 이력 + 재무 + 최근 공시 + 관련 뉴스 코멘트 (공개) */
export async function GET(_req: Request, { params }: { params: Promise<{ ticker: string }> }) {
  const { ticker } = await params;
  if (!/^[0-9A-Z.]{1,8}$/.test(ticker)) return NextResponse.json({ error: "잘못된 종목코드" }, { status: 400 });
  const core = universeByTicker.get(ticker);
  const l = await findListing(ticker);
  const meta = core
    ? { ...core, market: l?.m ?? "KOSPI", core: true }
    : l
      ? { ticker, name: l.n, nameEn: l.e, sector: l.s, market: l.m, common: l.c ?? null, desc: l.d ?? null, core: false }
      : undefined;
  const c = db();
  if (!c) return NextResponse.json({ meta, latest: null });
  const [{ data: hist }, fins, { data: filings }, { data: picks }, { data: sector }] = await Promise.all([
    c.from("stock_verdicts").select("action,previous,reason,detail,created_at").eq("ticker", ticker).order("created_at", { ascending: false }).limit(15),
    /^\d/.test(ticker) ? loadFinancials([ticker]) : Promise.resolve(new Map()),
    c.from("filings").select("title,filed_at,url").eq("ticker", ticker).order("filed_at", { ascending: false }).limit(8),
    c.from("news_picks").select("headline,comment,impact,url,picked_at,tickers").gte("picked_at", new Date(Date.now() - 7 * 86_400_000).toISOString()).order("picked_at", { ascending: false }).limit(200),
    meta ? c.from("stock_verdicts").select("detail,created_at").eq("ticker", `SECTOR:${meta.sector}`).order("created_at", { ascending: false }).limit(1).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const news = (picks ?? []).filter((p) => (p.tickers as string[]).includes(ticker) || (meta && p.headline.includes(meta.name))).slice(0, 6);
  return NextResponse.json(
    {
      meta,
      latest: hist?.[0] ? { ...hist[0].detail, previous: hist[0].previous, createdAt: hist[0].created_at } : null,
      history: (hist ?? []).map((h) => ({ date: (h.detail as { date?: string }).date ?? String(h.created_at).slice(0, 10), position: h.action, headline: h.reason })),
      fin: fins.get(ticker) ?? ((hist?.[0]?.detail as { fin?: unknown } | undefined)?.fin ?? null),
      filings: filings ?? [],
      news,
      sector: sector?.detail ?? null,
    },
    { headers: { "Cache-Control": "public, s-maxage=120, stale-while-revalidate=600" } },
  );
}
