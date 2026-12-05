export type JobName = "fred" | "ecos" | "eia" | "dart" | "edgar" | "news" | "dartfin" | "krmarket" | "krprice" | "krlist" | "kretf" | "dartfinall" | "secfin";

export interface CollectResult {
  rows: number;
  /** 일부 시리즈만 실패했을 때 남기는 메모 (전체 실패는 throw) */
  warnings: string[];
}

export interface Collector {
  name: JobName;
  label: string;
  /** 필요한 키가 없으면 이유를 돌려주고 건너뜀 */
  missing(): string | null;
  run(): Promise<CollectResult>;
}

export interface ObservationRow extends Record<string, unknown> {
  source: string;
  series_id: string;
  observed_on: string; // YYYY-MM-DD
  value: number | null;
  unit: string | null;
  meta: Record<string, unknown>;
}

export interface FilingRow extends Record<string, unknown> {
  source: "dart" | "edgar";
  external_id: string;
  company: string;
  ticker: string | null;
  form: string | null;
  title: string;
  filed_at: string; // ISO
  url: string | null;
  meta: Record<string, unknown>;
}

/** 한국 시간 기준 날짜 문자열 */
export function kstDate(offsetDays = 0): string {
  const d = new Date(Date.now() + 9 * 3600_000 + offsetDays * 86_400_000);
  return d.toISOString().slice(0, 10);
}

export const compact = (isoDate: string) => isoDate.replaceAll("-", "");
export const dashed = (ymd: string) => `${ymd.slice(0, 4)}-${ymd.slice(4, 6)}-${ymd.slice(6, 8)}`;

export async function getJson<T>(url: string, init?: RequestInit, timeoutMs = 20_000): Promise<T> {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs), cache: "no-store" });
  if (!res.ok) {
    // 응답 본문에 키가 섞여 나올 수 있어 URL은 남기지 않음
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as T;
}

export function toNumber(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  const n = typeof v === "number" ? v : Number(String(v).replaceAll(",", ""));
  return Number.isFinite(n) ? n : null;
}
