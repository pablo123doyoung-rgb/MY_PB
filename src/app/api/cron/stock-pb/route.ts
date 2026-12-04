import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/server/env";
import { runStockPB } from "@/lib/server/stock-pb";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * 종목 PB 예비 실행 (Vercel Cron). 주 실행은 GitHub Actions(stock-pb.yml)이고,
 * 오늘 아직 판단하지 않은 섹터만 시간 안에서 채운다.
 */
export async function GET(req: NextRequest) {
  if (!env.cronSecret || req.headers.get("authorization") !== `Bearer ${env.cronSecret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const result = await runStockPB({ skipDone: true, budgetMs: 200_000, concurrency: 5 });
  return NextResponse.json(result);
}
