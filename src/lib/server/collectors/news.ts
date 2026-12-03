import { getJson, type Collector } from "./types";

/**
 * 뉴스·이슈 신호 수집. 기사 본문은 가져오지 않고 제목·주소·시각만 저장합니다.
 * - 연준(Fed) 보도자료·연설 RSS: 미국 정부 공개 자료
 * - GDELT DOC 2.0: 전 세계 뉴스 색인 (무료, 출처 고지 조건) — 그날의 이슈를 잡는 용도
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

export const news: Collector = {
  name: "news",
  label: "뉴스·이슈 신호 (연준 발표·GDELT)",
  missing: () => null, // 키 필요 없음
  async run() {
    const [fed, gdelt] = await Promise.all([fetchFed(), fetchGdelt()]);
    // 같은 주소 중복 제거
    const seen = new Set<string>();
    const rows = [...fed.rows, ...gdelt.rows].filter((r) => {
      const k = `${r.source}|${r.external_id}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    const warnings = [...fed.warnings, ...gdelt.warnings];
    if (rows.length === 0 && warnings.length) throw new Error(warnings.join(" / "));
    const { upsertChunks } = await import("../db");
    const n = rows.length ? await upsertChunks("news_items", rows, "source,external_id") : 0;
    return { rows: n, warnings };
  },
};
