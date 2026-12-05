import { KR_UNIVERSE } from "@/lib/kr-universe";
import { STOCKS } from "@/lib/mock/stocks";
import { env } from "../env";
import { compact, dashed, kstDate, toNumber, type Collector, type ObservationRow } from "./types";

/**
 * 국내 종목 일별 시세 — 공공데이터포털 '금융위원회_주식시세정보'.
 * 이용 조건(공공누리 4유형, 제3자 제공·재배포 금지) 때문에 이 데이터는
 * 관리자 로그인 화면(개인 모드)에서만 보여 주고, 공개 API로는 절대 내보내지 않는다.
 * 갱신: 기준일 다음 영업일 오후 1시 이후.
 */
const BASE = "https://apis.data.go.kr/1160100/GetStockSecuritiesInfoService_V2/getStockPriceInfo_V2";

interface Item {
  basDt: string;
  srtnCd: string;
  itmsNm: string;
  mrktCtg: string;
  clpr: string;
  vs: string;
  fltRt: string;
  mkp: string;
  hipr: string;
  lopr: string;
  trqu: string;
  trPrc: string;
  mrktTotAmt: string;
}
interface Resp {
  response?: { header?: { resultCode: string; resultMsg: string }; body?: { totalCount: number; items?: { item?: Item[] | Item } | "" } };
}

export function krPriceTickers() {
  return Array.from(new Set([...KR_UNIVERSE.map((s) => s.ticker), ...STOCKS.filter((s) => s.country === "KR").map((s) => s.ticker)]));
}

export async function query(params: Record<string, string>, base = BASE) {
  // Encoding 키(%2B 등)를 넣어도 동작하도록 한 번 풀어서 사용 (URLSearchParams가 다시 인코딩함)
  const key = env.dataGoKr!.includes("%") ? decodeURIComponent(env.dataGoKr!) : env.dataGoKr!;
  const p = new URLSearchParams({ serviceKey: key, resultType: "json", pageNo: "1", ...params });
  const res = await fetch(`${base}?${p}`, { signal: AbortSignal.timeout(50_000), cache: "no-store" });
  const text = await res.text();
  // 키 문제·차단은 XML이나 HTML로 오므로 본문 앞부분을 오류에 담아 원인을 알 수 있게 함
  if (!res.ok) throw new Error(`HTTP ${res.status} ${text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 120)}`);
  let j: Resp;
  try {
    j = JSON.parse(text) as Resp;
  } catch {
    throw new Error(`응답 형식 오류: ${text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 120)}`);
  }
  const h = j.response?.header;
  if (h && h.resultCode !== "00") throw new Error(`${h.resultCode} ${h.resultMsg}`);
  const items = j.response?.body?.items;
  const list = items && typeof items === "object" ? items.item : undefined;
  return { total: j.response?.body?.totalCount ?? 0, items: Array.isArray(list) ? list : list ? [list] : [] };
}

function toRow(it: Item): ObservationRow | null {
  const close = toNumber(it.clpr);
  const t = it.srtnCd?.replace(/^A/, "").trim();
  if (close === null || !/^\d{6}$/.test(t ?? "")) return null;
  const eok = (v: string) => {
    const n = toNumber(v);
    return n === null ? null : Math.round(n / 1e8);
  };
  return {
    source: "krx_px",
    series_id: t!,
    observed_on: dashed(it.basDt),
    value: close,
    unit: "원",
    meta: {
      name: it.itmsNm,
      market: it.mrktCtg,
      chg: toNumber(it.vs),
      pct: toNumber(it.fltRt),
      open: toNumber(it.mkp),
      high: toNumber(it.hipr),
      low: toNumber(it.lopr),
      vol: toNumber(it.trqu),
      valueEok: eok(it.trPrc),
      capEok: eok(it.mrktTotAmt),
    },
  };
}

export const krPrice: Collector = {
  name: "krprice",
  label: "국내 종목 시세 (개인 모드)",
  missing: () => (env.dataGoKr ? null : "DATA_GO_KR_KEY 없음"),
  async run() {
    const tickers = new Set(krPriceTickers());
    const warnings: string[] = [];
    const rows: ObservationRow[] = [];

    // 1) 최근 공개된 기준일 전 종목 한 번에 (최대 7일 전까지 거슬러 올라감)
    let latest: string | null = null;
    for (let back = 0; back <= 7 && !latest; back++) {
      const d = compact(kstDate(-back));
      try {
        const r = await query({ basDt: d, numOfRows: "4000" });
        if (r.total > 0) {
          latest = d;
          for (const it of r.items) if (tickers.has(it.srtnCd?.replace(/^A/, ""))) rows.push(toRow(it)!);
        }
      } catch (e) {
        warnings.push(`${d}: ${(e as Error).message}`);
        if (/SERVICE_KEY|등록되지|LIMITED|HTTP 40[13]/.test((e as Error).message)) break; // 키·접근 문제면 날짜를 바꿔도 같음
      }
    }
    if (!latest) throw new Error(`시세 기준일을 찾지 못했습니다 (${warnings.slice(0, 2).join(" / ")})`);

    // 2) 1년 치가 없는 종목은 과거 시세를 채움 (처음 한 번 + 새 종목)
    const { db } = await import("../db");
    const c = db()!;
    const { data: have } = await c.from("observations").select("series_id").eq("source", "krx_px").gte("observed_on", kstDate(-300)).limit(50_000);
    const cnt = new Map<string, number>();
    for (const r of have ?? []) cnt.set(r.series_id, (cnt.get(r.series_id) ?? 0) + 1);
    const need = [...tickers].filter((t) => (cnt.get(t) ?? 0) < 150);
    const started = Date.now();
    for (let i = 0; i < need.length && Date.now() - started < 150_000; i += 6) {
      await Promise.all(
        need.slice(i, i + 6).map(async (t) => {
          try {
            const r = await query({ likeSrtnCd: t, beginBasDt: compact(kstDate(-380)), numOfRows: "400" });
            for (const it of r.items) if (it.srtnCd?.replace(/^A/, "") === t) rows.push(toRow(it)!);
          } catch (e) {
            warnings.push(`${t} 과거 시세: ${(e as Error).message}`);
          }
        }),
      );
    }

    const seen = new Set<string>();
    const unique = rows.filter((r) => r && !seen.has(`${r.series_id}|${r.observed_on}`) && seen.add(`${r.series_id}|${r.observed_on}`));
    const { upsertChunks } = await import("../db");
    const n = await upsertChunks("observations", unique, "source,series_id,observed_on");
    return { rows: n, warnings: [`기준일 ${dashed(latest)}`, ...warnings].slice(0, 12) };
  },
};
