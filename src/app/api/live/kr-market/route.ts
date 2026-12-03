import { NextResponse } from "next/server";
import { db } from "@/lib/server/db";

export const dynamic = "force-dynamic";

/** 국내 지수·수급 (한국은행 공개 데이터, 일별) */
export async function GET() {
  const c = db();
  if (!c) return NextResponse.json({ data: {} });
  const { data } = await c
    .from("observations")
    .select("series_id,observed_on,value,unit,meta")
    .eq("source", "ecos")
    .in("series_id", ["KOSPI", "KOSDAQ", "KOSPI_VALUE", "KOSPI_FOREIGN"])
    .gte("observed_on", new Date(Date.now() - 70 * 86_400_000).toISOString().slice(0, 10))
    .order("observed_on", { ascending: true });
  const out: Record<string, { label: string; unit: string | null; points: { d: string; v: number }[] }> = {};
  for (const r of data ?? []) {
    const k = r.series_id as string;
    out[k] ??= { label: (r.meta as { label?: string })?.label ?? k, unit: r.unit, points: [] };
    out[k].points.push({ d: r.observed_on, v: Number(r.value) });
  }
  return NextResponse.json({ data: out }, { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } });
}
