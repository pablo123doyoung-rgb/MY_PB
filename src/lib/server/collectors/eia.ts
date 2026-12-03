import { env } from "../env";
import { getJson, kstDate, toNumber, type Collector, type ObservationRow } from "./types";

/**
 * 미국 EIA. 매크로 렌즈: 유가(WTI·브렌트 현물)와 주간 원유재고.
 */
const QUERIES: { route: string; frequency: "daily" | "weekly"; series: { id: string; label: string }[]; lookbackDays: number }[] = [
  {
    route: "petroleum/pri/spt",
    frequency: "daily",
    series: [
      { id: "RWTC", label: "WTI 현물 (쿠싱)" },
      { id: "RBRTE", label: "브렌트 현물" },
    ],
    lookbackDays: 120,
  },
  {
    route: "petroleum/stoc/wstk",
    frequency: "weekly",
    series: [{ id: "WCESTUS1", label: "미 상업용 원유재고 (SPR 제외)" }],
    lookbackDays: 400,
  },
];

interface EiaResponse {
  response?: { data?: { period: string; series: string; value: string | number | null; units?: string }[] };
  error?: string;
}

export const eia: Collector = {
  name: "eia",
  label: "EIA (유가·원유재고)",
  missing: () => (env.eia ? null : "EIA_API_KEY 없음"),
  async run() {
    const rows: ObservationRow[] = [];
    const warnings: string[] = [];
    for (const q of QUERIES) {
      const p = new URLSearchParams();
      p.set("api_key", env.eia!);
      p.set("frequency", q.frequency);
      p.append("data[0]", "value");
      for (const s of q.series) p.append("facets[series][]", s.id);
      p.set("start", kstDate(-q.lookbackDays));
      p.set("sort[0][column]", "period");
      p.set("sort[0][direction]", "desc");
      p.set("length", "1000");
      try {
        // EIA는 응답이 느릴 때가 있어 60초까지 기다리고 한 번 재시도
        let data: EiaResponse;
        try {
          data = await getJson<EiaResponse>(`https://api.eia.gov/v2/${q.route}/data/?${p}`, undefined, 60_000);
        } catch {
          await new Promise((r) => setTimeout(r, 3_000));
          data = await getJson<EiaResponse>(`https://api.eia.gov/v2/${q.route}/data/?${p}`, undefined, 60_000);
        }
        const list = data.response?.data;
        if (!list) throw new Error(data.error ?? "응답 형식 오류");
        for (const r of list) {
          const value = toNumber(r.value);
          if (value === null || !/^\d{4}-\d{2}-\d{2}$/.test(r.period)) continue;
          const label = q.series.find((s) => s.id === r.series)?.label ?? r.series;
          rows.push({ source: "eia", series_id: r.series, observed_on: r.period, value, unit: r.units ?? null, meta: { label } });
        }
      } catch (e) {
        warnings.push(`${q.route}: ${(e as Error).message}`);
      }
    }
    if (rows.length === 0 && warnings.length) throw new Error(warnings.join(" / "));
    const { upsertChunks } = await import("../db");
    const n = await upsertChunks("observations", rows, "source,series_id,observed_on");
    return { rows: n, warnings };
  },
};
