import { createHash, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

export const ADMIN_COOKIE = "mypb_admin";

function token(pw: string) {
  return createHash("sha256").update(`mypb-admin:${pw}`).digest("hex");
}

export function adminConfigured() {
  return Boolean(process.env.ADMIN_PASSWORD?.trim());
}

/** 비밀번호가 맞으면 쿠키에 넣을 토큰을 돌려줌 */
export function loginToken(password: string): string | null {
  const pw = process.env.ADMIN_PASSWORD?.trim();
  if (!pw) return null;
  const a = Buffer.from(token(password));
  const b = Buffer.from(token(pw));
  return a.length === b.length && timingSafeEqual(a, b) ? token(pw) : null;
}

export function isAdmin(req: NextRequest) {
  const pw = process.env.ADMIN_PASSWORD?.trim();
  const got = req.cookies.get(ADMIN_COOKIE)?.value;
  if (!pw || !got) return false;
  const a = Buffer.from(got);
  const b = Buffer.from(token(pw));
  return a.length === b.length && timingSafeEqual(a, b);
}
