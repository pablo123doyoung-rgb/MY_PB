import { NextResponse, type NextRequest } from "next/server";
import { isAdmin } from "@/lib/server/admin-auth";
import { db } from "@/lib/server/db";
import { generateAndSave, kstToday } from "@/lib/server/generate";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** 관리자: 날짜별 초안/게시본 조회 */
export async function GET(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const c = db();
  if (!c) return NextResponse.json({ error: "Supabase 미설정" }, { status: 503 });
  const date = req.nextUrl.searchParams.get("date") ?? kstToday();
  const [{ data: row }, { data: list }] = await Promise.all([
    c.from("briefings").select("briefing_date,content,status,model,published_at,revised_at").eq("briefing_date", date).maybeSingle(),
    c.from("briefings").select("briefing_date,status").order("briefing_date", { ascending: false }).limit(14),
  ]);
  return NextResponse.json({ date, row, list: list ?? [] });
}

/** 관리자: 게시 / 게시 취소 / 다시 생성 */
export async function POST(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const c = db();
  if (!c) return NextResponse.json({ error: "Supabase 미설정" }, { status: 503 });
  const { action, date = kstToday() } = (await req.json().catch(() => ({}))) as { action?: string; date?: string };
  try {
    if (action === "generate") return NextResponse.json(await generateAndSave({ date, force: true }));
    if (action === "publish" || action === "unpublish") {
      const now = new Date().toISOString();
      const { error } = await c
        .from("briefings")
        .update(action === "publish" ? { status: "published", published_at: now } : { status: "draft" })
        .eq("briefing_date", date);
      if (error) throw new Error(error.message);
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: "알 수 없는 요청" }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
