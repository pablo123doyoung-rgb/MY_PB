import { unzipSync } from "fflate";
import { getJson, type Collector } from "./types";

/**
 * 뉴스·이슈 신호 수집. 기사 본문은 가져오지 않고 제목·주소·시각만 저장합니다.
 * - 연준(Fed) 보도자료·연설 RSS: 미국 정부 공개 자료
 * - GDELT DOC 2.0: 전 세계 뉴스 색인 (무료, 출처 고지 조건) — 그날의 이슈를 잡는 용도
 * - 국내 경제·증권 매체가 공개하는 RSS: 제목·링크·시각(·짧은 요약)만. 네이버 증권에 올라오는 기사의 원 매체들
 * 화면에는 기사 제목을 그대로 옮기지 않고, AI가 쓴 MY PB 해설의 재료로만 씁니다.
 */

export interface NewsRow extends Record<string, unknown> {
  source: string;
  external_id: string;
  title: string;
  url: string | null;
  publisher: string | null;
  lang: string | null;
  topic: string;
  published_at: string;
  meta: Record<string, unknown>;
}

const FED_FEEDS: { url: string; topic: string }[] = [
  { url: "https://www.federalreserve.gov/feeds/press_monetary.xml", topic: "fed_press" },
  { url: "https://www.federalreserve.gov/feeds/press_all.xml", topic: "fed_press" },
  { url: "https://www.federalreserve.gov/feeds/speeches.xml", topic: "fed_speech" },
];

/** GDELT 검색식 — 렌즈별로 하나씩 (매크로 / 실적·기업 / 산업·테마 / 국내) */
const GDELT_QUERIES: { topic: string; q: string }[] = [
  { topic: "macro", q: '("Federal Reserve" OR inflation OR "Treasury yields" OR "oil prices" OR OPEC OR tariffs) sourcelang:english' },
  { topic: "market", q: '("Wall Street" OR "stock market" OR "S&P 500" OR Nasdaq OR earnings OR guidance) sourcelang:english' },
  { topic: "chips", q: '(Nvidia OR semiconductor OR "SK hynix" OR "Samsung Electronics" OR TSMC OR "data center" OR "power grid") sourcelang:english' },
  { topic: "korea", q: "(코스피 OR 코스닥 OR 반도체 OR 금리 OR 환율 OR 수주) sourcelang:korean" },
];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function decode(s: string) {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}
function tag(block: string, name: string) {
  const m = block.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, "i"));
  return m ? decode(m[1]) : "";
}

/** 국내 경제·증권 매체 공개 RSS. 응답이 없는 피드는 건너뜀 (경고만 남김) */
const KR_FEEDS: { url: string; publisher: string; topic: string }[] = [
  { url: "https://www.hankyung.com/feed/finance", publisher: "한국경제", topic: "kr_stock" },
  { url: "https://www.hankyung.com/feed/economy", publisher: "한국경제", topic: "kr_econ" },
  { url: "https://www.hankyung.com/feed/international", publisher: "한국경제", topic: "kr_global" },
  { url: "https://www.mk.co.kr/rss/50200011/", publisher: "매일경제", topic: "kr_stock" },
  { url: "https://www.mk.co.kr/rss/30100041/", publisher: "매일경제", topic: "kr_econ" },
  { url: "https://www.yna.co.kr/rss/economy.xml", publisher: "연합뉴스", topic: "kr_econ" },
  { url: "https://www.yna.co.kr/rss/market.xml", publisher: "연합뉴스", topic: "kr_stock" },
  { url: "http://rss.edaily.co.kr/stock_news.xml", publisher: "이데일리", topic: "kr_stock" },
  { url: "https://www.fnnews.com/rss/r20/fn_realnews_stock.xml", publisher: "파이낸셜뉴스", topic: "kr_stock" },
  { url: "https://www.asiae.co.kr/rss/stock.htm", publisher: "아시아경제", topic: "kr_stock" },
  { url: "https://rss.etoday.co.kr/eto/market_news.xml", publisher: "이투데이", topic: "kr_stock" },
  { url: "https://www.newsis.com/RSS/economy.xml", publisher: "뉴시스", topic: "kr_econ" },
  { url: "https://biz.chosun.com/arc/outboundfeeds/rss/category/stock/?outputType=xml", publisher: "조선비즈", topic: "kr_stock" },
];

async function fetchKrFeeds(): Promise<{ rows: NewsRow[]; warnings: string[]; ok: string[] }> {
  const rows: NewsRow[] = [];
  const warnings: string[] = [];
  const ok: string[] = [];
  const since = Date.now() - 3 * 86_400_000;
  await Promise.all(
    KR_FEEDS.map(async (f) => {
      try {
        const res = await fetch(f.url, {
          headers: { "User-Agent": "Mozilla/5.0 (compatible; MYPB-Briefing/1.0)", Accept: "application/rss+xml, application/xml, text/xml" },
          signal: AbortSignal.timeout(15_000),
          cache: "no-store",
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const buf = new Uint8Array(await res.arrayBuffer());
        const head = new TextDecoder("ascii").decode(buf.slice(0, 200));
        const charset = /encoding=["']?(euc-kr|ks_c_5601-1987|cp949)/i.test(head) || /euc-kr/i.test(res.headers.get("content-type") ?? "") ? "euc-kr" : "utf-8";
        const xml = new TextDecoder(charset).decode(buf);
        let n = 0;
        for (const item of xml.match(/<item[\s>][\s\S]*?<\/item>/g) ?? []) {
          const title = tag(item, "title").replace(/\s+/g, " ").trim();
          const link = (tag(item, "link") || tag(item, "guid")).trim();
          const pub = Date.parse(tag(item, "pubDate") || tag(item, "dc:date"));
          // 날짜가 없거나 읽을 수 없는 기사는 버림 (오래된 기사가 '방금' 기사로 섞이는 것 방지), 미래 시각도 버림
          if (!title || !link || !Number.isFinite(pub) || pub < since || pub > Date.now() + 3600_000) continue;
          const desc = tag(item, "description").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 200);
          rows.push({
            source: "kr_rss",
            external_id: link.slice(0, 500),
            title,
            url: link,
            publisher: f.publisher,
            lang: "ko",
            topic: f.topic,
            published_at: new Date(pub).toISOString(),
            meta: desc ? { description: desc } : {},
          });
          n++;
        }
        if (n) ok.push(`${f.publisher}(${f.topic}) ${n}`);
        else warnings.push(`${f.publisher} ${f.topic}: 기사 없음`);
      } catch (e) {
        warnings.push(`${f.publisher} ${f.topic}: ${(e as Error).message}`);
      }
    }),
  );
  return { rows, warnings, ok };
}

async function fetchFed(): Promise<{ rows: NewsRow[]; warnings: string[] }> {
  const rows: NewsRow[] = [];
  const warnings: string[] = [];
  const since = Date.now() - 4 * 86_400_000;
  for (const f of FED_FEEDS) {
    try {
      const res = await fetch(f.url, {
        headers: { "User-Agent": "MYPB-Briefing/1.0", Accept: "application/rss+xml, application/xml" },
        signal: AbortSignal.timeout(20_000),
        cache: "no-store",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const xml = await res.text();
      for (const item of xml.match(/<item>[\s\S]*?<\/item>/g) ?? []) {
        const title = tag(item, "title");
        const link = tag(item, "link");
        const pub = Date.parse(tag(item, "pubDate"));
        if (!title || !link || !Number.isFinite(pub) || pub < since) continue;
        rows.push({
          source: "fed",
          external_id: link,
          title,
          url: link,
          publisher: "federalreserve.gov",
          lang: "en",
          topic: f.topic,
          published_at: new Date(pub).toISOString(),
          meta: { description: tag(item, "description").slice(0, 300) },
        });
      }
    } catch (e) {
      warnings.push(`fed ${f.topic}: ${(e as Error).message}`);
    }
  }
  return { rows, warnings };
}

interface GdeltResponse {
  articles?: { url: string; title: string; seendate: string; domain: string; language: string; sourcecountry: string }[];
}

async function fetchGdelt(): Promise<{ rows: NewsRow[]; warnings: string[] }> {
  const rows: NewsRow[] = [];
  const warnings: string[] = [];
  for (const [i, g] of GDELT_QUERIES.entries()) {
    if (i > 0) await sleep(6_000); // GDELT 권장: 5초에 1건
    const p = new URLSearchParams({ query: g.q, mode: "ArtList", format: "json", maxrecords: "60", timespan: "1d", sort: "DateDesc" });
    let data: GdeltResponse | null = null;
    for (let attempt = 0; attempt < 3 && !data; attempt++) {
      try {
        data = await getJson<GdeltResponse>(`https://api.gdeltproject.org/api/v2/doc/doc?${p}`, undefined, 40_000);
      } catch (e) {
        if (attempt === 2) warnings.push(`gdelt ${g.topic}: ${(e as Error).message}`);
        else await sleep(7_000); // 429 등은 잠시 뒤 재시도
      }
    }
    for (const a of data?.articles ?? []) {
      const m = a.seendate?.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/);
      if (!a.url || !a.title || !m) continue;
      rows.push({
        source: "gdelt",
        external_id: a.url,
        title: a.title.trim(),
        url: a.url,
        publisher: a.domain || null,
        lang: a.language || null,
        topic: g.topic,
        published_at: `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z`,
        meta: { country: a.sourcecountry },
      });
    }
  }
  return { rows, warnings };
}

/* ───────── GDELT 원본 파일(GKG) — 15분마다 공개, 검색 API와 달리 요청 제한이 없음 ───────── */

const QUALITY_DOMAINS = new Set([
  "reuters.com", "bloomberg.com", "cnbc.com", "wsj.com", "ft.com", "apnews.com", "marketwatch.com", "barrons.com",
  "nytimes.com", "economist.com", "finance.yahoo.com", "investing.com", "axios.com", "theinformation.com", "nikkei.com", "asia.nikkei.com", "scmp.com",
  "yna.co.kr", "hankyung.com", "mk.co.kr", "sedaily.com", "edaily.co.kr", "mt.co.kr", "chosun.com", "biz.chosun.com", "joongang.co.kr",
  "donga.com", "hani.co.kr", "khan.co.kr", "newsis.com", "news1.kr", "etnews.com", "thelec.kr", "koreaherald.com", "koreatimes.co.kr",
  "fnnews.com", "asiae.co.kr", "heraldcorp.com", "zdnet.co.kr", "ddaily.co.kr", "hankookilbo.com", "seoul.co.kr", "dt.co.kr", "inews24.com",
]);
const EN_KEYWORDS = /\b(stocks?|shares|markets?|wall street|fed|federal reserve|powell|inflation|cpi|rates?|yields?|treasur(y|ies)|bonds?|oil|crude|opec|tariffs?|earnings|guidance|revenue|forecast|nvidia|semiconductors?|chips?|chipmakers?|samsung|hynix|tsmc|micron|broadcom|amd|ai|data cent(er|re)s?|power grid|electricity|dollar|won|kospi|nasdaq|s&p|dow|recession|jobs report|payrolls|export controls?|sanctions?|iran|hormuz|china)\b/i;
const KO_KEYWORDS = /(코스피|코스닥|증시|주가|금리|환율|유가|물가|연준|반도체|인공지능|AI|전력|수주|실적|관세|삼성|하이닉스|엔비디아|수출|채권|국채|외국인|순매수|순매도|공매도|상장|IPO)/;
const CHIP_RE = /(semiconductor|chip|nvidia|hynix|samsung|tsmc|micron|hbm|반도체|하이닉스|삼성전자|엔비디아|HBM)/i;
const MACRO_RE = /(fed|federal reserve|inflation|cpi|rate|yield|treasur|oil|crude|opec|tariff|dollar|payroll|연준|금리|환율|유가|물가|관세|국채)/i;

function domainOf(u: string) {
  try {
    return new URL(u).hostname.replace(/^www\./, "").replace(/^m\./, "");
  } catch {
    return "";
  }
}
function allowed(domain: string) {
  if (QUALITY_DOMAINS.has(domain)) return true;
  const parts = domain.split(".");
  return parts.length > 2 && QUALITY_DOMAINS.has(parts.slice(-2).join(".")) || QUALITY_DOMAINS.has(parts.slice(-3).join("."));
}

async function fetchText(url: string, timeoutMs = 30_000) {
  const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs), cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

/** 최근 30분치(15분 파일 2개) 영문 + 번역(한국어 등) GKG에서 주요 매체의 경제·시장 기사 제목만 추출 */
async function fetchGdeltFiles(): Promise<{ rows: NewsRow[]; warnings: string[] }> {
  const rows: NewsRow[] = [];
  const warnings: string[] = [];
  for (const feed of ["lastupdate.txt", "lastupdate-translation.txt"]) {
    let latest: string | null = null;
    try {
      const list = await fetchText(`http://data.gdeltproject.org/gdeltv2/${feed}`);
      latest = list.split("\n").map((l) => l.trim().split(" ").pop() ?? "").find((u) => u.includes(".gkg.csv.zip")) ?? null;
    } catch (e) {
      warnings.push(`gdelt ${feed}: ${(e as Error).message}`);
      continue;
    }
    if (!latest) continue;
    const m = latest.match(/(\d{14})\.(translation\.)?gkg\.csv\.zip$/);
    if (!m) continue;
    const t = m[1];
    // 최근 1시간치(15분 파일 4개)
    const base = Date.UTC(+t.slice(0, 4), +t.slice(4, 6) - 1, +t.slice(6, 8), +t.slice(8, 10), +t.slice(10, 12));
    const stamps = [0, 1, 2, 3].map((k) => new Date(base - k * 15 * 60_000).toISOString().replace(/[-:T]/g, "").slice(0, 12) + "00");
    for (const url of stamps.map((st) => latest!.replace(t, st))) {
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(60_000), cache: "no-store" });
        if (res.status === 404) continue; // 아직 안 올라왔거나 빈 구간
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const files = unzipSync(new Uint8Array(await res.arrayBuffer()));
        const csv = new TextDecoder("utf-8").decode(Object.values(files)[0]);
        for (const line of csv.split("\n")) {
          const c = line.split("\t");
          if (c.length < 27) continue;
          const link = c[4];
          const domain = domainOf(link);
          if (!domain || !allowed(domain)) continue;
          const title = (c[26].match(/<PAGE_TITLE>([\s\S]*?)<\/PAGE_TITLE>/)?.[1] ?? "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
          if (title.length < 12) continue;
          const ko = /[가-힣]/.test(title);
          if (!(ko ? KO_KEYWORDS : EN_KEYWORDS).test(title)) continue;
          const d = c[1];
          rows.push({
            source: "gdelt",
            external_id: link,
            title,
            url: link,
            publisher: domain,
            lang: ko ? "ko" : "en",
            topic: ko ? "korea" : CHIP_RE.test(title) ? "chips" : MACRO_RE.test(title) ? "macro" : "market",
            published_at: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}T${d.slice(8, 10)}:${d.slice(10, 12)}:${d.slice(12, 14)}Z`,
            meta: { via: "gkg" },
          });
        }
      } catch (e) {
        warnings.push(`gdelt file: ${(e as Error).message}`);
      }
    }
  }
  return { rows: rows.slice(0, 400), warnings };
}

export const news: Collector = {
  name: "news",
  label: "뉴스·이슈 신호 (국내 매체·연준·GDELT)",
  missing: () => null, // 키 필요 없음
  async run() {
    // 원본 파일을 먼저 쓰고, 아무것도 못 받았을 때만 검색 API로 보충
    const [fed, files, kr] = await Promise.all([fetchFed(), fetchGdeltFiles(), fetchKrFeeds()]);
    const gdelt = files.rows.length ? files : await fetchGdelt();
    if (files.rows.length === 0) gdelt.warnings.unshift(...files.warnings);
    // 같은 주소 중복 제거
    const seen = new Set<string>();
    const rows = [...fed.rows, ...kr.rows, ...gdelt.rows].filter((r) => {
      const k = `${r.source}|${r.external_id}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    const warnings = [`국내 매체: ${kr.ok.join(", ") || "없음"}`, ...kr.warnings, ...fed.warnings, ...gdelt.warnings];
    if (rows.length === 0 && warnings.length) throw new Error(warnings.join(" / "));
    const { upsertChunks, db } = await import("../db");
    // 예전에 날짜 없이 들어온 오래된 국내 기사 정리 (머니투데이 RSS는 과거 기사를 날짜 없이 내보내 제외함)
    const c = db();
    if (c) {
      await c.from("news_items").delete().eq("source", "kr_rss").eq("publisher", "머니투데이");
      await c.from("news_picks").delete().like("url", "%mt.co.kr/mtview.php?no=2025%");
    }
    const n = rows.length ? await upsertChunks("news_items", rows, "source,external_id") : 0;
    return { rows: n, warnings };
  },
};
