import type { Briefing, BriefingIndexItem, Indicator, MarketView, NewsItem, ThoughtCard, WithMeta } from "@/lib/types";
import { mockDataSource } from "./mock";
import type { DataSource } from "./types";

/**
 * 실데이터 + 예시 데이터 혼합 소스.
 * - 실데이터가 있는 부분(매크로 지표, AI 브리핑·관점·생각의 흐름, 공식 발표·공시)은 /api/live/* 에서 가져오고
 * - 아직 연결되지 않은 부분(지수·개별 시세, 종목 재무 등)은 기존 예시 데이터를 그대로 씁니다.
 * - 실데이터를 못 받으면 조용히 예시 데이터로 대체합니다.
 */

interface LiveToday {
  content: {
    date: string;
    briefing: Briefing;
    marketView: MarketView;
    cards: ThoughtCard[];
    stockNotes: { ticker: string; name: string; headline: string; detail: string; impact: NewsItem["impact"]; watch: string }[];
    yesterdayCheck: { question: string; answer: string }[];
    generatedAt: string;
  } | null;
  publishedAt: string | null;
  official: { kind: "filing" | "fed"; title: string; ticker: string | null; url: string | null; at: string }[];
}

const TTL = 60_000;
const cache = new Map<string, { at: number; p: Promise<unknown> }>();

function getOnce<T>(url: string): Promise<T | null> {
  if (typeof window === "undefined") return Promise.resolve(null); // 빌드·서버 렌더 시에는 예시 데이터
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < TTL) return hit.p as Promise<T | null>;
  const p = fetch(url, { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
  cache.set(url, { at: Date.now(), p });
  return p as Promise<T | null>;
}

const today = () => getOnce<LiveToday>("/api/live/today");

interface Pick {
  id: number;
  headline: string;
  comment: string;
  impact: NewsItem["impact"];
  importance: NewsItem["importance"];
  category: string;
  tickers: string[];
  url: string | null;
  published_at: string | null;
  picked_at: string;
}
const picks = () => getOnce<{ data: Pick[] }>("/api/live/news-picks");

function pickToNews(p: Pick): NewsItem {
  const cat = ({ macro: "macro", company: "company", industry: "industry", policy: "policy", market: "market" } as Record<string, NewsItem["category"]>)[p.category] ?? "market";
  return {
    id: `pick-${p.id}`,
    title: p.headline,
    summary: "",
    aiSummary: p.comment,
    impact: p.impact,
    impactNote: "",
    importance: p.importance,
    category: cat,
    publishedAt: p.published_at ?? p.picked_at,
    source: { label: "MY PB 해석", url: p.url, kind: "ai" },
    tickers: p.tickers,
  };
}
const indicators = () => getOnce<{ data: Indicator[]; updatedAt: string | null }>("/api/live/indicators");

const liveMeta = (updatedAt: string) => ({ source: [], updatedAt, isDemo: false });

function toIndex(b: Briefing): BriefingIndexItem {
  return { id: b.id, date: b.date, type: b.type, title: b.title, oneLiner: b.oneLiner, stance: b.aiView.stance, createdAt: b.createdAt };
}

function officialToNews(o: LiveToday["official"][number], i: number): NewsItem {
  return {
    id: `live-off-${i}`,
    title: o.title,
    summary: "",
    aiSummary: "",
    impact: "neutral",
    impactNote: "",
    importance: o.kind === "fed" ? "high" : "medium",
    category: o.kind === "fed" ? "policy" : "disclosure",
    publishedAt: o.at,
    source: { label: "", url: o.url, kind: o.kind === "fed" ? "official" : "filing" },
    tickers: o.ticker ? [o.ticker] : [],
  };
}

function noteToNews(n: NonNullable<LiveToday["content"]>["stockNotes"][number], date: string, i: number): NewsItem {
  return {
    id: `live-note-${date}-${i}`,
    title: `${n.name} · ${n.headline}`,
    summary: n.detail,
    aiSummary: n.detail,
    impact: n.impact,
    impactNote: n.watch,
    importance: "high",
    category: "company",
    publishedAt: `${date}T07:00:00+09:00`,
    source: { label: "MY PB 해석", url: null, kind: "ai" },
    tickers: [n.ticker],
  };
}

export const liveDataSource: DataSource = {
  ...mockDataSource,

  async getCoreIndicators() {
    const live = await indicators();
    if (live && live.data.length >= 4) return { data: live.data, meta: liveMeta(live.updatedAt ?? new Date().toISOString()) };
    return mockDataSource.getCoreIndicators();
  },

  async getIndicatorGroups() {
    const [live, mock] = await Promise.all([indicators(), mockDataSource.getIndicatorGroups()]);
    if (!live?.data.length) return mock;
    const byId = new Map(live.data.map((d) => [d.id, d]));
    // 같은 지표는 실데이터 값으로 덮어씀 (나머지는 예시)
    const groups = mock.data.map((g) => ({ ...g, indicators: g.indicators.map((it) => byId.get(it.id) ?? it) }));
    return { data: [{ id: "live", title: "오늘의 매크로 지표", titleEn: "Macro (live)", region: "글로벌", indicators: live.data }, ...groups], meta: mock.meta };
  },

  async getMarketView() {
    const t = await today();
    if (t?.content?.marketView) return { data: t.content.marketView, meta: liveMeta(t.content.generatedAt) };
    return mockDataSource.getMarketView();
  },

  async getLatestBriefing(type) {
    const t = await today();
    if (t?.content && (!type || type === "morning")) return { data: t.content.briefing, meta: liveMeta(t.content.generatedAt) };
    return mockDataSource.getLatestBriefing(type);
  },

  async listBriefings(filter) {
    const [t, mock] = await Promise.all([today(), mockDataSource.listBriefings(filter)]);
    const b = t?.content?.briefing;
    if (!b || (filter?.date && filter.date !== b.date) || (filter?.type && filter.type !== b.type)) return mock;
    return { data: [toIndex(b), ...mock.data.filter((x) => x.id !== b.id)], meta: mock.meta };
  },

  async getBriefing(id) {
    if (id.startsWith("live-")) {
      const t = await today();
      if (t?.content?.briefing.id === id) return { data: t.content.briefing, meta: liveMeta(t.content.generatedAt) };
    }
    return mockDataSource.getBriefing(id);
  },

  async getThoughtCards(q = {}) {
    const t = await today();
    const live = t?.content?.cards ?? [];
    const liveDate = t?.content?.date;
    if (!live.length || (q.date && q.date !== liveDate) || q.storylineId) return mockDataSource.getThoughtCards(q);
    const cards = live.filter((c) => !q.lens || c.lens === q.lens);
    if (q.date) return { data: cards, meta: liveMeta(t!.content!.generatedAt) };
    const mock = await mockDataSource.getThoughtCards(q);
    return { data: [...cards, ...mock.data], meta: liveMeta(t!.content!.generatedAt) };
  },

  async getThoughtDates() {
    const [t, mock] = await Promise.all([today(), mockDataSource.getThoughtDates()]);
    const d = t?.content?.cards.length ? t.content.date : null;
    return d ? [d, ...mock.filter((x) => x !== d)] : mock;
  },

  async getNews(query = {}) {
    const [t, pk] = await Promise.all([today(), picks()]);
    if (!t && !pk?.data?.length) return mockDataSource.getNews(query);
    const date = t?.content?.date ?? "";
    const notes = (t?.content?.stockNotes ?? []).map((n, i) => noteToNews(n, date, i));
    const pickItems = (pk?.data ?? []).map(pickToNews);
    const tickers = query.tickers ?? (query.ticker ? [query.ticker] : undefined);
    if (tickers) {
      const mine = [...pickItems, ...notes].filter((n) => n.tickers.some((x) => tickers.includes(x)));
      return mine.length ? { data: mine, meta: liveMeta(new Date().toISOString()) } : mockDataSource.getNews(query);
    }
    let list = [...pickItems, ...notes, ...(t?.official ?? []).map(officialToNews)];
    if (!list.length) return mockDataSource.getNews(query);
    if (query.category && query.category !== "all") list = list.filter((n) => n.category === query.category);
    if (query.q?.trim()) {
      const q = query.q.trim().toLowerCase();
      list = list.filter((n) => `${n.title} ${n.aiSummary}`.toLowerCase().includes(q));
    }
    if (query.sort === "importance") {
      const w = { high: 0, medium: 1, low: 2 } as const;
      list = [...list].sort((a, b) => w[a.importance] - w[b.importance]);
    } else {
      list = [...list].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
    }
    const limited = query.limit ? list.slice(0, query.limit) : list;
    return { data: limited, meta: liveMeta(new Date().toISOString()) } as WithMeta<NewsItem[]>;
  },
};
