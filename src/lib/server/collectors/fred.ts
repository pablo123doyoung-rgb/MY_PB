import { env } from "../env";
import { getJson, kstDate, toNumber, type Collector, type ObservationRow } from "./types";

/**
 * FRED (세인트루이스 연준). 매크로 렌즈: 금리·물가·고용·달러.
 * 제3자 저작권이 걸린 시리즈(ICE 채권지수, CBOE VIX, S&P 지수 등)는 일부러 넣지 않음.
 */
const SERIES: { id: string; label: string; unit: string; lookbackDays: number }[] = [
  { id: "DGS10", label: "미 국채 10년", unit: "%", lookbackDays: 120 },
  { id: "DGS2", label: "미 국채 2년", unit: "%", lookbackDays: 120 },
  { id: "T10Y2Y", label: "10년-2년 금리차", unit: "%p", lookbackDays: 120 },
  { id: "DFF", label: "연방기금 실효금리", unit: "%", lookbackDays: 120 },
  { id: "DEXKOUS", label: "원/달러 (연준 H.10)", unit: "원", lookbackDays: 120 },
  { id: "DTWEXBGS", label: "달러 지수 (광의)", unit: "index", lookbackDays: 120 },
  { id: "DCOILWTICO", label: "WTI 현물", unit: "$/bbl", lookbackDays: 120 },
  { id: "CPIAUCSL", label: "미 CPI", unit: "index", lookbackDays: 800 },
  { id: "PCEPILFE", label: "미 근원 PCE", unit: "index", lookbackDays: 800 },
  { id: "UNRATE", label: "미 실업률", unit: "%", lookbackDays: 800 },
];

interface FredResponse {
  observations?: { date: string; value: string }[];
  error_message?: string;
}

export const fred: Collector = {
  name: "fred",
  label: "FRED (미국 금리·물가)",
  missing: () => (env.fred ? null : "FRED_API_KEY 없음"),
  async run() {
    const rows: ObservationRow[] = [];
    const warnings: string[] = [];
    for (const s of SERIES) {
      const params = new URLSearchParams({
        series_id: s.id,
        api_key: env.fred!,
        file_type: "json",
        observation_start: kstDate(-s.lookbackDays),
      });
      try {
        const data = await getJson<FredResponse>(`https://api.stlouisfed.org/fred/series/observations?${params}`);
        if (!data.observations) throw new Error(data.error_message ?? "응답 형식 오류");
        for (const o of data.observations) {
          const value = o.value === "." ? null : toNumber(o.value);
          if (value === null) continue; // 휴일 등 결측
          rows.push({ source: "fred", series_id: s.id, observed_on: o.date, value, unit: s.unit, meta: { label: s.label } });
        }
      } catch (e) {
        warnings.push(`${s.id}: ${(e as Error).message}`);
      }
    }
    if (rows.length === 0 && warnings.length) throw new Error(warnings.join(" / "));
    const { upsertChunks } = await import("../db");
    const n = await upsertChunks("observations", rows, "source,series_id,observed_on");
    return { rows: n, warnings };
  },
};
