import { NextResponse, type NextRequest } from "next/server";
import { isAdmin } from "@/lib/server/admin-auth";
import { env } from "@/lib/server/env";
import { db } from "@/lib/server/db";
import { runCollectors } from "@/lib/server/collectors";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * 국내 종목 재무·지수 수집을 수동으로 한 번 돌리는 주소.
 * 인증 대신 "10분에 한 번"으로 제한해 남용을 막고, 결과 건수와 오류 요약만 돌려준다(키 노출 없음).
 */
export async function GET(req: NextRequest) {
  // 관리자 로그인 또는 크론 키가 있을 때만
  if (!isAdmin(req) && !(env.cronSecret && req.headers.get("authorization") === `Bearer ${env.cronSecret}`)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const c = db();
  if (!c) return NextResponse.json({ error: "Supabase 미설정" }, { status: 503 });
  const { data: recent } = await c
    .from("collector_runs")
    .select("started_at")
    .eq("job", "dartfin")
    .gte("started_at", new Date(Date.now() - 10 * 60_000).toISOString())
    .limit(1);
  if (recent?.length) return NextResponse.json({ skipped: "최근 10분 안에 이미 실행됨" });
  const reports = await runCollectors(["dartfin", "krmarket", "krprice", "fred"]);
  return NextResponse.json({ reports });
}
