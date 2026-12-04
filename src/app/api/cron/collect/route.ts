import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/server/env";
import { runCollectors } from "@/lib/server/collectors";
import type { JobName } from "@/lib/server/collectors/types";

export const dynamic = "force-dynamic";
export const maxDuration = 300; // Hobby 최대 300초

/**
 * 매일 새벽 Vercel Cron이 호출 (vercel.json).
 * Vercel은 CRON_SECRET이 설정돼 있으면 Authorization: Bearer <CRON_SECRET> 헤더를 붙여 보냄.
 * 수동 실행은 Vercel → Settings → Cron Jobs의 Run 버튼을 사용.
 * ?job=fred,eia 처럼 일부만 실행 가능.
 */
export async function GET(req: NextRequest) {
  if (!env.cronSecret) {
    return NextResponse.json({ error: "CRON_SECRET이 설정되지 않아 실행하지 않습니다." }, { status: 503 });
  }
  if (req.headers.get("authorization") !== `Bearer ${env.cronSecret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const requested = (req.nextUrl.searchParams.get("job") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean) as JobName[];
  // EDGAR는 SEC가 Vercel 서버를 막아서 GitHub Actions(.github/workflows/collect-edgar.yml)에서 실행
  const only: JobName[] = requested.length ? requested : ["fred", "eia", "ecos", "dart", "news", "dartfin", "krmarket", "krprice"];

  try {
    const reports = await runCollectors(only);
    console.log("[collect]", JSON.stringify(reports));
    return NextResponse.json({ ranAt: new Date().toISOString(), reports });
  } catch (e) {
    console.error("[collect] fatal", (e as Error).message);
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
