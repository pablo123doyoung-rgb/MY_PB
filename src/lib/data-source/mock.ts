import type { ChartPeriod, ChatMessage, Importance, PricePoint, StockSummary } from "@/lib/types";
import { addDays, hashStr, STANCE_LABEL, walkSeries } from "@/lib/utils";
import { CANNED, FALLBACK_ANSWER } from "@/lib/mock/ai";
import { BRIEFINGS, BRIEFING_INDEX } from "@/lib/mock/briefings";
import { ECON_EVENTS } from "@/lib/mock/calendar";
import { AI_SOURCE, DEMO_NOW, DEMO_SOURCE, DEMO_TODAY, demoMeta } from "@/lib/mock/clock";
import { IDEAS, INDUSTRY_OUTLOOK, THEMES } from "@/lib/mock/ideas";
import {
  ALL_INDICATORS,
  CORE_INDICATORS,
  ECONOMIC_SERIES,
  INDICATOR_GROUPS,
  INVESTOR_FLOWS,
  MARKET_VIEW,
  POPULAR_SEARCHES,
  SECTORS,
  TOP_GAINERS,
  TOP_LOSERS,
  TOP_TRADING_VALUE,
} from "@/lib/mock/market";
import { NEWS } from "@/lib/mock/news";
import { KR_MARKET_MAP } from "@/lib/mock/kr-map";
import { STORYLINES, THOUGHT_CARDS } from "@/lib/mock/thought-flow";
import { BROKERS, REPORTS } from "@/lib/mock/research";
import { buildStockDetail, STOCKS } from "@/lib/mock/stocks";
import type { DataSource } from "./types";

/* ───────── 지연·오류 시뮬레이션 ───────── */

export const SIMULATE_ERROR_KEY = "mypb:simulate-error";

function shouldFail() {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(SIMULATE_ERROR_KEY) === "1";
  } catch {
    return false;
  }
}

async function delay<T>(value: T, ms = 220 + Math.random() * 380): Promise<T> {
  await new Promise((r) => setTimeout(r, ms));
  if (shouldFail()) throw new Error("데모: 데이터 로딩 실패를 시뮬레이션하고 있습니다.");
  return value;
}

/* ───────── 시계열 생성 ───────── */

const PERIOD_DAYS: Record<ChartPeriod, number> = { "1D": 1, "1W": 7, "1M": 30, "3M": 90, "6M": 180, "1Y": 365, "5Y": 1825 };

function priceSeries(st: StockSummary, period: ChartPeriod): PricePoint[] {
  const seed = hashStr(st.ticker + period);
  if (period === "1D") {
    // 국내: 09:00~11:30 장중, 미국: 정규장 전체(데모: 11/25 종가 기준)
    const isKR = st.country === "KR";
    const n = isKR ? 31 : 79;
    const start = isKR ? new Date(`${DEMO_TODAY}T09:00:00+09:00`) : new Date("2026-11-25T23:30:00+09:00");
    const prev = st.price - st.change;
    const vals = walkSeries(seed, n, st.price, 0.0025, 0);
    // 시가를 전일 종가 근처로 맞춤
    const k = (prev * (1 + (st.changePct / 100) * 0.2)) / vals[0];
    return vals.map((v, i) => {
      const w = i / (n - 1);
      return {
        t: new Date(start.getTime() + i * 5 * 60000).toISOString(),
        v: v * (k * (1 - w) + 1 * w),
      };
    });
  }
  const days = PERIOD_DAYS[period];
  const step = days > 400 ? 7 : 1;
  const n = Math.max(6, Math.round(days / step));
  const drift = ((seed % 60) - 15) / 100 * Math.min(1, days / 365) + (st.hasAnalysis ? 0.06 : 0);
  const vol = period === "5Y" ? 0.035 : 0.016;
  const vals = walkSeries(seed, n, st.price, vol, drift);
  const endDate = st.country === "KR" ? DEMO_TODAY : "2026-11-25";
  return vals.map((v, i) => ({ t: addDays(endDate, -(n - 1 - i) * step), v }));
}

/* ───────── 검색 ───────── */

function norm(s: string) {
  return s.toLowerCase().replace(/\s+/g, "");
}

function rank(st: StockSummary, q: string) {
  const nq = norm(q);
  const fields = [st.ticker, st.name, st.nameEn, ...st.aliases].map(norm);
  if (fields.some((f) => f === nq)) return 100;
  if (fields.some((f) => f.startsWith(nq))) return 80;
  if (fields.some((f) => f.includes(nq))) return 50;
  return 0;
}

/* ───────── AI 예시 응답 ───────── */

function answerFor(question: string, contextTicker?: string): { answer: string; tickers?: string[] } {
  const q = question.toLowerCase();
  const hit = CANNED.map((c) => ({ c, score: c.keywords.filter((k) => q.includes(k.toLowerCase())).length }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)[0];
  if (hit) return { answer: hit.c.answer, tickers: hit.c.relatedTickers };

  // 질문에 종목명이 포함됐거나, 종목 페이지 맥락에서 질문한 경우 → 해당 종목 AI 분석으로 답변 구성
  const mentioned = STOCKS.find((st) => [st.name, st.ticker, ...st.aliases].some((k) => q.includes(k.toLowerCase())));
  const ticker = mentioned?.ticker ?? contextTicker;
  if (ticker) {
    const d = buildStockDetail(ticker);
    if (d?.aiView) {
      const v = d.aiView;
      return {
        tickers: [ticker],
        answer: `${d.summary.name}에 대한 AI PB 분석 요약입니다. 현재 투자 스탠스는 **${STANCE_LABEL[v.stance]}**입니다.

## 한 줄 요약
${v.summary}

## 최근 주가 변동 원인
${v.recentMoveCause}

## 판단 근거
${v.rationale.map((r) => `- ${r}`).join("\n")}

## 앞으로 지켜볼 변수
${v.keyVariables.map((r) => `- ${r}`).join("\n")}

## 유의사항
${v.cautions.map((r) => `- ${r}`).join("\n")}

질문하신 "${question}"에 대해 더 구체적인 답변은 실제 LLM 연동 후 제공됩니다.`,
      };
    }
    if (d) {
      return {
        tickers: [ticker],
        answer: `${d.summary.name}(${d.summary.ticker})은 현재 시세 정보만 제공되며, AI 분석 데이터는 아직 준비되지 않았습니다. 데이터 연동 후 펀더멘털·밸류에이션·수급을 종합한 분석을 제공하겠습니다.`,
      };
    }
  }
  return { answer: FALLBACK_ANSWER };
}

/* ───────── 구현 ───────── */

const IMPORTANCE_RANK: Record<Importance, number> = { high: 3, medium: 2, low: 1 };

export const mockDataSource: DataSource = {
  getCoreIndicators: () => delay({ data: CORE_INDICATORS, meta: demoMeta() }),
  getIndicatorGroups: () => delay({ data: INDICATOR_GROUPS, meta: demoMeta() }),
  getIndicatorHistory: (id, period) => {
    const it = ALL_INDICATORS.find((i) => i.id === id);
    const days = PERIOD_DAYS[period === "1D" ? "1W" : period];
    const step = days > 400 ? 7 : 1;
    const n = Math.round(days / step);
    const vals = it ? walkSeries(hashStr(id + period), n, it.value, it.category === "crypto" ? 0.025 : 0.008, ((hashStr(id) % 30) - 10) / 100 * Math.min(1, days / 365)) : [];
    return delay({ data: vals.map((v, i) => ({ t: addDays(DEMO_TODAY, -(n - 1 - i) * step), v })), meta: demoMeta(it?.updatedAt) });
  },
  getSectors: (market) => delay({ data: market ? SECTORS.filter((s) => s.market === market) : SECTORS, meta: demoMeta() }),
  getInvestorFlows: (market) => delay({ data: INVESTOR_FLOWS.filter((f) => f.market === market), meta: demoMeta(DEMO_NOW) }),
  getMovers: (kind) =>
    delay({ data: kind === "gainers" ? TOP_GAINERS : kind === "losers" ? TOP_LOSERS : TOP_TRADING_VALUE, meta: demoMeta() }),
  getPopularStocks: () =>
    delay({ data: POPULAR_SEARCHES.map((t) => STOCKS.find((s) => s.ticker === t)!).filter(Boolean), meta: demoMeta() }),
  getEconomicSeries: () => delay({ data: ECONOMIC_SERIES, meta: demoMeta("2026-11-15T09:00:00+09:00") }),
  getMarketView: () => delay({ data: MARKET_VIEW, meta: demoMeta(MARKET_VIEW.asOf, [AI_SOURCE]) }),
  getKrMarketMap: () => delay({ data: KR_MARKET_MAP, meta: demoMeta(KR_MARKET_MAP.asOf) }),

  searchStocks: async (q, limit = 8) => {
    if (!q.trim()) return [];
    const res = STOCKS.map((s) => ({ s, r: rank(s, q) }))
      .filter((x) => x.r > 0)
      .sort((a, b) => b.r - a.r || b.s.marketCap - a.s.marketCap)
      .slice(0, limit)
      .map((x) => x.s);
    return delay(res, 60 + Math.random() * 80);
  },
  getStocks: (tickers) =>
    delay({
      data: tickers ? tickers.map((t) => STOCKS.find((s) => s.ticker === t)).filter((s): s is StockSummary => !!s) : STOCKS,
      meta: demoMeta(),
    }),
  getStockDetail: (ticker) => {
    const d = buildStockDetail(ticker);
    return delay(d ? { data: d, meta: demoMeta(d.summary.updatedAt, d.aiView ? [AI_SOURCE] : []) } : null);
  },
  getPriceHistory: (ticker, period) => {
    const st = STOCKS.find((s) => s.ticker === ticker);
    return delay({ data: st ? priceSeries(st, period) : [], meta: demoMeta(st?.updatedAt ?? DEMO_NOW) }, 150 + Math.random() * 200);
  },

  getNews: (query = {}) => {
    let list = [...NEWS];
    const tickers = query.tickers ?? (query.ticker ? [query.ticker] : undefined);
    if (tickers) list = list.filter((n) => n.tickers.some((t) => tickers.includes(t)));
    if (query.category && query.category !== "all") list = list.filter((n) => n.category === query.category);
    if (query.q?.trim()) {
      const q = query.q.trim().toLowerCase();
      list = list.filter((n) => (n.title + n.summary + n.aiSummary).toLowerCase().includes(q));
    }
    list.sort((a, b) =>
      query.sort === "importance"
        ? IMPORTANCE_RANK[b.importance] - IMPORTANCE_RANK[a.importance] || b.publishedAt.localeCompare(a.publishedAt)
        : b.publishedAt.localeCompare(a.publishedAt),
    );
    if (query.limit) list = list.slice(0, query.limit);
    return delay({ data: list, meta: demoMeta() });
  },

  listBriefings: (filter = {}) =>
    delay({
      data: BRIEFING_INDEX.filter((b) => (!filter.date || b.date === filter.date) && (!filter.type || b.type === filter.type)),
      meta: demoMeta(),
    }),
  getBriefing: (id) => {
    const b = BRIEFINGS.find((x) => x.id === id);
    return delay(b ? { data: b, meta: demoMeta(b.dataAsOf, [AI_SOURCE]) } : null);
  },
  getLatestBriefing: (type) => {
    const b = BRIEFINGS.filter((x) => !type || x.type === type).sort((a, z) => z.createdAt.localeCompare(a.createdAt))[0];
    return delay(b ? { data: b, meta: demoMeta(b.dataAsOf, [AI_SOURCE]) } : null);
  },

  getEvents: (q) => {
    const list = ECON_EVENTS.filter((e) => {
      const d = e.datetime.slice(0, 10);
      if (d < q.from || d > q.to) return false;
      if (q.countries?.length && !q.countries.includes(e.country)) return false;
      if (q.categories?.length && !q.categories.includes(e.category)) return false;
      if (q.minImportance && IMPORTANCE_RANK[e.importance] < IMPORTANCE_RANK[q.minImportance]) return false;
      return true;
    });
    return delay({ data: list, meta: demoMeta() });
  },

  getReports: (q = {}) => {
    let list = [...REPORTS];
    if (q.broker) list = list.filter((r) => r.broker === q.broker);
    if (q.ticker) list = list.filter((r) => r.ticker === q.ticker);
    if (q.industry) list = list.filter((r) => r.industry === q.industry);
    if (q.category && q.category !== "all") list = list.filter((r) => r.category === q.category);
    if (q.from) list = list.filter((r) => r.date >= q.from!);
    if (q.to) list = list.filter((r) => r.date <= q.to!);
    if (q.q?.trim()) {
      const s = q.q.trim().toLowerCase();
      list = list.filter((r) => (r.title + r.aiSummary.join(" ") + (r.industry ?? "") + r.broker).toLowerCase().includes(s));
    }
    list.sort((a, b) => b.date.localeCompare(a.date));
    return delay({ data: list, meta: demoMeta() });
  },
  getBrokers: () => delay([...BROKERS, "Demo Securities US-1", "Demo Securities US-5"], 50),

  getThemes: () => delay({ data: THEMES, meta: demoMeta() }),
  getIdeas: (themeId) => delay({ data: themeId ? IDEAS.filter((i) => i.themeId === themeId) : IDEAS, meta: demoMeta(DEMO_NOW, [AI_SOURCE]) }),
  getIndustryOutlook: () => delay({ data: INDUSTRY_OUTLOOK, meta: demoMeta() }),

  getThoughtCards: (q = {}) => {
    const list = THOUGHT_CARDS.filter(
      (t) => (!q.date || t.date === q.date) && (!q.lens || t.lens === q.lens) && (!q.storylineId || t.storylineId === q.storylineId),
    ).sort((a, b) => b.date.localeCompare(a.date));
    return delay({ data: list, meta: { source: [{ label: "시장 데이터", url: null, kind: "research" }, { label: "MY PB 해석 (예시)", url: null, kind: "ai" }], updatedAt: "2026-12-03T07:30:00+09:00", isDemo: true, delayNote: "실제 시장 사례 기반 예시" } });
  },
  getThoughtDates: () => delay(Array.from(new Set(THOUGHT_CARDS.map((t) => t.date))).sort().reverse(), 40),
  getStorylines: () => delay({ data: STORYLINES, meta: demoMeta("2026-12-03T07:30:00+09:00", [AI_SOURCE]) }),

  askPB: async (_history, question, context) => {
    const ctxTicker = context?.type === "stock" ? context.id : undefined;
    const { answer, tickers } = answerFor(question, ctxTicker);
    const msg: ChatMessage = {
      id: `a-${Date.now()}`,
      role: "assistant",
      content: answer,
      createdAt: new Date().toISOString(),
      sources: [AI_SOURCE, DEMO_SOURCE],
      relatedTickers: tickers,
      context,
      isDemo: true,
    };
    return delay(msg, 700 + Math.random() * 500);
  },
};

