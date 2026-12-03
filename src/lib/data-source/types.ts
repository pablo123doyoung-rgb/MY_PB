import type {
  Briefing,
  BriefingIndexItem,
  BriefingType,
  ChartPeriod,
  ChatContext,
  ChatMessage,
  Country,
  EconEvent,
  EconomicSeries,
  EventCategory,
  Importance,
  Indicator,
  IndicatorGroup,
  IndustryOutlook,
  InvestmentIdea,
  InvestorFlow,
  KrMarketMap,
  MarketView,
  Mover,
  NewsCategory,
  NewsItem,
  PricePoint,
  ReportCategory,
  ResearchReport,
  SectorPerformance,
  Storyline,
  ThoughtCard,
  ThoughtLens,
  StockDetail,
  StockSummary,
  ThemePerformance,
  WithMeta,
} from "@/lib/types";

/**
 * 데이터 소스 계약(Contract).
 * - MockDataSource: 현재 사용. 외부 API 키 없이 전체 사이트가 동작.
 * - HttpDataSource: 추후 Next.js Route Handler(/api/*)를 호출. API 키는 서버에서만 사용.
 * UI는 이 인터페이스를 직접 알지 못하고, lib/services/* 를 통해서만 접근합니다.
 */

export interface NewsQuery {
  ticker?: string;
  tickers?: string[];
  category?: NewsCategory | "all";
  q?: string;
  sort?: "latest" | "importance";
  limit?: number;
}

export interface EventQuery {
  from: string; // ISO date
  to: string;
  countries?: Country[];
  categories?: EventCategory[];
  minImportance?: Importance;
}

export interface ReportQuery {
  broker?: string;
  ticker?: string;
  industry?: string;
  category?: ReportCategory | "all";
  q?: string;
  from?: string;
  to?: string;
}

export interface DataSource {
  /* 시장 */
  getCoreIndicators(): Promise<WithMeta<Indicator[]>>;
  getIndicatorGroups(): Promise<WithMeta<IndicatorGroup[]>>;
  getIndicatorHistory(id: string, period: ChartPeriod): Promise<WithMeta<PricePoint[]>>;
  getSectors(market?: "KR" | "US"): Promise<WithMeta<SectorPerformance[]>>;
  getInvestorFlows(market: "KOSPI" | "KOSDAQ"): Promise<WithMeta<InvestorFlow[]>>;
  getMovers(kind: "gainers" | "losers" | "value"): Promise<WithMeta<Mover[]>>;
  getPopularStocks(): Promise<WithMeta<StockSummary[]>>;
  getEconomicSeries(): Promise<WithMeta<EconomicSeries[]>>;
  getMarketView(): Promise<WithMeta<MarketView>>;
  getKrMarketMap(): Promise<WithMeta<KrMarketMap>>;

  /* 종목 */
  searchStocks(q: string, limit?: number): Promise<StockSummary[]>;
  getStocks(tickers?: string[]): Promise<WithMeta<StockSummary[]>>;
  getStockDetail(ticker: string): Promise<WithMeta<StockDetail> | null>;
  getPriceHistory(ticker: string, period: ChartPeriod): Promise<WithMeta<PricePoint[]>>;

  /* 뉴스 */
  getNews(q?: NewsQuery): Promise<WithMeta<NewsItem[]>>;

  /* 브리핑 */
  listBriefings(filter?: { date?: string; type?: BriefingType }): Promise<WithMeta<BriefingIndexItem[]>>;
  getBriefing(id: string): Promise<WithMeta<Briefing> | null>;
  getLatestBriefing(type?: BriefingType): Promise<WithMeta<Briefing> | null>;

  /* 경제 일정 */
  getEvents(q: EventQuery): Promise<WithMeta<EconEvent[]>>;

  /* 리서치 */
  getReports(q?: ReportQuery): Promise<WithMeta<ResearchReport[]>>;
  getBrokers(): Promise<string[]>;

  /* 투자 아이디어 */
  getThemes(): Promise<WithMeta<ThemePerformance[]>>;
  getIdeas(themeId?: string): Promise<WithMeta<InvestmentIdea[]>>;
  getIndustryOutlook(): Promise<WithMeta<IndustryOutlook[]>>;

  /* 생각의 흐름 */
  getThoughtCards(q?: { date?: string; lens?: ThoughtLens; storylineId?: string }): Promise<WithMeta<ThoughtCard[]>>;
  getThoughtDates(): Promise<string[]>;
  getStorylines(): Promise<WithMeta<Storyline[]>>;

  /* AI */
  askPB(history: ChatMessage[], question: string, context?: ChatContext): Promise<ChatMessage>;
}
