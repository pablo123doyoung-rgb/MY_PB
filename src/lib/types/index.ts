/**
 * MY PB 도메인 타입 정의.
 * Mock 데이터와 실제 API 응답은 모두 이 타입으로 정규화됩니다.
 * (API 어댑터가 외부 응답 → 아래 타입으로 변환하는 책임을 가집니다.)
 */

/* ───────── 공통 ───────── */

export type ISODate = string; // "2026-11-27"
export type ISODateTime = string; // "2026-11-27T07:30:00+09:00"

export type Stance = "very_positive" | "positive" | "neutral" | "negative" | "very_negative";
export type Impact = "positive" | "neutral" | "negative";
export type Importance = "high" | "medium" | "low";
export type Confidence = "high" | "medium" | "low";
export type Country = "KR" | "US" | "EU" | "CN" | "HK" | "JP" | "GLOBAL";
export type Currency = "KRW" | "USD";
export type ChartPeriod = "1D" | "1W" | "1M" | "3M" | "6M" | "1Y" | "5Y";

export interface SourceRef {
  label: string;
  /** 원문 링크. 데모 데이터에는 존재하지 않는 링크를 넣지 않습니다(null). */
  url: string | null;
  kind: "demo" | "market_data" | "news" | "filing" | "research" | "official" | "ai";
}

/** 모든 금융 데이터에 붙는 출처/기준 시각 메타 정보 */
export interface DataMeta {
  source: SourceRef[];
  updatedAt: ISODateTime;
  /** true면 UI에 Demo 배지를 반드시 노출 */
  isDemo: boolean;
  delayNote?: string;
}

export interface WithMeta<T> {
  data: T;
  meta: DataMeta;
}

export interface PricePoint {
  t: string; // ISO date or datetime
  v: number;
}

/* ───────── 시장 지표 ───────── */

export type IndicatorCategory = "index" | "rate" | "fx" | "commodity" | "crypto" | "volatility" | "bond";

export interface Indicator {
  id: string;
  name: string;
  nameEn: string;
  category: IndicatorCategory;
  country: Country;
  value: number;
  change: number;
  changePct: number;
  /** 금리처럼 bp 변화로 보여야 하는 지표 */
  changeUnit?: "pct" | "bp";
  unit?: string;
  decimals: number;
  spark: number[];
  updatedAt: ISODateTime;
  /** 장 상태: 장중/마감/24시간 */
  session?: "open" | "closed" | "24h";
}

export interface IndicatorGroup {
  id: string;
  title: string;
  titleEn: string;
  region: string;
  indicators: Indicator[];
}

export interface SectorPerformance {
  id: string;
  name: string;
  nameEn: string;
  market: "KR" | "US";
  change1D: number;
  change1W: number;
  change1M: number;
  weight: number; // 시가총액 비중(히트맵 크기)
  leaders: string[]; // ticker
}

export interface InvestorFlow {
  date: ISODate;
  market: "KOSPI" | "KOSDAQ";
  /** 단위: 억원, 순매수(+) */
  foreign: number;
  institution: number;
  individual: number;
}

export interface Mover {
  ticker: string;
  name: string;
  market: string;
  price: number;
  currency: Currency;
  changePct: number;
  /** 거래대금(억원 또는 백만달러) */
  tradingValue: number;
}

export interface EconomicSeries {
  id: string;
  name: string;
  country: Country;
  unit: string;
  points: PricePoint[];
}

export interface MarketView {
  stance: Stance;
  headline: string;
  sentiment: { score: number; label: string; description: string };
  upFactors: string[];
  downFactors: string[];
  shortTermOutlook: string;
  cautions: string[];
  comment: string;
  confidence: Confidence;
  asOf: ISODateTime;
}

/* ───────── 종목 ───────── */

export type ListingMarket = "KOSPI" | "KOSDAQ" | "NASDAQ" | "NYSE";

export interface StockSummary {
  ticker: string;
  name: string;
  nameEn: string;
  /** 검색용 별칭 (예: 삼전, 하이닉스, NVDA) */
  aliases: string[];
  market: ListingMarket;
  country: "KR" | "US";
  currency: Currency;
  sector: string;
  price: number;
  change: number;
  changePct: number;
  /** KRW: 억원, USD: 십억달러 */
  marketCap: number;
  volume: number;
  /** KRW: 억원, USD: 백만달러 */
  tradingValue: number;
  updatedAt: ISODateTime;
  /** 상세 AI 분석 데이터 보유 여부 */
  hasAnalysis: boolean;
  /** true면 공개 화면에 시세를 보여 줄 권리가 없어 숫자 대신 외부 시세 링크를 보여 줌 */
  priceHidden?: boolean;
}

export interface StockProfile {
  description: string;
  businesses: { name: string; share?: number; note?: string }[];
  founded?: string;
  headquarters?: string;
  ceo?: string;
  employees?: number;
  fiscalYearEnd?: string;
}

export interface FinancialPeriod {
  period: string; // "2025" | "3Q25"
  revenue: number;
  operatingIncome: number;
  netIncome: number;
  opMargin: number;
  roe: number | null;
  eps: number;
  debtRatio: number | null;
  operatingCashFlow: number;
  freeCashFlow: number;
}

export interface Financials {
  unit: string; // "조원" | "십억달러"
  epsUnit: string; // "원" | "달러"
  annual: FinancialPeriod[];
  quarterly: FinancialPeriod[];
}

export interface Valuation {
  per: number | null;
  pbr: number | null;
  psr: number | null;
  evEbitda: number | null;
  dividendYield: number | null;
  history: { period: string; per: number | null; pbr: number | null }[];
  peers: { ticker: string; name: string; per: number | null; pbr: number | null; evEbitda: number | null }[];
}

export type Rating = "strong_buy" | "buy" | "hold" | "sell" | "strong_sell";

export interface AnalystConsensus {
  distribution: Record<Rating, number>;
  avgTarget: number;
  highTarget: number;
  lowTarget: number;
  coverage: number;
  changes: { date: ISODate; broker: string; rating: Rating; prevTarget: number | null; newTarget: number }[];
  reports: { id: string; date: ISODate; broker: string; title: string; rating: Rating; target: number }[];
}

export interface AIStockView {
  stance: Stance;
  summary: string;
  rationale: string[];
  recentMoveCause: string;
  fundamental: string;
  valuation: string;
  sentiment: string;
  shortTerm: string;
  longTerm: string;
  keyVariables: string[];
  cautions: string[];
  finalComment: string[];
  confidence: Confidence;
  basis: { asOf: ISODateTime; sources: SourceRef[]; uncertainty: string };
}

export interface BullBearCase {
  bull: { growthDrivers: string[]; catalysts: string[]; earningsUpside: string[] };
  bear: { risks: string[]; competition: string[]; uncertainties: string[] };
}

export type CatalystType = "earnings" | "dividend" | "product" | "industry" | "policy" | "other";

export interface CatalystEvent {
  id: string;
  date: ISODate;
  type: CatalystType;
  title: string;
  description: string;
  importance: Importance;
  confirmed: boolean;
}

/* ───────── PB 판단 (매수·보유·매도) ───────── */

export type PBAction = "buy" | "accumulate" | "hold" | "reduce" | "sell";
export type InvestorProfile = "성장주" | "퀄리티" | "사이클" | "턴어라운드" | "고베타";

/**
 * 개별 종목에 대한 PB 판단. 개인 상황을 고려한 권유가 아닌, 현재 가격에서의
 * 기대수익 대비 위험을 정리한 일반 의견입니다.
 */
export interface PBVerdict {
  action: PBAction;
  strategy: "신규 매수" | "조정 시 매수" | "보유·관망" | "비중 축소" | "매도 검토";
  oneLine: string;
  profile: InvestorProfile;
  /** 투자 포인트 3~5 */
  thesis: string[];
  /** 투자논리를 깨뜨릴 가능성이 큰 순서 */
  risks: { risk: string; signal: string; breaks: string }[];
  /** 앞으로 확인할 KPI 5 */
  kpis: string[];
  /** 12개월 시나리오별 적정가치 */
  scenarios: { bear: { price: number; note: string }; base: { price: number; note: string }; bull: { price: number; note: string } };
  /** 실적 개선을 주가가 얼마나 반영했나 */
  pricedIn: string;
  /** 이 판단을 바꿀 조건 */
  invalidation: string;
  debate: { bull: string; bear: string; winner: "bull" | "bear" | "balanced"; why: string };
  asOf: ISODateTime;
}

export interface StockDetail {
  summary: StockSummary;
  verdict: PBVerdict | null;
  profile: StockProfile;
  /** 이하 항목은 데이터가 없을 수 있음 → UI에서 "데이터 없음" 상태 표시 */
  aiView: AIStockView | null;
  financials: Financials | null;
  valuation: Valuation | null;
  consensus: AnalystConsensus | null;
  bullBear: BullBearCase | null;
  catalysts: CatalystEvent[];
  high52w: number | null;
  low52w: number | null;
}

/* ───────── 뉴스 ───────── */

export type NewsCategory = "company" | "disclosure" | "industry" | "macro" | "policy" | "market";

export interface NewsItem {
  id: string;
  title: string;
  summary: string;
  aiSummary: string;
  impact: Impact;
  impactNote: string;
  importance: Importance;
  category: NewsCategory;
  publishedAt: ISODateTime;
  source: SourceRef;
  tickers: string[];
  /** 최근 주가에 영향을 준 사건 여부 */
  movedPrice?: boolean;
}

/* ───────── 브리핑 ───────── */

export type BriefingType = "morning" | "midday" | "closing" | "us_preview";

export interface BriefingMetric {
  label: string;
  value: string;
  changePct?: number;
  changeText?: string;
}

export interface BriefingSection {
  key:
    | "global"
    | "domestic"
    | "macro"
    | "rates_fx"
    | "flows"
    | "sectors"
    | "corporate"
    | "broker"
    | "schedule"
    | "factors"
    | "ai_view";
  title: string;
  titleEn: string;
  paragraphs: string[];
  bullets?: string[];
  metrics?: BriefingMetric[];
}

export interface BriefingIssue {
  title: string;
  detail: string;
  impact: Impact;
  tickers?: string[];
}

export interface Briefing {
  id: string;
  date: ISODate;
  type: BriefingType;
  title: string;
  oneLiner: string;
  createdAt: ISODateTime;
  dataAsOf: ISODateTime;
  sources: SourceRef[];
  /** What happened / Why / So what / What's next */
  framework: { whatHappened: string; why: string; soWhat: string; whatsNext: string };
  executiveSummary: string[];
  topIssues: BriefingIssue[];
  sections: BriefingSection[];
  watchSectors: { name: string; reason: string; tickers: string[] }[];
  risks: string[];
  upFactors: string[];
  downFactors: string[];
  aiView: { stance: Stance; comment: string };
  isDemo: boolean;
}

export interface BriefingIndexItem {
  id: string;
  date: ISODate;
  type: BriefingType;
  title: string;
  oneLiner: string;
  stance: Stance;
  createdAt: ISODateTime;
}

/* ───────── 경제 일정 ───────── */

export type EventCategory =
  | "central_bank"
  | "inflation"
  | "growth"
  | "employment"
  | "earnings"
  | "dividend"
  | "ipo"
  | "policy"
  | "industry";

export interface EconEvent {
  id: string;
  datetime: ISODateTime; // KST
  country: Country;
  category: EventCategory;
  title: string;
  importance: Importance;
  previous?: string | null;
  forecast?: string | null;
  actual?: string | null;
  impactNote: string;
  tickers?: string[];
}

/* ───────── 리서치 ───────── */

export type ReportCategory = "company" | "industry" | "macro" | "strategy";

export interface ResearchReport {
  id: string;
  date: ISODate;
  broker: string;
  category: ReportCategory;
  title: string;
  ticker?: string;
  industry?: string;
  rating?: Rating | null;
  prevRating?: Rating | null;
  target?: number | null;
  prevTarget?: number | null;
  analyst?: string;
  aiSummary: string[];
  /** 정식 이용 권한 확보 전에는 null → "원문 제공 준비 중" */
  originalUrl: string | null;
  isDemo: boolean;
}

/* ───────── 투자 아이디어 ───────── */

export interface ThemePerformance {
  id: string;
  name: string;
  nameEn: string;
  change1D: number;
  change1M: number;
  /** 1개월 자금 유입(억원, +유입/-유출) */
  flow1M: number;
}

export interface InvestmentIdea {
  id: string;
  themeId: string;
  title: string;
  stance: Stance;
  horizon: "단기" | "중기" | "장기";
  tags: string[];
  background: string;
  thesis: string;
  relatedStocks: string[];
  relatedEtfs: { name: string; ticker: string }[];
  keyVariables: string[];
  risks: string[];
  aiInsight: string;
  updatedAt: ISODateTime;
}

export interface IndustryOutlook {
  id: string;
  name: string;
  environment: "우호적" | "중립" | "비우호적";
  summary: string;
  policyBenefit: boolean;
  earningsGrowth: number; // 다음 연도 이익 성장률 컨센서스(%)
}

/* ───────── AI 채팅 ───────── */

export interface ChatContext {
  type: "stock" | "briefing" | "news" | "idea" | "general";
  id: string;
  label: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: ISODateTime;
  sources?: SourceRef[];
  relatedTickers?: string[];
  context?: ChatContext;
  /** 예시 응답(LLM 미연동) 여부 */
  isDemo?: boolean;
}

/* ───────── 관심종목 ───────── */

export interface WatchlistGroup {
  id: string;
  name: string;
  tickers: string[];
}

export interface WatchlistState {
  version: 1;
  groups: WatchlistGroup[];
  activeGroupId: string;
}

/* ───────── 생각의 흐름 (Thought Flow) ─────────
 * 시장의 사실(Signal) 하나를 투자자의 생각 단계(Chain)로 풀어낸 카드.
 * "필라델피아 반도체 +5% → 반도체에 돈이 다시 들어오나?" 처럼
 * What happened → So what → 질문 → 다음에 확인할 것 순서로 구성됩니다.
 */

/** 세 가지 관점(렌즈) */
export type ThoughtLens = "macro" | "corporate" | "theme";

export type ThoughtTopic =
  | "금리"
  | "환율"
  | "유가"
  | "물가"
  | "연준"
  | "전쟁·지정학"
  | "고용"
  | "실적"
  | "가이던스"
  | "수주"
  | "지배구조"
  | "AI"
  | "반도체"
  | "전력"
  | "규제";

/**
 * 신호의 지속성 판단
 * - noise: 말 한마디·일회성 이벤트 → 되돌림 가능
 * - watch: 방향은 나왔지만 확인이 더 필요
 * - trend: 숫자·사건으로 확인된 추세 신호
 */
export type Durability = "noise" | "watch" | "trend";

export interface ThoughtCard {
  id: string;
  date: ISODate;
  lens: ThoughtLens;
  topics: ThoughtTopic[];
  /** 사실(What happened) — 숫자 포함 한 문장 */
  signal: string;
  metric?: { label: string; value: string; change?: string; tone?: "up" | "down" | "flat" };
  /** 생각의 단계 (So what) — 1~3단계 */
  chain: string[];
  /** 투자자가 스스로 던질 질문 */
  question?: string;
  /** 다음에 확인할 것 (What's next) */
  watch: string;
  /** 국내 시장 연결고리 */
  krLink?: { note: string; tickers: string[] };
  durability: Durability;
  /** 위험자산 관점의 방향 */
  impact: Impact;
  storylineId?: string;
  source: SourceRef;
  /** 실제 시장 사례를 바탕으로 한 예시 여부 */
  isExample: boolean;
}

export type StorylineStatus = "heating" | "contested" | "cooling";

/** 여러 날에 걸쳐 이어지는 시장의 큰 이야기 */
export interface Storyline {
  id: string;
  title: string;
  /** 이 스토리가 답하려는 핵심 질문 */
  coreQuestion: string;
  lens: ThoughtLens;
  status: StorylineStatus;
  /** 현재 시점의 해석 */
  currentRead: string;
  /** 이 해석을 바꿀 수 있는 확인 포인트 */
  checkpoints: string[];
  updatedAt: ISODateTime;
}

/* ───────── 국장 지도 (Korea Market Map) ─────────
 * 조회 상위 → 등락률 상·하위 → 테마별 자금 → 거래대금 1등
 * → 강세/약세, 주도 섹터, 주도주를 판정하는 하루 단위 스냅샷
 */

export interface KrRankItem {
  ticker: string;
  name: string;
  market: "KOSPI" | "KOSDAQ";
  changePct: number;
  /** 거래대금(억원) */
  tradingValue: number;
  themes: string[];
}

export interface KrThemeFlow {
  id: string;
  name: string;
  /** 테마 평균 등락률 */
  changePct: number;
  /** 테마 거래대금 합계(억원) */
  tradingValue: number;
  breadth: { up: number; total: number };
  /** 테마 내 거래대금 1·2위 */
  leaders: { ticker: string; name: string; changePct: number; tradingValue: number }[];
  /** 왜 움직였나 (재료) */
  why: string;
  /** 연속 강세 일수 */
  streak?: number;
}

export type MarketRegime = "strong" | "weak" | "rotation";

export interface KrMarketMap {
  date: ISODate;
  asOf: ISODateTime;
  index: { kospi: { value: number; changePct: number }; kosdaq: { value: number; changePct: number } };
  breadth: {
    kospi: { up: number; down: number; flat: number };
    kosdaq: { up: number; down: number; flat: number };
    limitUp: number;
    limitDown: number;
  };
  /** 시장 전체 거래대금(조원) */
  totalValue: number;
  mostViewed: KrRankItem[];
  gainers: KrRankItem[];
  losers: KrRankItem[];
  topValue: KrRankItem[];
  themes: KrThemeFlow[];
  verdict: {
    regime: MarketRegime;
    label: string;
    reason: string;
    leadingSectors: string[];
    leadingStock: { ticker: string; name: string; reason: string };
    /** 1~4단계를 거치며 든 생각 */
    steps: string[];
  };
}
