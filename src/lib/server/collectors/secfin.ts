import { US_STOCKS } from "@/lib/global-universe";
import { env } from "../env";
import { secGetJson } from "./edgar";
import { kstDate, type Collector, type ObservationRow } from "./types";

/**
 * 나스닥100 분기 실적 — SEC XBRL (companyconcept). 공개 정부 데이터.
 * 회사마다 매출 태그가 달라 여러 후보를 차례로 시도한다. 금액 단위: 백만 달러.
 */
const REV_TAGS = ["RevenueFromContractWithCustomerExcludingAssessedTax", "Revenues", "SalesRevenueNet", "RevenuesNetOfInterestExpense"];
const OP_TAGS = ["OperatingIncomeLoss"];
const NET_TAGS = ["NetIncomeLoss"];

interface Concept {
  units?: Record<string, { end: string; val: number; frame?: string; form?: string; fy?: number; fp?: string }[]>;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 분기(3개월) 값만 골라 {CY2026Q3: 값} */
function quarterly(c: Concept | null) {
  const out = new Map<string, { val: number; end: string }>();
  for (const f of c?.units?.USD ?? []) if (f.frame && /^CY\d{4}Q[1-4]$/.test(f.frame)) out.set(f.frame, { val: f.val, end: f.end });
  return out;
}

export const secFin: Collector = {
  name: "secfin",
  label: "미국 종목 분기 실적 (SEC XBRL)",
  missing: () => (env.secEmail ? null : "SEC_CONTACT_EMAIL 없음"),
  async run() {
    const ua = `MYPB Doyoung Kim ${env.secEmail}`;
    const warnings: string[] = [];
    const get = async <T,>(url: string): Promise<T | null> => {
      for (let a = 0; a < 3; a++) {
        try {
          return await secGetJson<T>(url, ua);
        } catch (e) {
          const m = (e as Error).message;
          if (/404/.test(m)) return null;
          if (a === 2) throw e;
          await sleep(/403|429|Rate/i.test(m) ? 12_000 : 2_000);
        }
      }
      return null;
    };
    const map = await get<Record<string, { cik_str: number; ticker: string }>>("https://www.sec.gov/files/company_tickers.json");
    if (!map) throw new Error("SEC 종목표를 받지 못했습니다");
    const cik = new Map(Object.values(map).map((r) => [r.ticker.toUpperCase(), String(r.cik_str).padStart(10, "0")]));
    const today = kstDate(0);
    const rows: ObservationRow[] = [];
    for (const s of US_STOCKS) {
      const id = cik.get(s.ticker.replace(".", "-"));
      if (!id) {
        warnings.push(`${s.ticker}: CIK 없음`);
        continue;
      }
      try {
        const pick = async (tags: string[]) => {
          for (const t of tags) {
            const q = quarterly(await get<Concept>(`https://data.sec.gov/api/xbrl/companyconcept/CIK${id}/us-gaap/${t}.json`));
            await sleep(150);
            if (q.size) return q;
          }
          return new Map<string, { val: number; end: string }>();
        };
        const rev = await pick(REV_TAGS);
        const op = await pick(OP_TAGS);
        const net = await pick(NET_TAGS);
        const frames = [...new Set([...rev.keys(), ...op.keys()])].sort();
        const last = frames.at(-1);
        if (!last) {
          warnings.push(`${s.ticker}: 분기 실적 없음`);
          continue;
        }
        const [, y, q] = last.match(/^CY(\d{4})Q(\d)$/)!;
        const prevKey = `CY${Number(y) - 1}Q${q}`;
        const m = (v?: number) => (v === undefined ? null : Math.round(v / 1e5) / 10); // 백만 달러, 소수 1자리
        const yoy = (a?: number, b?: number) => (a === undefined || b === undefined || b === 0 ? null : Math.round(((a - b) / Math.abs(b)) * 1000) / 10);
        const r = rev.get(last)?.val;
        const o = op.get(last)?.val;
        rows.push({
          source: "sec_fin",
          series_id: s.ticker,
          observed_on: today,
          value: r ?? null,
          unit: "USD",
          meta: {
            period: `${y} ${q}분기`,
            end: rev.get(last)?.end ?? op.get(last)?.end ?? null,
            revenueQ: m(r),
            revenueYoY: yoy(r, rev.get(prevKey)?.val),
            opQ: m(o),
            opYoY: yoy(o, op.get(prevKey)?.val),
            opMargin: r && o !== undefined ? Math.round((o / r) * 1000) / 10 : null,
            netQ: m(net.get(last)?.val),
          },
        });
      } catch (e) {
        warnings.push(`${s.ticker}: ${(e as Error).message.slice(0, 80)}`);
      }
    }
    const { upsertChunks } = await import("../db");
    const n = await upsertChunks("observations", rows, "source,series_id,observed_on");
    return { rows: n, warnings: [`${rows.length}/${US_STOCKS.length}종목`, ...warnings.slice(0, 12)] };
  },
};
