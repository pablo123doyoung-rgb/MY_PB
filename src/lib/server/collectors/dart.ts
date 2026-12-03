import { env } from "../env";
import { compact, dashed, getJson, kstDate, type Collector, type FilingRow } from "./types";

/**
 * Open DART 공시 목록. 실적·기업 렌즈: 정기보고서(A), 주요사항(B), 거래소 공시(I).
 * 상장사(유가 Y, 코스닥 K)만 저장. 하루 한도(2만 건) 대비 호출 수는 수십 건 수준.
 */
const TYPES = ["A", "B", "I"] as const;
const MAX_PAGES = 10;

interface DartList {
  status: string;
  message: string;
  total_page?: number;
  list?: {
    corp_code: string;
    corp_name: string;
    stock_code: string;
    corp_cls: string;
    report_nm: string;
    rcept_no: string;
    flr_nm: string;
    rcept_dt: string;
    rm: string;
  }[];
}

export const dart: Collector = {
  name: "dart",
  label: "Open DART (국내 공시)",
  missing: () => (env.dart ? null : "OPEN_DART_API_KEY 없음"),
  async run() {
    const rows: FilingRow[] = [];
    const warnings: string[] = [];
    const bgn = compact(kstDate(-1)); // 어제~오늘
    const end = compact(kstDate(0));
    for (const ty of TYPES) {
      for (let page = 1; page <= MAX_PAGES; page++) {
        const p = new URLSearchParams({
          crtfc_key: env.dart!,
          bgn_de: bgn,
          end_de: end,
          pblntf_ty: ty,
          page_no: String(page),
          page_count: "100",
        });
        try {
          const data = await getJson<DartList>(`https://opendart.fss.or.kr/api/list.json?${p}`);
          if (data.status === "013") break; // 조회된 데이터 없음
          if (data.status !== "000") throw new Error(`${data.status} ${data.message}`);
          for (const r of data.list ?? []) {
            if (r.corp_cls !== "Y" && r.corp_cls !== "K") continue;
            rows.push({
              source: "dart",
              external_id: r.rcept_no,
              company: r.corp_name,
              ticker: r.stock_code || null,
              form: r.report_nm.trim(),
              title: r.report_nm.trim(),
              filed_at: `${dashed(r.rcept_dt)}T00:00:00+09:00`,
              url: `https://dart.fss.or.kr/dsaf001/main.do?rcpNo=${r.rcept_no}`,
              meta: { type: ty, corp_cls: r.corp_cls, corp_code: r.corp_code, filer: r.flr_nm, rm: r.rm },
            });
          }
          if (!data.total_page || page >= data.total_page) break;
        } catch (e) {
          warnings.push(`${ty}-${page}: ${(e as Error).message}`);
          break;
        }
      }
    }
    if (rows.length === 0 && warnings.length) throw new Error(warnings.join(" / "));
    const { upsertChunks } = await import("../db");
    const n = rows.length ? await upsertChunks("filings", rows, "source,external_id") : 0;
    return { rows: n, warnings };
  },
};
