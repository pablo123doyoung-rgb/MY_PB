import { NextResponse, type NextRequest } from "next/server";
import { isAdmin } from "@/lib/server/admin-auth";
import { db } from "@/lib/server/db";
import { env } from "@/lib/server/env";
import { COLLECTORS } from "@/lib/server/collectors";

export const dynamic = "force-dynamic";

/**
 * 연동 상태 점검용. 키 값은 절대 내보내지 않고 "설정됨/안 됨"만 알려 줌.
 * 브라우저에서 /api/status 를 열어 확인.
 */
export async function GET(req: NextRequest) {
  // 수집 오류 메시지에 요청 주소 등이 섞일 수 있어 관리자만
  if (!isAdmin(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const keys = {
    supabase: Boolean(env.supabaseUrl && env.supabaseSecret),
    cronSecret: Boolean(env.cronSecret),
    telegramAlert: Boolean(env.telegramBot && env.telegramChat),
    // 키 값은 노출하지 않고 형태만 (길이·Encoding 여부) — 공공데이터 키 문제 진단용
    dataGoKr: env.dataGoKr ? { length: env.dataGoKr.length, encodedForm: env.dataGoKr.includes("%") } : false,
  };

  const client = db();
  if (!client) {
    return NextResponse.json({ ok: false, keys, message: "Supabase 키가 없습니다." });
  }

  // DB 연결 확인 + 수집기별 마지막 실행
  const jobs = await Promise.all(
    COLLECTORS.map(async (c) => {
      const { data, error } = await client
        .from("collector_runs")
        .select("status,row_count,started_at,finished_at,error")
        .eq("job", c.name)
        .order("started_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      return {
        job: c.name,
        label: c.label,
        keyReady: c.missing() === null,
        lastRun: error ? { error: `조회 실패: ${error.message}` } : data,
      };
    }),
  );

  const [{ count: observations, error: e1 }, { count: filings, error: e2 }] = await Promise.all([
    client.from("observations").select("*", { count: "exact", head: true }),
    client.from("filings").select("*", { count: "exact", head: true }),
  ]);

  return NextResponse.json({
    ok: !e1,
    database: e1 ? `연결 실패: ${e1.message}` : "연결됨",
    keys,
    stored: { observations: observations ?? 0, filings: filings ?? 0 },
    storeErrors: [e1?.message, e2?.message].filter(Boolean),
    jobs,
  });
}
