import { KR_UNIVERSE, universeByTicker } from "@/lib/kr-universe";
import { commonOf, sectorFromKsic } from "@/lib/ksic";
import { env } from "../env";
import { query } from "./krprice";
import { compact, getJson, kstDate, toNumber, type Collector, type ObservationRow } from "./types";

/**
 * 코스피 전 종목 목록 (+ 국내 ETF 목록).
 * - 종목 이름·코드·시장 구분: 공공데이터포털 금융위원회 시세 API의 최신 기준일 목록 (가격은 저장하지 않음)
 * - 업종: Open DART 기업개황(업종코드) → MY PB 섹터
 * 화면에는 이름·코드·섹터만 쓴다.
 */

export interface ListingMeta {
  name: string;
  market: "KOSPI" | "KOSDAQ" | "ETF";
  sector: string;
  corp_code?: string;
  induty?: string;
  common?: string | null; // 우선주의 보통주 코드
  core?: boolean; // 매일 섹터 단위로 판단하는 핵심 종목
  index?: string; // ETF 기초지수
  aumEok?: number | null; // ETF 순자산(억원) — 의견 대상 고르기에만 사용, 화면에 내보내지 않음
}

async function latestItems(params: Record<string, string>, base?: string) {
  for (let back = 0; back <= 7; back++) {
    const d = compact(kstDate(-back));
    const r = await query({ basDt: d, numOfRows: "5000", ...params }, base);
    if (r.items.length) return { date: d, items: r.items as unknown as Record<string, string>[] };
  }
  return { date: null, items: [] as Record<string, string>[] };
}

async function cachedListing(source: string) {
  const { db } = await import("../db");
  const c = db();
  const map = new Map<string, ListingMeta>();
  if (!c) return map;
  for (let from = 0; from < 6000; from += 1000) {
    const { data } = await c
      .from("observations")
      .select("series_id,meta,observed_on")
      .eq("source", source)
      .gte("observed_on", kstDate(-60))
      .order("observed_on", { ascending: false })
      .range(from, from + 999);
    for (const r of data ?? []) if (!map.has(r.series_id)) map.set(r.series_id, r.meta as ListingMeta);
    if ((data ?? []).length < 1000) break;
  }
  return map;
}

/** DART 정기공시 목록에서 종목코드 → 고유번호 */
async function dartCorpCodes(want: Set<string>, warnings: string[]) {
  const out = new Map<string, string>();
  if (!env.dart || !want.size) return out;
  const bgn = compact(kstDate(-110));
  const end = compact(kstDate(0));
  let total = 1;
  for (let page = 1; page <= total && out.size < want.size; page += 6) {
    const pages = Array.from({ length: 6 }, (_, i) => page + i);
    const res = await Promise.all(
      pages.map((pg) =>
        getJson<{ status: string; message: string; total_page?: number; list?: { corp_code: string; stock_code: string }[] }>(
          `https://opendart.fss.or.kr/api/list.json?${new URLSearchParams({ crtfc_key: env.dart!, bgn_de: bgn, end_de: end, pblntf_ty: "A", corp_cls: "Y", page_no: String(pg), page_count: "100" })}`,
          undefined,
          30_000,
        ).catch((e: Error) => ({ status: "err", message: e.message, total_page: undefined, list: undefined })),
      ),
    );
    for (const r of res) {
      if (r.status === "err") warnings.push(`DART 목록: ${r.message}`);
      if (r.total_page) total = Math.min(r.total_page, 60);
      for (const x of r.list ?? []) {
        const t = x.stock_code?.trim();
        if (t && want.has(t) && !out.has(t)) out.set(t, x.corp_code);
      }
    }
  }
  return out;
}

async function dartInduty(corps: { ticker: string; corp: string }[], warnings: string[]) {
  const out = new Map<string, string>();
  let i = 0;
  const worker = async () => {
    while (i < corps.length) {
      const { ticker, corp } = corps[i++];
      try {
        const j = await getJson<{ status: string; induty_code?: string }>(
          `https://opendart.fss.or.kr/api/company.json?${new URLSearchParams({ crtfc_key: env.dart!, corp_code: corp })}`,
          undefined,
          20_000,
        );
        if (j.status === "000" && j.induty_code) out.set(ticker, j.induty_code);
      } catch (e) {
        if (warnings.length < 20) warnings.push(`업종 ${ticker}: ${(e as Error).message.slice(0, 60)}`);
      }
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));
  return out;
}

export const krList: Collector = {
  name: "krlist",
  label: "코스피 전 종목 목록",
  missing: () => (env.dataGoKr ? null : "DATA_GO_KR_KEY 없음"),
  async run() {
    const warnings: string[] = [];
    const { date, items } = await latestItems({ mrktCls: "KOSPI" });
    if (!items.length) throw new Error("최근 7일 코스피 목록을 받지 못했습니다");
    const kospi = items.filter((it) => (it.mrktCtg ?? "KOSPI") === "KOSPI");
    const cache = await cachedListing("kr_listing");
    const today = kstDate(0);

    const list = kospi.map((it) => {
      const ticker = String(it.srtnCd ?? "").replace(/^A/, "").trim();
      const name = String(it.itmsNm ?? "").trim();
      return { ticker, name, prev: cache.get(ticker) };
    }).filter((x) => /^[0-9A-Z]{6}$/.test(x.ticker) && x.name);

    // 고유번호·업종이 없는 보통주만 DART에서 채움 (한 번 채우면 재사용)
    const needCorp = new Set(list.filter((x) => !commonOf(x.ticker, x.name) && !x.prev?.corp_code).map((x) => x.ticker));
    const corps = await dartCorpCodes(needCorp, warnings);
    const needInd = list
      .filter((x) => !commonOf(x.ticker, x.name) && !x.prev?.induty)
      .map((x) => ({ ticker: x.ticker, corp: x.prev?.corp_code ?? corps.get(x.ticker) ?? "" }))
      .filter((x) => x.corp);
    const induty = env.dart ? await dartInduty(needInd, warnings) : new Map<string, string>();

    const rows: ObservationRow[] = list.map((x) => {
      const common = commonOf(x.ticker, x.name);
      const core = universeByTicker.get(x.ticker);
      const corp = x.prev?.corp_code ?? corps.get(x.ticker);
      const ind = x.prev?.induty ?? induty.get(x.ticker);
      const commonSector = common ? (universeByTicker.get(common)?.sector ?? cache.get(common)?.sector) : undefined;
      const meta: ListingMeta = {
        name: x.name,
        market: "KOSPI",
        sector: core?.sector ?? commonSector ?? sectorFromKsic(ind, x.name),
        corp_code: corp,
        induty: ind,
        common,
        core: Boolean(core),
      };
      return { source: "kr_listing", series_id: x.ticker, observed_on: today, value: 1, unit: null, meta: meta as unknown as Record<string, unknown> };
    });
    // 핵심 종목 중 코스닥 상장사도 목록에 포함 (검색·상세가 한 곳에서 되도록)
    const have = new Set(rows.map((r) => r.series_id));
    for (const s of KR_UNIVERSE) {
      if (have.has(s.ticker)) continue;
      rows.push({ source: "kr_listing", series_id: s.ticker, observed_on: today, value: 1, unit: null, meta: { name: s.name, market: "KOSDAQ", sector: s.sector, core: true, corp_code: cache.get(s.ticker)?.corp_code } });
    }
    const { upsertChunks } = await import("../db");
    const n = await upsertChunks("observations", rows, "source,series_id,observed_on");
    return { rows: n, warnings: [`기준일 ${date} · 코스피 ${kospi.length}종목`, ...warnings.slice(0, 12)] };
  },
};

const ETF_BASE = "https://apis.data.go.kr/1160100/service/GetSecuritiesProductInfoService/getETFPriceInfo";

/** 국내 ETF 목록 — 공공데이터포털 '금융위원회_증권상품시세정보' (활용신청 필요) */
export const krEtf: Collector = {
  name: "kretf",
  label: "국내 ETF 목록",
  missing: () => (env.dataGoKr ? null : "DATA_GO_KR_KEY 없음"),
  async run() {
    const { date, items } = await latestItems({}, ETF_BASE);
    if (!items.length) throw new Error("ETF 목록을 받지 못했습니다 (증권상품시세정보 활용신청 확인)");
    const today = kstDate(0);
    const rows: ObservationRow[] = items
      .map((it) => {
        const ticker = String(it.srtnCd ?? "").replace(/^A/, "").trim();
        const name = String(it.itmsNm ?? "").trim();
        if (!/^[0-9A-Z]{6}$/.test(ticker) || !name) return null as ObservationRow | null;
        const aum = toNumber(it.nPptTotAmt);
        const meta: ListingMeta = {
          name,
          market: "ETF",
          sector: etfSector(name, String(it.bssIdxIdxNm ?? "")),
          index: String(it.bssIdxIdxNm ?? "").trim() || undefined,
          aumEok: aum !== null ? Math.round(aum / 1e8) : null,
        };
        const row: ObservationRow = { source: "kr_etf", series_id: ticker, observed_on: today, value: 1, unit: null, meta: meta as unknown as Record<string, unknown> };
        return row;
      })
      .filter((r): r is ObservationRow => r !== null);
    const { upsertChunks } = await import("../db");
    const n = await upsertChunks("observations", rows, "source,series_id,observed_on");
    return { rows: n, warnings: [`기준일 ${date} · ETF ${rows.length}개`] };
  },
};

/** ETF 이름·기초지수로 대략의 분류 (의견 쓸 때 연결할 섹터) */
export function etfSector(name: string, index: string) {
  const t = `${name} ${index}`;
  const rules: [RegExp, string][] = [
    [/인버스|선물인버스/, "인버스·레버리지"],
    [/레버리지|2X/i, "인버스·레버리지"],
    [/반도체|필라델피아/, "반도체"],
    [/2차전지|배터리|리튬/, "2차전지"],
    [/조선/, "조선"],
    [/방산|우주|항공/, "방산·항공우주"],
    [/원자력|원전|전력|에너지|유틸리티/, "원전·에너지·유틸리티"],
    [/바이오|헬스케어|제약/, "바이오·헬스케어"],
    [/은행|금융|증권|보험/, "은행·금융"],
    [/자동차|모빌리티/, "자동차·부품"],
    [/화장품|K-?뷰티/i, "화장품"],
    [/게임|인터넷|미디어|엔터|K-?POP|콘텐츠/i, "인터넷·미디어"],
    [/AI|인공지능|로봇|소프트웨어|클라우드|빅테크|테크/i, "기술·AI"],
    [/리츠|부동산|인프라/, "부동산·리츠"],
    [/배당|고배당|커버드콜|인컴/, "배당·인컴"],
    [/국고채|국채|채권|회사채|크레딧|금리|CD|KOFR|SOFR|머니마켓|단기/i, "채권·금리"],
    [/금|골드|은|원유|WTI|구리|원자재|천연가스|농산물/i, "원자재"],
    [/미국|S&P|나스닥|NASDAQ|다우/i, "미국 지수"],
    [/중국|차이나|일본|인도|베트남|유럽|신흥/, "해외 지수"],
    [/200|코스피|KOSPI|코스닥|KOSDAQ|KRX|TOP/i, "국내 지수"],
  ];
  for (const [re, s] of rules) if (re.test(t)) return s;
  return "기타 ETF";
}
