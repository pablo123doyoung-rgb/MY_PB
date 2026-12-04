import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/server/env";
import { runCollectors } from "@/lib/server/collectors";
import { runPulse } from "@/lib/server/news-pulse";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** 뉴스 수집 + 주요 기사 PB 코멘트 (Vercel Cron 예비 실행, 하루 1회) */
export async function GET(req: NextRequest) {
  if (!env.cronSecret || req.headers.get("authorization") !== `Bearer ${env.cronSecret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const collected = await runCollectors(["news"]);
  const pulse = await runPulse().catch((e: Error) => ({ error: e.message }));
  return NextResponse.json({ collected, pulse });
}
