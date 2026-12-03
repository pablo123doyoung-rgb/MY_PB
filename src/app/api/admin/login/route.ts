import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE, adminConfigured, loginToken } from "@/lib/server/admin-auth";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (!adminConfigured()) return NextResponse.json({ error: "ADMIN_PASSWORD가 설정되지 않았습니다." }, { status: 503 });
  const { password } = (await req.json().catch(() => ({}))) as { password?: string };
  const t = password ? loginToken(password) : null;
  if (!t) return NextResponse.json({ error: "비밀번호가 맞지 않습니다." }, { status: 401 });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, t, { httpOnly: true, secure: true, sameSite: "strict", path: "/", maxAge: 60 * 60 * 24 * 14 });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(ADMIN_COOKIE);
  return res;
}
