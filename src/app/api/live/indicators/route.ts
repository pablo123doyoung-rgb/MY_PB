import { NextResponse } from "next/server";
import { db } from "@/lib/server/db";
import { buildIndicators, loadObservations } from "@/lib/server/market-data";

export const dynamic = "force-dynamic";

/** 화면용 실데이터 지표 (공개). 5분 캐시 */
export async function GET() {
  if (!db()) return NextResponse.json({ data: [] });
  try {
    const data = buildIndicators(await loadObservations(70));
    const updatedAt = data.map((d) => d.updatedAt).sort().pop() ?? null;
    return NextResponse.json({ data, updatedAt }, { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } });
  } catch {
    return NextResponse.json({ data: [] }, { status: 200 });
  }
}
