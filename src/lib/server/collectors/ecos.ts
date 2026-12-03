import { env } from "../env";
import { compact, dashed, getJson, kstDate, toNumber, type Collector, type ObservationRow } from "./types";

/**
 * 한국은행 ECOS. 매크로 렌즈: 기준금리·원/달러·국고채.
 * 요청 형식: /StatisticSearch/{키}/json/kr/{시작}/{끝}/{통계코드}/{주기}/{시작일}/{종료일}/{항목코드}
 */
const SERIES: { code: string; item: string; id: string; label: string; unit: string }[] = [
  { code: "722Y001", item: "0101000", id: "BOK_BASE_RATE", label: "한국은행 기준금리", unit: "%" },
  { code: "731Y001", item: "0000001", id: "KRW_USD", label: "원/달러 매매기준율", unit: "원" },
  { code: "817Y002", item: "010200000", id: "KTB_3Y", label: "국고채 3년", unit: "%" },
  { code: "817Y002", item: "010210000", id: "KTB_10Y", label: "국고채 10년", unit: "%" },
];

interface EcosResponse {
  StatisticSearch?: { row?: { TIME: string; DATA_VALUE: string; UNIT_NAME?: string }[] };
  RESULT?: { CODE: string; MESSAGE: string };
}

export const ecos: Collector = {
  name: "ecos",
  label: "한국은행 ECOS (기준금리·환율·국고채)",
  missing: () => (env.ecos ? null : "ECOS_API_KEY 없음"),
  async run() {
    const rows: ObservationRow[] = [];
    const warnings: string[] = [];
    const start = compact(kstDate(-90));
    const end = compact(kstDate(0));
    for (const s of SERIES) {
      const url = `https://ecos.bok.or.kr/api/StatisticSearch/${encodeURIComponent(env.ecos!)}/json/kr/1/200/${s.code}/D/${start}/${end}/${s.item}`;
      try {
        const data = await getJson<EcosResponse>(url);
        const list = data.StatisticSearch?.row;
        if (!list) {
          // INFO-200 = 해당 기간 데이터 없음 → 경고만
          throw new Error(data.RESULT ? `${data.RESULT.CODE} ${data.RESULT.MESSAGE}` : "응답 형식 오류");
        }
        for (const r of list) {
          const value = toNumber(r.DATA_VALUE);
          if (value === null || r.TIME.length !== 8) continue;
          rows.push({
            source: "ecos",
            series_id: s.id,
            observed_on: dashed(r.TIME),
            value,
            unit: s.unit,
            meta: { label: s.label, stat: s.code, item: s.item },
          });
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
