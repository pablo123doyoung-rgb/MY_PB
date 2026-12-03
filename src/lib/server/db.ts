import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "./env";

let client: SupabaseClient | null = null;

/** secret key로 접속하는 서버 전용 클라이언트. 키가 없으면 null. */
export function db(): SupabaseClient | null {
  if (!env.supabaseUrl || !env.supabaseSecret) return null;
  if (!client) {
    client = createClient(env.supabaseUrl, env.supabaseSecret, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}

/** 큰 배열을 나눠서 upsert (요청 크기 제한 회피) */
export async function upsertChunks(
  table: string,
  rows: Record<string, unknown>[],
  onConflict: string,
  size = 500,
): Promise<number> {
  const c = db();
  if (!c) throw new Error("Supabase가 설정되지 않았습니다 (SUPABASE_URL / SUPABASE_SECRET_KEY).");
  let n = 0;
  for (let i = 0; i < rows.length; i += size) {
    const chunk = rows.slice(i, i + size);
    const { error } = await c.from(table).upsert(chunk, { onConflict, ignoreDuplicates: false });
    if (error) throw new Error(`${table} 저장 실패: ${error.message}`);
    n += chunk.length;
  }
  return n;
}
