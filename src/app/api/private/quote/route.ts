import { NextResponse, type NextRequest } from "next/server";
import { isAdmin } from "@/lib/server/admin-auth";
import { kisConfigured, krIndex, krQuote, usQuote, type Quote } from "@/lib/server/kis";

export const dynamic = "force-dynamic";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 개인 모드 실시간 시세 — 관리자 로그인 쿠키가 있을 때만 응답 (공개 화면 비노출) */
export async function GET(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!kisConfigured()) return NextResponse.json({ error: "KIS_APP_KEY / KIS_APP_SECRET이 없습니다." }, { status: 503 });
  const sp = req.nextUrl.searchParams;
  const kr = (sp.get("kr") ?? "").split(",").filter((t) => /^\d{6}$/.test(t)).slice(0, 30);
  const us = (sp.get("us") ?? "").split(",").filter((t) => /^[A-Z.]{1,6}$/.test(t)).slice(0, 15);
  const wantIndex = sp.get("index") === "1";
  const quotes: Quote[] = [];
  const errors: string[] = [];
  for (const t of kr) {
    try {
      quotes.push(await krQuote(t));
    } catch (e) {
      errors.push(`${t}: ${(e as Error).message}`);
    }
    await sleep(70); // 초당 호출 제한 여유
  }
  for (const t of us) {
    try {
      quotes.push(await usQuote(t));
    } catch (e) {
      errors.push(`${t}: ${(e as Error).message}`);
    }
    await sleep(70);
  }
  const index = [];
  if (wantIndex) {
    for (const code of ["0001", "1001"] as const) {
      try {
        index.push({ ...(await krIndex(code)), name: code === "0001" ? "코스피" : "코스닥" });
      } catch (e) {
        errors.push(`index ${code}: ${(e as Error).message}`);
      }
    }
  }
  return NextResponse.json({ at: new Date().toISOString(), quotes, index, errors }, { headers: { "Cache-Control": "private, no-store" } });
}
