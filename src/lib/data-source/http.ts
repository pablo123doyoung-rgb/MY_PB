import type { DataSource } from "./types";

/**
 * HttpDataSource — 실제 API 연동용 골격.
 *
 * 브라우저는 외부 금융 API를 직접 호출하지 않고 같은 도메인의 Route Handler(/api/*)만 호출합니다.
 * Route Handler(app/api/**\/route.ts)가 서버 환경변수(MARKET_DATA_API_KEY, OPEN_DART_API_KEY,
 * OPENAI_API_KEY 등)로 외부 API를 호출하고, 응답을 lib/types 의 도메인 타입으로 정규화해 반환합니다.
 * → API 키는 클라이언트 번들에 절대 포함되지 않습니다.
 *
 * 엔드포인트 제안
 *   GET  /api/market/indicators            → WithMeta<Indicator[]>
 *   GET  /api/market/history?id=&period=   → WithMeta<PricePoint[]>
 *   GET  /api/stocks/search?q=             → StockSummary[]
 *   GET  /api/stocks/:ticker               → WithMeta<StockDetail>   (DART·재무 API 결합)
 *   GET  /api/news?ticker=&category=&q=    → WithMeta<NewsItem[]>
 *   GET  /api/briefings?date=&type=        → WithMeta<BriefingIndexItem[]>  (Supabase)
 *   GET  /api/calendar?from=&to=           → WithMeta<EconEvent[]>
 *   GET  /api/flow/cards?date=&lens=       → WithMeta<ThoughtCard[]>  (배치 생성 결과, Supabase)
 *   GET  /api/flow/storylines              → WithMeta<Storyline[]>
 *   POST /api/ai/chat                      → ChatMessage (LLM, 스트리밍 권장)
 */

async function get<T>(path: string): Promise<T> {
  const res = await fetch(path, { headers: { Accept: "application/json" } });
  if (res.status === 404) return null as T;
  if (!res.ok) throw new Error(`요청 실패 (${res.status}) — ${path}`);
  return res.json() as Promise<T>;
}

const qs = (o: Record<string, unknown>) =>
  new URLSearchParams(
    Object.entries(o)
      .filter(([, v]) => v !== undefined && v !== "")
      .map(([k, v]) => [k, Array.isArray(v) ? v.join(",") : String(v)]),
  ).toString();

export const httpDataSource: DataSource = {
  getCoreIndicators: () => get("/api/market/indicators?set=core"),
  getIndicatorGroups: () => get("/api/market/indicators?set=all"),
  getIndicatorHistory: (id, period) => get(`/api/market/history?${qs({ id, period })}`),
  getSectors: (market) => get(`/api/market/sectors?${qs({ market })}`),
  getInvestorFlows: (market) => get(`/api/market/flows?${qs({ market })}`),
  getMovers: (kind) => get(`/api/market/movers?${qs({ kind })}`),
  getPopularStocks: () => get("/api/stocks/popular"),
  getEconomicSeries: () => get("/api/macro/series"),
  getMarketView: () => get("/api/ai/market-view"),
  getKrMarketMap: () => get("/api/market/kr-map"),

  searchStocks: (q, limit) => get(`/api/stocks/search?${qs({ q, limit })}`),
  getStocks: (tickers) => get(`/api/stocks?${qs({ tickers })}`),
  getStockDetail: (ticker) => get(`/api/stocks/${encodeURIComponent(ticker)}`),
  getPriceHistory: (ticker, period) => get(`/api/stocks/${encodeURIComponent(ticker)}/history?${qs({ period })}`),

  getNews: (q = {}) => get(`/api/news?${qs({ ...q })}`),

  listBriefings: (f = {}) => get(`/api/briefings?${qs({ ...f })}`),
  getBriefing: (id) => get(`/api/briefings/${encodeURIComponent(id)}`),
  getLatestBriefing: (type) => get(`/api/briefings/latest?${qs({ type })}`),

  getEvents: (q) => get(`/api/calendar?${qs({ ...q })}`),

  getReports: (q = {}) => get(`/api/research?${qs({ ...q })}`),
  getBrokers: () => get("/api/research/brokers"),

  getThemes: () => get("/api/ideas/themes"),
  getIdeas: (themeId) => get(`/api/ideas?${qs({ themeId })}`),
  getIndustryOutlook: () => get("/api/ideas/industries"),

  getThoughtCards: (q = {}) => get(`/api/flow/cards?${qs({ ...q })}`),
  getThoughtDates: () => get("/api/flow/dates"),
  getStorylines: () => get("/api/flow/storylines"),

  askPB: async (history, question, context) => {
    const res = await fetch("/api/ai/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ history, question, context }),
    });
    if (!res.ok) throw new Error(`AI 응답 실패 (${res.status})`);
    return res.json();
  },
};
