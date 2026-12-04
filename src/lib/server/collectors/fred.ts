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
  { id: "DEXJPUS", label: "엔/달러", unit: "엔", lookbackDays: 120 },
  { id: "DEXCHUS", label: "위안/달러", unit: "위안", lookbackDays: 120 },
  { id: "DFII10", label: "미 10년 실질금리(TIPS)", unit: "%", lookbackDays: 120 },
  { id: "T10YIE", label: "미 10년 기대인플레이션", unit: "%", lookbackDays: 120 },
  { id: "DGS3MO", label: "미 국채 3개월", unit: "%", lookbackDays: 120 },
  { id: "ICSA", label: "미 신규 실업수당 청구", unit: "건", lookbackDays: 400 },
  { id: "PAYEMS", label: "미 비농업 고용(천 명)", unit: "천 명", lookbackDays: 800 },
];

/** 앞으로 2주 동안의 미국 주요 경제지표 발표 일정 (FRED 발표 캘린더) */
const KEY_RELEASES = /(Consumer Price Index|Employment Situation|Personal Income and Outlays|Gross Domestic Product|Producer Price Index|Advance Monthly Sales for Retail|Job Openings and Labor Turnover|Unemployment Insurance Weekly Claims|FOMC|Industrial Production|Consumer Sentiment|Housing Starts)/i;
const RELEASE_KO: [RegExp, string][] = [
  [/Consumer Price Index/i, "미국 CPI(소비자물가)"],
  [/Employment Situation/i, "미국 고용보고서(비농업·실업률)"],
  [/Personal Income and Outlays/i, "미국 PCE 물가·개인소득"],
  [/Gross Domestic Product/i, "미국 GDP"],
  [/Producer Price Index/i, "미국 PPI(생산자물가)"],
  [/Retail/i, "미국 소매판매"],
  [/Job Openings/i, "미국 JOLTS(구인)"],
  [/Unemployment Insurance Weekly Claims/i, "미국 신규 실업수당 청구"],
  [/FOMC/i, "FOMC 관련 발표"],
  [/Industrial Production/i, "미국 산업생산"],
  [/Consumer Sentiment/i, "미시간대 소비자심리"],
  [/Housing Starts/i, "미국 주택착공"],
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
    // 발표 일정: source fred_cal, series_id = release_id, observed_on = 발표일, meta.name = 한국어 이름
    try {
      const p = new URLSearchParams({ api_key: env.fred!, file_type: "json", realtime_start: kstDate(-1), realtime_end: kstDate(14), include_release_dates_with_no_data: "true", limit: "1000" });
      const cal = await getJson<{ release_dates?: { release_id: number; release_name: string; date: string }[] }>(`https://api.stlouisfed.org/fred/releases/dates?${p}`);
      for (const r of cal.release_dates ?? []) {
        if (!KEY_RELEASES.test(r.release_name)) continue;
        const ko = RELEASE_KO.find(([re]) => re.test(r.release_name))?.[1] ?? r.release_name;
        rows.push({ source: "fred_cal", series_id: String(r.release_id), observed_on: r.date, value: 1, unit: null, meta: { name: ko, en: r.release_name } });
      }
    } catch (e) {
      warnings.push(`발표 일정: ${(e as Error).message}`);
    }
    if (rows.length === 0 && warnings.length) throw new Error(warnings.join(" / "));
    const { upsertChunks } = await import("../db");
    const n = await upsertChunks("observations", rows, "source,series_id,observed_on");
    return { rows: n, warnings };
  },
};
