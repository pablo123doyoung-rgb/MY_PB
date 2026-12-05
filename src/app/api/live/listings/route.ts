import { NextResponse } from "next/server";
import { loadListings } from "@/lib/server/listings";

export const dynamic = "force-dynamic";

/** 검색용 종목 목록 (코스피 전 종목·핵심 코스닥·국내 ETF·나스닥100·미국 ETF). 이름·코드·섹터만 (공개) */
export async function GET() {
  const rows = await loadListings();
  return NextResponse.json({ rows }, { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } });
}
