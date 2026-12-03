import { db } from "./db";

/**
 * 한국투자증권(KIS) Open API — 개인 모드 전용.
 * 본인 계좌의 무료 API는 본인 이용 범위라, 이 시세는 관리자 로그인한 운영자 화면에만 보여 준다.
 * 공개 화면·공개 PB 판단에는 쓰지 않는다.
 */
const BASE = process.env.KIS_ENV === "mock" ? "https://openapivts.koreainvestment.com:29443" : "https://openapi.koreainvestment.com:9443";

export function kisConfigured() {
  return Boolean(process.env.KIS_APP_KEY?.trim() && process.env.KIS_APP_SECRET?.trim());
}

let memToken: { token: string; exp: number } | null = null;

/** 접근 토큰: 24시간 유효, 발급은 1분에 1회 제한 → DB에 저장해 재사용 */
async function token(): Promise<string> {
  if (memToken && memToken.exp - Date.now() > 10 * 60_000) return memToken.token;
  const c = db();
  if (c) {
    const { data } = await c.from("observations").select("meta").eq("source", "kis_token").eq("series_id", "token").order("observed_on", { ascending: false }).limit(1).maybeSingle();
    const m = data?.meta as { token?: string; exp?: number } | undefined;
    if (m?.token && m.exp && m.exp - Date.now() > 10 * 60_000) {
      memToken = { token: m.token, exp: m.exp };
      return m.token;
    }
  }
  const res = await fetch(`${BASE}/oauth2/tokenP`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ grant_type: "client_credentials", appkey: process.env.KIS_APP_KEY!.trim(), appsecret: process.env.KIS_APP_SECRET!.trim() }),
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });
  const j = (await res.json()) as { access_token?: string; expires_in?: number; error_description?: string; msg1?: string };
  if (!res.ok || !j.access_token) throw new Error(`KIS 토큰 발급 실패: ${j.error_description ?? j.msg1 ?? res.status}`);
  memToken = { token: j.access_token, exp: Date.now() + (j.expires_in ?? 86_400) * 1000 };
  if (c) {
    await c.from("observations").upsert(
      { source: "kis_token", series_id: "token", observed_on: new Date().toISOString().slice(0, 10), value: 0, unit: null, meta: memToken },
      { onConflict: "source,series_id,observed_on" },
    );
  }
  return memToken.token;
}

async function call(path: string, trId: string, params: Record<string, string>) {
  const res = await fetch(`${BASE}${path}?${new URLSearchParams(params)}`, {
    headers: {
      "content-type": "application/json; charset=utf-8",
      authorization: `Bearer ${await token()}`,
      appkey: process.env.KIS_APP_KEY!.trim(),
      appsecret: process.env.KIS_APP_SECRET!.trim(),
      tr_id: trId,
      custtype: "P",
    },
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  });
  const j = (await res.json()) as { rt_cd?: string; msg1?: string; output?: Record<string, string> };
  if (!res.ok || j.rt_cd !== "0") throw new Error(j.msg1 ?? `HTTP ${res.status}`);
  return j.output ?? {};
}

const n = (v: string | undefined) => (v === undefined || v === "" ? null : Number(v));

export interface Quote {
  ticker: string;
  price: number | null;
  change: number | null;
  changePct: number | null;
  volume: number | null;
  tradingValueEok: number | null;
  per: number | null;
  pbr: number | null;
  marketCapEok: number | null;
  high52: number | null;
  low52: number | null;
  currency: "KRW" | "USD";
}

export async function krQuote(ticker: string): Promise<Quote> {
  const o = await call("/uapi/domestic-stock/v1/quotations/inquire-price", "FHKST01010100", { FID_COND_MRKT_DIV_CODE: "J", FID_INPUT_ISCD: ticker });
  return {
    ticker,
    price: n(o.stck_prpr),
    change: n(o.prdy_vrss),
    changePct: n(o.prdy_ctrt),
    volume: n(o.acml_vol),
    tradingValueEok: o.acml_tr_pbmn ? Math.round(Number(o.acml_tr_pbmn) / 1e8) : null,
    per: n(o.per),
    pbr: n(o.pbr),
    marketCapEok: n(o.hts_avls),
    high52: n(o.w52_hgpr),
    low52: n(o.w52_lwpr),
    currency: "KRW",
  };
}

const US_EXCH: Record<string, string> = { NVDA: "NAS", AAPL: "NAS", MSFT: "NAS", TSLA: "NAS", AMD: "NAS", GOOGL: "NAS", AMZN: "NAS", AVGO: "NAS", META: "NAS", MU: "NAS", TSM: "NYS" };

export async function usQuote(ticker: string): Promise<Quote> {
  const o = await call("/uapi/overseas-price/v1/quotations/price", "HHDFS00000300", { AUTH: "", EXCD: US_EXCH[ticker] ?? "NAS", SYMB: ticker });
  return { ticker, price: n(o.last), change: n(o.diff), changePct: n(o.rate), volume: n(o.tvol), tradingValueEok: null, per: null, pbr: null, marketCapEok: null, high52: null, low52: null, currency: "USD" };
}

export async function krIndex(code: "0001" | "1001") {
  const o = await call("/uapi/domestic-stock/v1/quotations/inquire-index-price", "FHPUP02100000", { FID_COND_MRKT_DIV_CODE: "U", FID_INPUT_ISCD: code });
  return { code, value: n(o.bstp_nmix_prpr), change: n(o.bstp_nmix_prdy_vrss), changePct: n(o.bstp_nmix_prdy_ctrt) };
}
