import { STOCKS } from "@/lib/mock/stocks";
import { env } from "../env";
import { getJson, kstDate, type Collector, type FilingRow } from "./types";

/**
 * SEC EDGAR. 실적·기업 렌즈: 관심 미국 종목의 8-K·10-Q·10-K·6-K.
 * 키는 없고 User-Agent에 연락처를 넣어야 하며, 초당 10건 이하로 호출.
 */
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
    const headers = { "User-Agent": `MY PB ${env.secEmail}`, Accept: "application/json" };
    const tickers = STOCKS.filter((s) => s.country === "US").map((s) => s.ticker);
    const map = await getJson<TickerMap>("https://www.sec.gov/files/company_tickers.json", { headers });
    const cikOf = new Map(Object.values(map).map((v) => [v.ticker.toUpperCase(), v.cik_str]));
    const since = kstDate(-LOOKBACK_DAYS);

    const rows: FilingRow[] = [];
    const warnings: string[] = [];
    for (const t of tickers) {
      const cik = cikOf.get(t.toUpperCase());
      if (!cik) {
        warnings.push(`${t}: CIK 없음`);
        continue;
      }
      const cik10 = String(cik).padStart(10, "0");
      try {
        const sub = await getJson<Submissions>(`https://data.sec.gov/submissions/CIK${cik10}.json`, { headers });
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
      await sleep(150); // 초당 10건 제한 여유
    }
    if (rows.length === 0 && warnings.length === tickers.length) throw new Error(warnings.join(" / "));
    const { upsertChunks } = await import("../db");
    const n = rows.length ? await upsertChunks("filings", rows, "source,external_id") : 0;
    return { rows: n, warnings };
  },
};
