import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Currency, Impact, Importance, Rating, Stance } from "@/lib/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/* ───────── 숫자 포맷 ───────── */

export function fmtNum(v: number, decimals = 0) {
  return v.toLocaleString("ko-KR", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

export function fmtPrice(v: number, currency: Currency) {
  return currency === "KRW" ? `${fmtNum(v, 0)}원` : `$${fmtNum(v, 2)}`;
}

export function fmtPriceBare(v: number, currency: Currency) {
  return currency === "KRW" ? fmtNum(v, 0) : fmtNum(v, 2);
}

export function fmtSigned(v: number, decimals = 2) {
  const s = fmtNum(Math.abs(v), decimals);
  return v > 0 ? `+${s}` : v < 0 ? `-${s}` : s;
}

export function fmtPct(v: number, decimals = 2) {
  return `${fmtSigned(v, decimals)}%`;
}

/** KRW 억원 단위 → "512조 3,400억" */
export function fmtKrwEok(eok: number) {
  const jo = Math.floor(eok / 10000);
  const rest = Math.round(eok % 10000);
  if (jo === 0) return `${fmtNum(rest)}억원`;
  return rest === 0 ? `${fmtNum(jo)}조원` : `${fmtNum(jo)}조 ${fmtNum(rest)}억원`;
}

export function fmtMarketCap(v: number, currency: Currency) {
  if (currency === "KRW") return fmtKrwEok(v);
  return v >= 1000 ? `$${fmtNum(v / 1000, 2)}T` : `$${fmtNum(v, 1)}B`;
}

export function fmtTradingValue(v: number, currency: Currency) {
  if (currency === "KRW") return fmtKrwEok(v);
  return v >= 1000 ? `$${fmtNum(v / 1000, 1)}B` : `$${fmtNum(v)}M`;
}

export function fmtVolume(v: number) {
  if (v >= 1e8) return `${fmtNum(v / 1e8, 2)}억주`;
  if (v >= 1e4) return `${fmtNum(v / 1e4, 0)}만주`;
  return `${fmtNum(v)}주`;
}

/* ───────── 날짜 ───────── */

const KST = "Asia/Seoul";

export function fmtDate(iso: string, opts: Intl.DateTimeFormatOptions = {}) {
  return new Date(iso.length === 10 ? `${iso}T00:00:00+09:00` : iso).toLocaleDateString("ko-KR", {
    timeZone: KST,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    ...opts,
  });
}

export function fmtDateLong(iso: string) {
  return new Date(iso.length === 10 ? `${iso}T00:00:00+09:00` : iso).toLocaleDateString("ko-KR", {
    timeZone: KST,
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "short",
  });
}

export function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString("ko-KR", { timeZone: KST, hour: "2-digit", minute: "2-digit", hour12: false });
}

export function fmtDateTime(iso: string) {
  return `${fmtDate(iso)} ${fmtTime(iso)}`;
}

/** 기준 시각 표시: 일별 데이터(자정 기준)는 날짜만, 그 외는 날짜+시각 */
export function fmtAsOf(iso: string, short = false) {
  const t = fmtTime(iso);
  if (t === "00:00") return short ? fmtDate(iso, { year: undefined }) : fmtDate(iso);
  return short ? t : fmtDateTime(iso);
}

export function toISODate(d: Date) {
  const k = new Date(d.toLocaleString("en-US", { timeZone: KST }));
  return `${k.getFullYear()}-${String(k.getMonth() + 1).padStart(2, "0")}-${String(k.getDate()).padStart(2, "0")}`;
}

export function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T12:00:00+09:00`);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}

export function dayOfWeek(iso: string) {
  return new Date(`${iso}T12:00:00+09:00`).getDay();
}

export function relativeTime(iso: string, now: string) {
  const diff = (new Date(now).getTime() - new Date(iso).getTime()) / 60000;
  if (diff < 1) return "방금";
  if (diff < 60) return `${Math.round(diff)}분 전`;
  if (diff < 60 * 24) return `${Math.round(diff / 60)}시간 전`;
  return `${Math.round(diff / 1440)}일 전`;
}

/* ───────── 라벨 ───────── */

export const STANCE_LABEL: Record<Stance, string> = {
  very_positive: "매우 긍정적",
  positive: "긍정적",
  neutral: "중립",
  negative: "부정적",
  very_negative: "매우 부정적",
};

export const STANCE_ORDER: Stance[] = ["very_negative", "negative", "neutral", "positive", "very_positive"];

export const IMPACT_LABEL: Record<Impact, string> = { positive: "긍정적", neutral: "중립적", negative: "부정적" };
export const IMPORTANCE_LABEL: Record<Importance, string> = { high: "높음", medium: "보통", low: "낮음" };

export const RATING_LABEL: Record<Rating, string> = {
  strong_buy: "적극 매수",
  buy: "매수",
  hold: "중립",
  sell: "매도",
  strong_sell: "적극 매도",
};

export function changeTone(v: number): "up" | "down" | "flat" {
  return v > 0 ? "up" : v < 0 ? "down" : "flat";
}

/* ───────── 결정적 난수 (Mock 시계열용) ───────── */

export function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashStr(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * end 값에서 끝나는 랜덤워크 시계열. drift는 전체 구간의 누적 변화율(예: 0.25 = +25%).
 */
export function walkSeries(seed: number, n: number, end: number, vol = 0.012, drift = 0) {
  const rnd = seeded(seed);
  const raw: number[] = [1];
  for (let i = 1; i < n; i++) {
    const shock = (rnd() - 0.5) * 2 * vol;
    raw.push(raw[i - 1] * (1 + shock + drift / n));
  }
  const k = end / raw[n - 1];
  return raw.map((x) => x * k);
}

/** 지표 목록에서 가장 최근 기준일보다 며칠 뒤처졌는지 — 주간 발표·지연 지표를 표시하는 데 씀 */
export function lagDays(updatedAt: string, newest: number) {
  const t = Date.parse(updatedAt);
  return Number.isFinite(t) && Number.isFinite(newest) ? Math.round((newest - t) / 86_400_000) : 0;
}
export const newestOf = (list: { updatedAt: string }[]) => Math.max(...list.map((x) => Date.parse(x.updatedAt)).filter(Number.isFinite));
/** 이 일수보다 뒤처지면 '지연'으로 표시 (주말 포함 여유) */
export const STALE_LAG_DAYS = 4;
