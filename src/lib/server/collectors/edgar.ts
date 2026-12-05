import { request } from "node:https";
import { gunzipSync, inflateSync } from "node:zlib";
import { STOCKS } from "@/lib/mock/stocks";
import { env } from "../env";
import { kstDate, type Collector, type FilingRow } from "./types";

/**
 * SEC 전용 GET. Node 기본 fetch는 sec-fetch-* 같은 브라우저용 헤더를 덧붙여
 * SEC 방화벽이 403을 주는 경우가 있어, 헤더를 직접 통제하는 https 모듈을 사용.
 */
export function secGetJson<T>(url: string, ua: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const req = request(
      url,
      { method: "GET", headers: { "User-Agent": ua, "Accept-Encoding": "gzip, deflate", Accept: "application/json" }, timeout: 20_000 },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (c: Buffer) => chunks.push(c));
        res.on("end", () => {
          let buf = Buffer.concat(chunks);
          try {
            const enc = res.headers["content-encoding"];
            if (enc === "gzip") buf = gunzipSync(buf);
            else if (enc === "deflate") buf = inflateSync(buf);
          } catch {
            /* 압축 해제 실패 시 원본 사용 */
          }
          const text = buf.toString("utf8");
          if (res.statusCode !== 200) {
            // 차단 페이지의 사유 문구를 짧게 남김 (진단용)
            const reason = text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
            reject(new Error(`HTTP ${res.statusCode}${reason ? ` (${reason})` : ""}`));
            return;
          }
          try {
            resolve(JSON.parse(text) as T);
          } catch {
            reject(new Error("JSON 해석 실패"));
          }
        });
      },
    );
    req.on("timeout", () => req.destroy(new Error("시간 초과")));
    req.on("error", reject);
    req.end();
  });
}

/**
 * SEC EDGAR. 실적·기업 렌즈: 관심 미국 종목의 8-K·10-Q·10-K·6-K.
 * 키는 없고 User-Agent에 연락처를 넣어야 하며, 초당 10건 이하로 호출.
 */
/** 관심 종목 CIK (SEC 종목표를 못 받을 때 대비) */
const KNOWN_CIK: Record<string, number> = {
  NVDA: 1045810,
  AAPL: 320193,
  MSFT: 789019,
  TSLA: 1318605,
  AMD: 2488,
  GOOGL: 1652044,
  AMZN: 1018724,
  AVGO: 1730168,
};

const FORMS = new Set(["8-K", "10-Q", "10-K", "6-K", "20-F"]);
const LOOKBACK_DAYS = 7;

interface TickerMap {
  [k: string]: { cik_str: number; ticker: string; title: string };
}
interface Submissions {
  name: string;
  filings: {
    recent: {
      accessionNumber: string[];
      filingDate: string[];
      acceptanceDateTime: string[];
      form: string[];
      primaryDocument: string[];
      primaryDocDescription: string[];
    };
  };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const edgar: Collector = {
  name: "edgar",
  label: "SEC EDGAR (미국 공시)",
  missing: () => (env.secEmail ? null : "SEC_CONTACT_EMAIL 없음"),
  async run() {
    // SEC 권장 형식: "이름(서비스명) 연락이메일"
    const ua = `MYPB Doyoung Kim ${env.secEmail}`;
    const tickers = STOCKS.filter((s) => s.country === "US").map((s) => s.ticker);
    const rows: FilingRow[] = [];
    const warnings: string[] = [];

    const cikOf = new Map<string, number>(Object.entries(KNOWN_CIK));
    try {
      const map = await secGetJson<TickerMap>("https://www.sec.gov/files/company_tickers.json", ua);
      for (const v of Object.values(map)) cikOf.set(v.ticker.toUpperCase(), v.cik_str);
    } catch (e) {
      warnings.push(`종목표: ${(e as Error).message} (내장 CIK 사용)`);
    }
    const since = kstDate(-LOOKBACK_DAYS);
    for (const t of tickers) {
      const cik = cikOf.get(t.toUpperCase());
      if (!cik) {
        warnings.push(`${t}: CIK 없음`);
        continue;
      }
      const cik10 = String(cik).padStart(10, "0");
      try {
        const sub = await secGetJson<Submissions>(`https://data.sec.gov/submissions/CIK${cik10}.json`, ua);
        const r = sub.filings.recent;
        for (let i = 0; i < r.form.length; i++) {
          if (r.filingDate[i] < since) break; // 최신순 정렬
          if (!FORMS.has(r.form[i])) continue;
          const acc = r.accessionNumber[i];
          rows.push({
            source: "edgar",
            external_id: acc,
            company: sub.name,
            ticker: t,
            form: r.form[i],
            title: r.primaryDocDescription[i] || r.form[i],
            filed_at: r.acceptanceDateTime[i] || `${r.filingDate[i]}T00:00:00Z`,
            url: `https://www.sec.gov/Archives/edgar/data/${cik}/${acc.replaceAll("-", "")}/${r.primaryDocument[i]}`,
            meta: { cik },
          });
        }
      } catch (e) {
        warnings.push(`${t}: ${(e as Error).message}`);
      }
      await sleep(400); // 공용 서버 IP라 여유 있게 (초당 3건 이하)
    }
    if (rows.length === 0 && warnings.length >= tickers.length) throw new Error(warnings.join(" / "));
    const { upsertChunks } = await import("../db");
    const n = rows.length ? await upsertChunks("filings", rows, "source,external_id") : 0;
    return { rows: n, warnings };
  },
};
