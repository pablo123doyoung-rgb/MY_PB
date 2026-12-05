import { unzipSync } from "fflate";
import { KR_UNIVERSE } from "@/lib/kr-universe";
import { env } from "../env";
import {
  compact,
  dashed,
  getJson,
  kstDate,
  toNumber,
  type Collector,
  type ObservationRow,
} from "./types";

/* ═══════════ 국내 종목 유니버스 + 분기 재무 (Open DART) ═══════════ */

const REPORT_END: Record<string, string> = {
  "11013": "03-31",
  "11012": "06-30",
  "11014": "09-30",
  "11011": "12-31",
};
const REPORT_LABEL: Record<string, string> = {
  "11013": "1분기",
  "11012": "반기",
  "11014": "3분기",
  "11011": "사업보고서",
};
// 회사·보고서마다 계정 이름이 조금씩 달라 별칭까지 받아 둔다 (읽을 때 kr-data.ts에서 하나로 합침)
const ACCOUNTS = new Set([
  "매출액",
  "수익(매출액)",
  "영업수익",
  "영업이익",
  "영업이익(손실)",
  "당기순이익",
  "당기순이익(손실)",
  "분기순이익",
  "분기순이익(손실)",
  "반기순이익",
  "반기순이익(손실)",
  "자산총계",
  "부채총계",
  "자본총계",
  "이익잉여금",
]);

/** 지금 시점에 공시돼 있을 가능성이 높은 보고서 순서 (법정 제출기한 기준) */
function reportCandidates(): [number, string][] {
  const now = new Date(Date.now() + 9 * 3600_000);
  const y = now.getUTCFullYear();
  const md = (now.getUTCMonth() + 1) * 100 + now.getUTCDate();
  if (md >= 1120)
    return [
      [y, "11014"],
      [y, "11012"],
    ];
  if (md >= 820)
    return [
      [y, "11012"],
      [y, "11013"],
    ];
  if (md >= 520)
    return [
      [y, "11013"],
      [y - 1, "11011"],
    ];
  if (md >= 405)
    return [
      [y - 1, "11011"],
      [y - 1, "11014"],
    ];
  return [
    [y - 1, "11014"],
    [y - 1, "11012"],
  ];
}

interface MultiRow {
  stock_code?: string;
  corp_code?: string;
  account_nm: string;
  fs_div: string;
  sj_div: string;
  thstrm_amount?: string;
  thstrm_add_amount?: string;
  frmtrm_amount?: string;
  frmtrm_add_amount?: string;
  bfefrmtrm_amount?: string;
}

async function corpCodes(
  warnings: string[],
): Promise<Map<string, { corp: string; name: string }>> {
  // 1) 이전에 확인해 둔 고유번호 재사용
  const { db } = await import("../db");
  const c = db();
  const map = new Map<string, { corp: string; name: string }>();
  if (c) {
    const { data } = await c
      .from("observations")
      .select("series_id,meta,observed_on")
      .eq("source", "kr_universe")
      .gte("observed_on", kstDate(-30))
      .order("observed_on", { ascending: false })
      .limit(2000);
    for (const r of data ?? []) {
      const m = r.meta as { corp_code?: string; dart_name?: string };
      if (m?.corp_code && !map.has(r.series_id))
        map.set(r.series_id, { corp: m.corp_code, name: m.dart_name ?? "" });
    }
  }
  const missing = () => KR_UNIVERSE.filter((s) => !map.has(s.ticker));
  if (!missing().length) return map;

  // 2) 최근 3개월 정기공시 목록(list.json)에서 종목코드↔고유번호 확인 — 상장사는 분기마다 보고서를 내므로 거의 다 잡힘.
  //    (고유번호 전체 파일은 해외 서버에서 받기 너무 느려 쓰지 않음)
  const want = new Set(missing().map((s) => s.ticker));
  const bgn = compact(kstDate(-88));
  const end = compact(kstDate(0));
  for (const cls of ["Y", "K"]) {
    let total = 1;
    for (let page = 1; page <= total && want.size; page += 6) {
      const pages = Array.from({ length: 6 }, (_, i) => page + i).filter(
        (p) => p <= total || page === 1,
      );
      const results = await Promise.all(
        pages.map((pg) =>
          getJson<{
            status: string;
            message: string;
            total_page?: number;
            list?: {
              corp_code: string;
              corp_name: string;
              stock_code: string;
            }[];
          }>(
            `https://opendart.fss.or.kr/api/list.json?${new URLSearchParams({ crtfc_key: env.dart!, bgn_de: bgn, end_de: end, pblntf_ty: "A", corp_cls: cls, page_no: String(pg), page_count: "100" })}`,
            undefined,
            30_000,
          ).catch((e: Error) => ({
            status: "err",
            message: e.message,
            total_page: undefined,
            list: undefined,
          })),
        ),
      );
      for (const r of results) {
        if (r.status === "err") warnings.push(`고유번호 조회: ${r.message}`);
        if (r.total_page) total = Math.min(r.total_page, 40);
        for (const x of r.list ?? []) {
          const t = x.stock_code?.trim();
          if (t && want.has(t)) {
            map.set(t, { corp: x.corp_code, name: x.corp_name });
            want.delete(t);
          }
        }
      }
    }
  }
  if (!missing().length) return map;

  // 3) 그래도 없으면 이미 받아 둔 수시공시의 고유번호
  if (c) {
    const { data: f } = await c
      .from("filings")
      .select("ticker,company,meta")
      .eq("source", "dart")
      .not("ticker", "is", null)
      .limit(5000);
    for (const r of f ?? []) {
      const m = r.meta as { corp_code?: string } | null;
      if (r.ticker && m?.corp_code && !map.has(r.ticker))
        map.set(r.ticker, { corp: m.corp_code, name: r.company });
    }
  }
  return map;
}

async function downloadCorpCodes(): Promise<
  Map<string, { corp: string; name: string }>
> {
  const res = await fetch(
    `https://opendart.fss.or.kr/api/corpCode.xml?crtfc_key=${encodeURIComponent(env.dart!)}`,
    { signal: AbortSignal.timeout(200_000), cache: "no-store" },
  );
  if (!res.ok) throw new Error(`corpCode HTTP ${res.status}`);
  const files = unzipSync(new Uint8Array(await res.arrayBuffer()));
  const xml = new TextDecoder("utf-8").decode(Object.values(files)[0]);
  const map = new Map<string, { corp: string; name: string }>();
  for (const block of xml.split("<list>")) {
    const stock = block.match(/<stock_code>\s*(\d{6})\s*<\/stock_code>/)?.[1];
    if (!stock) continue;
    const corp = block.match(/<corp_code>(\d{8})<\/corp_code>/)?.[1];
    const name =
      block.match(/<corp_name>([\s\S]*?)<\/corp_name>/)?.[1]?.trim() ?? "";
    if (corp) map.set(stock, { corp, name });
  }
  return map;
}

async function runDartFin(all: boolean) {
    const warnings: string[] = [];
    const codes = await corpCodes(warnings);
    const today = kstDate(0);
    const core = KR_UNIVERSE.map((s) => ({
      ...s,
      dart: codes.get(s.ticker),
    })).filter((s) => {
      if (!s.dart) warnings.push(`${s.name}(${s.ticker}) DART 미확인`);
      return Boolean(s.dart);
    });
    const started = Date.now();
    const universe = all ? [] as typeof core : [...core];
    if (all) {
      // 코스피 전 종목 (krlist가 채운 고유번호 사용, 우선주 제외)
      const { db } = await import("../db");
      const c = db();
      const seen = new Set(core.map((s) => s.ticker));
      for (let from = 0; c && from < 6000; from += 1000) {
        const { data } = await c.from("observations").select("series_id,meta").eq("source", "kr_listing").gte("observed_on", kstDate(-14)).order("observed_on", { ascending: false }).range(from, from + 999);
        for (const r of data ?? []) {
          const m = r.meta as { name: string; sector: string; corp_code?: string; common?: string | null };
          if (seen.has(r.series_id) || !m.corp_code || m.common) continue;
          seen.add(r.series_id);
          universe.push({ ticker: r.series_id, name: m.name, sector: m.sector, dart: { corp: m.corp_code, name: m.name } });
        }
        if ((data ?? []).length < 1000) break;
      }
      // 최근 10일 안에 이미 확인한 종목은 건너뛰고, 한 번에 400종목씩 (Vercel 300초 제한)
      if (c) {
        const checked = new Set<string>();
        for (let from = 0; from < 6000; from += 1000) {
          const { data } = await c.from("observations").select("series_id").eq("source", "dartfin_checked").gte("observed_on", kstDate(-10)).range(from, from + 999);
          for (const r of data ?? []) checked.add(r.series_id);
          if ((data ?? []).length < 1000) break;
        }
        const rest = universe.filter((s) => !checked.has(s.ticker) && !KR_UNIVERSE.some((k) => k.ticker === s.ticker));
        universe.length = 0;
        universe.push(...rest.slice(0, 400));
      }
    }

    const rows: ObservationRow[] = (all ? [] : core).map((s) => ({
      source: "kr_universe",
      series_id: s.ticker,
      observed_on: today,
      value: 1,
      unit: null,
      meta: {
        name: s.name,
        sector: s.sector,
        corp_code: s.dart!.corp,
        dart_name: s.dart!.name,
      },
    }));

    const byCorp = new Map(universe.map((s) => [s.dart!.corp, s.ticker]));
    const done = new Set<string>();
    const attempted = new Set<string>();
    for (const [year, reprt] of reportCandidates()) {
      const pending = universe.filter((s) => !done.has(s.ticker));
      // 한 번에 많이 묶으면 DART 응답이 느려져 시간 초과 → 20개씩, 4개 요청 동시에
      const chunks: (typeof pending)[] = [];
      for (let i = 0; i < pending.length; i += 20)
        chunks.push(pending.slice(i, i + 20));
      const fetchChunk = async (chunk: typeof pending) => {
        const p = new URLSearchParams({
          crtfc_key: env.dart!,
          corp_code: chunk.map((s) => s.dart!.corp).join(","),
          bsns_year: String(year),
          reprt_code: reprt,
        });
        try {
          const data = await getJson<{
            status: string;
            message: string;
            list?: MultiRow[];
          }>(
            `https://opendart.fss.or.kr/api/fnlttMultiAcnt.json?${p}`,
            undefined,
            60_000,
          );
          if (data.status === "000" || data.status === "013") for (const x of chunk) attempted.add(x.ticker);
          if (data.status === "013") return;
          if (data.status !== "000")
            throw new Error(`${data.status} ${data.message}`);
          // 종목별로 연결(CFS) 우선
          const grouped = new Map<string, MultiRow[]>();
          for (const r of data.list ?? []) {
            const t =
              r.stock_code?.trim() ||
              (r.corp_code ? byCorp.get(r.corp_code) : undefined);
            if (!t) continue;
            grouped.set(t, [...(grouped.get(t) ?? []), r]);
          }
          for (const [ticker, list] of grouped) {
            const hasCfs = list.some((r) => r.fs_div === "CFS");
            const use = list.filter(
              (r) =>
                (hasCfs ? r.fs_div === "CFS" : r.fs_div === "OFS") &&
                ACCOUNTS.has(r.account_nm),
            );
            if (!use.length) continue;
            done.add(ticker);
            for (const r of use) {
              rows.push({
                source: "dart_fin",
                series_id: `${ticker}|${r.account_nm}`,
                observed_on: `${year}-${REPORT_END[reprt]}`,
                value: toNumber(r.thstrm_amount),
                unit: "원",
                meta: {
                  report: REPORT_LABEL[reprt],
                  reprt,
                  year,
                  fs: hasCfs ? "연결" : "별도",
                  sj: r.sj_div,
                  cum: toNumber(r.thstrm_add_amount),
                  prev: toNumber(r.frmtrm_amount),
                  prevCum: toNumber(r.frmtrm_add_amount),
                  prev2: toNumber(r.bfefrmtrm_amount),
                },
              });
            }
          }
        } catch (e) {
          warnings.push(
            `${year}/${reprt} (${chunk[0].name} 외): ${(e as Error).message}`,
          );
        }
      };
      for (let i = 0; i < chunks.length; i += 4) {
        if (all && Date.now() - started > 230_000) break;
        await Promise.all(chunks.slice(i, i + 4).map(fetchChunk));
      }
    }
    if (all) {
      // 재무를 찾은 종목은 '확인함'으로 표시해 다음 실행에서 나머지를 이어서 받음
      for (const t of new Set([...done, ...attempted])) rows.push({ source: "dartfin_checked", series_id: t, observed_on: today, value: 1, unit: null, meta: {} });
    }
    // 같은 계정이 두 번 오는 경우(예: 손익계산서·포괄손익계산서의 순이익)가 있어 첫 번째만 남김
    const seen = new Set<string>();
    const unique = rows.filter((r) => {
      const k = `${r.source}|${r.series_id}|${r.observed_on}`;
      return seen.has(k) ? false : (seen.add(k), true);
    });
    const { upsertChunks } = await import("../db");
    const n = await upsertChunks(
      "observations",
      unique,
      "source,series_id,observed_on",
    );
    return { rows: n, warnings: [`대상 ${universe.length}종목 · 재무 확인 ${done.size}종목`, ...warnings.slice(0, 15)] };
}

export const dartFin: Collector = {
  name: "dartfin",
  label: "국내 종목 재무 (Open DART, 핵심 종목)",
  missing: () => (env.dart ? null : "OPEN_DART_API_KEY 없음"),
  run: () => runDartFin(false),
};

/** 코스피 전 종목 재무 — 오래 걸려 GitHub Actions에서만 실행 */
export const dartFinAll: Collector = {
  name: "dartfinall",
  label: "국내 종목 재무 (Open DART, 코스피 전체)",
  missing: () => (env.dart ? null : "OPEN_DART_API_KEY 없음"),
  run: () => runDartFin(true),
};

/* ═══════════ 국내 시장 지수·수급 (한국은행 ECOS 주식시장 일별) ═══════════ */

const WANT: { id: string; match: (n: string) => boolean; unit: string }[] = [
  {
    id: "KOSPI",
    match: (n) =>
      /(KOSPI|코스피)/i.test(n) && /지수/.test(n) && !/200|선물/.test(n),
    unit: "pt",
  },
  {
    id: "KOSDAQ",
    match: (n) =>
      /(KOSDAQ|코스닥)/i.test(n) && /지수/.test(n) && !/150|선물/.test(n),
    unit: "pt",
  },
  {
    id: "KOSPI_VALUE",
    match: (n) => /(KOSPI|코스피|유가증권)/i.test(n) && /거래대금/.test(n),
    unit: "백만원",
  },
  {
    id: "KOSPI_FOREIGN",
    match: (n) => /외국인/.test(n) && /순매수/.test(n),
    unit: "억원",
  },
];

export const krMarket: Collector = {
  name: "krmarket",
  label: "국내 지수·수급 (한국은행)",
  missing: () => (env.ecos ? null : "ECOS_API_KEY 없음"),
  async run() {
    const key = encodeURIComponent(env.ecos!);
    const warnings: string[] = [];
    const items = await getJson<{
      StatisticItemList?: {
        row?: { ITEM_CODE: string; ITEM_NAME: string; CYCLE: string }[];
      };
      RESULT?: { CODE: string; MESSAGE: string };
    }>(
      `https://ecos.bok.or.kr/api/StatisticItemList/${key}/json/kr/1/200/802Y001`,
    );
    const list = items.StatisticItemList?.row ?? [];
    if (!list.length)
      throw new Error(
        items.RESULT
          ? `${items.RESULT.CODE} ${items.RESULT.MESSAGE}`
          : "802Y001 항목 없음",
      );
    const rows: ObservationRow[] = [];
    const start = compact(kstDate(-120));
    const end = compact(kstDate(0));
    for (const w of WANT) {
      const item =
        list.find((r) => r.CYCLE === "D" && w.match(r.ITEM_NAME)) ??
        list.find((r) => w.match(r.ITEM_NAME));
      if (!item) {
        warnings.push(`${w.id}: 항목 없음`);
        continue;
      }
      try {
        const data = await getJson<{
          StatisticSearch?: {
            row?: { TIME: string; DATA_VALUE: string; UNIT_NAME?: string }[];
          };
        }>(
          `https://ecos.bok.or.kr/api/StatisticSearch/${key}/json/kr/1/300/802Y001/D/${start}/${end}/${item.ITEM_CODE}`,
        );
        for (const r of data.StatisticSearch?.row ?? []) {
          const v = toNumber(r.DATA_VALUE);
          if (v === null || r.TIME.length !== 8) continue;
          rows.push({
            source: "ecos",
            series_id: w.id,
            observed_on: dashed(r.TIME),
            value: v,
            unit: r.UNIT_NAME ?? w.unit,
            meta: { label: item.ITEM_NAME, item: item.ITEM_CODE },
          });
        }
      } catch (e) {
        warnings.push(`${w.id}: ${(e as Error).message}`);
      }
    }
    if (!rows.length)
      throw new Error(
        `국내 지수 데이터 없음 (${warnings.join(" / ")}) 항목: ${list
          .slice(0, 12)
          .map((r) => r.ITEM_NAME)
          .join(", ")}`,
      );
    const { upsertChunks } = await import("../db");
    return {
      rows: await upsertChunks(
        "observations",
        rows,
        "source,series_id,observed_on",
      ),
      warnings,
    };
  },
};
