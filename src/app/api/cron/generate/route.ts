import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/server/env";
import { generateAndSave, notify } from "@/lib/server/generate";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** 매일 새벽 수집이 끝난 뒤 Vercel Cron이 호출 → 오늘 브리핑 초안 생성 */
export async function GET(req: NextRequest) {
  if (!env.cronSecret || req.headers.get("authorization") !== `Bearer ${env.cronSecret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  try {
    const result = await generateAndSave();
    console.log("[generate]", JSON.stringify(result));
    return NextResponse.json(result);
  } catch (e) {
    const msg = (e as Error).message;
    console.error("[generate] 실패", msg);
    await notify(`[MY PB] 브리핑 생성 실패: ${msg.slice(0, 300)}`);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
