import { NextResponse, type NextRequest } from "next/server";
import { loadPbLatest } from "@/lib/server/pb-latest";
import { loadListings } from "@/lib/server/listings";

export const dynamic = "force-dynamic";

/** 시장별 최신 투자의견 목록: ?market=KOSPI | NASDAQ | ETF (국내+미국) | ALL (공개) */
export async function GET(req: NextRequest) {
  const market = req.nextUrl.searchParams.get("market") ?? "KOSPI";
  const want = market === "ETF" ? ["ETF", "US_ETF"] : [market];
  const listings = await loadListings();
  const kospi = new Set(listings.filter((l) => l.m === "KOSPI").map((l) => l.t));
  const rows = await loadPbLatest(
    (x) => x.market !== "SECTOR" && (market === "ALL" || want.includes(x.market) || (market === "KOSPI" && x.tier === "core" && kospi.has(x.ticker))),
  );
  return NextResponse.json(
    { rows: rows.map((r) => ({ ticker: r.ticker, name: r.name, sector: r.sector, market: r.market, position: r.position, previous: r.previous, headline: r.headline, date: r.date, core: r.tier === "core" })) },
    { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900" } },
  );
}
