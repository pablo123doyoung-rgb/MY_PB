import type {
  EconomicSeries,
  Indicator,
  IndicatorGroup,
  InvestorFlow,
  MarketView,
  Mover,
  SectorPerformance,
} from "@/lib/types";
import { addDays, hashStr, walkSeries } from "@/lib/utils";
import { DEMO_NOW, DEMO_TODAY, DEMO_US_CLOSE } from "./clock";

type IndSeed = Omit<Indicator, "spark" | "change" | "updatedAt"> & { prev?: number; updatedAt?: string; vol?: number };

function ind(s: IndSeed): Indicator {
  const prev = s.prev ?? s.value / (1 + s.changePct / 100);
  const change = s.changeUnit === "bp" ? (s.value - prev) * 100 : s.value - prev;
  const spark = walkSeries(hashStr(s.id), 30, s.value, s.vol ?? 0.008, s.changePct / 100 * 3);
  return {
    ...s,
    change: Math.round(change * 100) / 100,
    spark,
    updatedAt: s.updatedAt ?? DEMO_NOW,
  };
}

const KR_OPEN = { session: "open" as const, updatedAt: DEMO_NOW };
const US_CLOSED = { session: "closed" as const, updatedAt: DEMO_US_CLOSE };

/* 홈 화면 12개 핵심 지표 */
export const CORE_INDICATORS: Indicator[] = [
  ind({ id: "kospi", name: "코스피", nameEn: "KOSPI", category: "index", country: "KR", value: 5381.6, changePct: 0.61, decimals: 2, ...KR_OPEN }),
  ind({ id: "kosdaq", name: "코스닥", nameEn: "KOSDAQ", category: "index", country: "KR", value: 735.8, changePct: 0.49, decimals: 2, ...KR_OPEN }),
  ind({ id: "spx", name: "S&P 500", nameEn: "S&P 500", category: "index", country: "US", value: 7401.3, changePct: 0.01, decimals: 2, ...US_CLOSED }),
  ind({ id: "ndx", name: "나스닥", nameEn: "NASDAQ Composite", category: "index", country: "US", value: 24689.0, changePct: -0.4, decimals: 2, ...US_CLOSED }),
  ind({ id: "dji", name: "다우존스", nameEn: "Dow Jones", category: "index", country: "US", value: 51257.3, changePct: 0.6, decimals: 2, ...US_CLOSED }),
  ind({ id: "us10y", name: "미 10년물", nameEn: "US 10Y Treasury", category: "rate", country: "US", value: 5.06, prev: 5.062, changePct: -0.04, changeUnit: "bp", unit: "%", decimals: 2, vol: 0.004, ...US_CLOSED }),
  ind({ id: "usdkrw", name: "원·달러", nameEn: "USD/KRW", category: "fx", country: "KR", value: 1468.3, changePct: 0.21, decimals: 2, vol: 0.003, ...KR_OPEN }),
  ind({ id: "dxy", name: "달러인덱스", nameEn: "DXY", category: "fx", country: "US", value: 104.83, changePct: 0.11, decimals: 2, vol: 0.003, session: "24h" }),
  ind({ id: "wti", name: "WTI", nameEn: "WTI Crude", category: "commodity", country: "GLOBAL", value: 86.99, changePct: 0.67, unit: "$", decimals: 2, vol: 0.015, session: "24h" }),
  ind({ id: "gold", name: "금", nameEn: "Gold", category: "commodity", country: "GLOBAL", value: 3651.9, changePct: 1.4, unit: "$", decimals: 1, session: "24h" }),
  ind({ id: "vix", name: "VIX", nameEn: "CBOE VIX", category: "volatility", country: "US", value: 19.42, changePct: 3.1, decimals: 2, vol: 0.04, ...US_CLOSED }),
  ind({ id: "btc", name: "비트코인", nameEn: "Bitcoin", category: "crypto", country: "GLOBAL", value: 59238, changePct: 0.2, unit: "$", decimals: 0, vol: 0.02, session: "24h" }),
];

const byId = Object.fromEntries(CORE_INDICATORS.map((i) => [i.id, i]));

/* Market Overview 전체 그룹 */
export const INDICATOR_GROUPS: IndicatorGroup[] = [
  {
    id: "kr",
    title: "국내 증시",
    titleEn: "Korea Equities",
    region: "KR",
    indicators: [
      byId.kospi,
      byId.kosdaq,
      ind({ id: "kospi200", name: "코스피200", nameEn: "KOSPI 200", category: "index", country: "KR", value: 834.1, changePct: 0.34, decimals: 2, ...KR_OPEN }),
      ind({ id: "krx300", name: "KRX 300", nameEn: "KRX 300", category: "index", country: "KR", value: 4235.7, changePct: 0.38, decimals: 2, ...KR_OPEN }),
    ],
  },
  {
    id: "us",
    title: "미국 증시",
    titleEn: "US Equities",
    region: "US",
    indicators: [
      byId.spx,
      byId.ndx,
      byId.dji,
      ind({ id: "rut", name: "러셀 2000", nameEn: "Russell 2000", category: "index", country: "US", value: 2781.2, changePct: 0.5, decimals: 2, ...US_CLOSED }),
      ind({ id: "sox", name: "필라델피아 반도체", nameEn: "PHLX Semiconductor", category: "index", country: "US", value: 9626.8, changePct: -2.6, decimals: 2, vol: 0.016, ...US_CLOSED }),
    ],
  },
  {
    id: "eu",
    title: "유럽 증시",
    titleEn: "Europe Equities",
    region: "EU",
    indicators: [
      ind({ id: "sx5e", name: "유로스톡스50", nameEn: "Euro Stoxx 50", category: "index", country: "EU", value: 6210.6, changePct: 1.2, decimals: 2, session: "closed", updatedAt: "2026-12-03T01:30:00+09:00" }),
      ind({ id: "dax", name: "독일 DAX", nameEn: "DAX", category: "index", country: "EU", value: 25801.2, changePct: 0.9, decimals: 2, session: "closed", updatedAt: "2026-12-03T01:30:00+09:00" }),
      ind({ id: "ftse", name: "영국 FTSE100", nameEn: "FTSE 100", category: "index", country: "EU", value: 10924.1, changePct: 1.3, decimals: 2, session: "closed", updatedAt: "2026-12-03T01:30:00+09:00" }),
    ],
  },
  {
    id: "asia",
    title: "중국·홍콩·일본",
    titleEn: "Asia Equities",
    region: "ASIA",
    indicators: [
      ind({ id: "shcomp", name: "상해종합", nameEn: "Shanghai Composite", category: "index", country: "CN", value: 3667.8, changePct: 0.4, decimals: 2, session: "open" }),
      ind({ id: "hsi", name: "항셍", nameEn: "Hang Seng", category: "index", country: "HK", value: 22663.4, changePct: -0.6, decimals: 2, session: "open" }),
      ind({ id: "hstech", name: "항셍테크", nameEn: "Hang Seng TECH", category: "index", country: "HK", value: 5214.6, changePct: -0.9, decimals: 2, session: "open" }),
      ind({ id: "n225", name: "닛케이225", nameEn: "Nikkei 225", category: "index", country: "JP", value: 60632.7, changePct: 0.5, decimals: 2, session: "open" }),
    ],
  },
  {
    id: "rates",
    title: "주요국 금리",
    titleEn: "Rates",
    region: "GLOBAL",
    indicators: [
      ind({ id: "us2y", name: "미 2년물", nameEn: "US 2Y", category: "rate", country: "US", value: 4.86, prev: 4.85, changePct: 0.2, changeUnit: "bp", unit: "%", decimals: 3, vol: 0.004, ...US_CLOSED }),
      byId.us10y,
      ind({ id: "kr3y", name: "국고채 3년", nameEn: "KTB 3Y", category: "rate", country: "KR", value: 3.118, prev: 3.105, changePct: 0.4, changeUnit: "bp", unit: "%", decimals: 3, vol: 0.003, ...KR_OPEN }),
      ind({ id: "kr10y", name: "국고채 10년", nameEn: "KTB 10Y", category: "rate", country: "KR", value: 3.462, prev: 3.448, changePct: 0.4, changeUnit: "bp", unit: "%", decimals: 3, vol: 0.003, ...KR_OPEN }),
      ind({ id: "de10y", name: "독일 10년물", nameEn: "Bund 10Y", category: "rate", country: "EU", value: 3.31, prev: 3.32, changePct: -0.3, changeUnit: "bp", unit: "%", decimals: 3, vol: 0.003, session: "closed" }),
      ind({ id: "jp10y", name: "일본 10년물", nameEn: "JGB 10Y", category: "rate", country: "JP", value: 2.184, prev: 2.176, changePct: 0.4, changeUnit: "bp", unit: "%", decimals: 3, vol: 0.003, session: "open" }),
    ],
  },
  {
    id: "fx",
    title: "환율",
    titleEn: "FX",
    region: "GLOBAL",
    indicators: [
      byId.usdkrw,
      byId.dxy,
      ind({ id: "jpykrw", name: "원·엔(100엔)", nameEn: "JPY/KRW", category: "fx", country: "KR", value: 942.6, changePct: 0.18, decimals: 2, vol: 0.003, ...KR_OPEN }),
      ind({ id: "eurkrw", name: "원·유로", nameEn: "EUR/KRW", category: "fx", country: "KR", value: 1585.7, changePct: 0.2, decimals: 2, vol: 0.003, ...KR_OPEN }),
      ind({ id: "usdcny", name: "달러·위안", nameEn: "USD/CNY", category: "fx", country: "CN", value: 6.66, changePct: 0.0, decimals: 4, vol: 0.002, session: "open" }),
    ],
  },
  {
    id: "bonds",
    title: "채권·크레딧",
    titleEn: "Bonds & Credit",
    region: "GLOBAL",
    indicators: [
      ind({ id: "us2s10s", name: "미 2-10년 스프레드", nameEn: "US 2s10s", category: "bond", country: "US", value: 0.2, prev: 0.21, changePct: -4.8, changeUnit: "bp", unit: "%p", decimals: 3, vol: 0.01, ...US_CLOSED }),
      ind({ id: "hyoas", name: "미 하이일드 스프레드", nameEn: "US HY OAS", category: "bond", country: "US", value: 3.12, prev: 3.18, changePct: -1.9, changeUnit: "bp", unit: "%p", decimals: 2, vol: 0.01, ...US_CLOSED }),
      ind({ id: "kraa", name: "회사채 AA- 3년", nameEn: "KR Corp AA- 3Y", category: "rate", country: "KR", value: 3.065, prev: 3.072, changePct: -0.2, changeUnit: "bp", unit: "%", decimals: 3, vol: 0.002, ...KR_OPEN }),
    ],
  },
  {
    id: "commodities",
    title: "원자재",
    titleEn: "Commodities",
    region: "GLOBAL",
    indicators: [
      byId.wti,
      ind({ id: "brent", name: "브렌트유", nameEn: "Brent", category: "commodity", country: "GLOBAL", value: 95.8, changePct: 1.1, unit: "$", decimals: 2, vol: 0.015, session: "24h" }),
      byId.gold,
      ind({ id: "silver", name: "은", nameEn: "Silver", category: "commodity", country: "GLOBAL", value: 44.2, changePct: 3.4, unit: "$", decimals: 2, vol: 0.02, session: "24h" }),
      ind({ id: "copper", name: "구리", nameEn: "Copper", category: "commodity", country: "GLOBAL", value: 5.563, changePct: 1.4, unit: "$", decimals: 3, vol: 0.012, session: "24h" }),
      ind({ id: "natgas", name: "천연가스", nameEn: "Natural Gas", category: "commodity", country: "US", value: 4.326, changePct: 2.4, unit: "$", decimals: 3, vol: 0.03, session: "24h" }),
    ],
  },
  {
    id: "crypto",
    title: "가상자산",
    titleEn: "Digital Assets",
    region: "GLOBAL",
    indicators: [
      byId.btc,
      ind({ id: "eth", name: "이더리움", nameEn: "Ethereum", category: "crypto", country: "GLOBAL", value: 1661.0, changePct: 0.3, unit: "$", decimals: 1, vol: 0.025, session: "24h" }),
      ind({ id: "sol", name: "솔라나", nameEn: "Solana", category: "crypto", country: "GLOBAL", value: 148.9, changePct: 3.42, unit: "$", decimals: 2, vol: 0.03, session: "24h" }),
      ind({ id: "kimchi", name: "BTC 김치프리미엄", nameEn: "Kimchi Premium", category: "crypto", country: "KR", value: 1.84, prev: 1.62, changePct: 13.6, unit: "%", decimals: 2, vol: 0.05, session: "24h" }),
    ],
  },
  {
    id: "vol",
    title: "변동성 지표",
    titleEn: "Volatility",
    region: "GLOBAL",
    indicators: [
      byId.vix,
      ind({ id: "vkospi", name: "VKOSPI", nameEn: "VKOSPI", category: "volatility", country: "KR", value: 27.84, changePct: -1.9, decimals: 2, vol: 0.03, ...KR_OPEN }),
      ind({ id: "move", name: "MOVE 지수", nameEn: "ICE BofA MOVE", category: "volatility", country: "US", value: 112.6, changePct: 0.8, decimals: 1, vol: 0.02, ...US_CLOSED }),
    ],
  },
];

export const ALL_INDICATORS: Indicator[] = INDICATOR_GROUPS.flatMap((g) => g.indicators);

/** 지표별 기간 시계열 (비교 차트용) */
export function indicatorHistory(id: string, days: number) {
  const it = ALL_INDICATORS.find((i) => i.id === id);
  if (!it) return [];
  const series = walkSeries(hashStr(id + ":h"), days, it.value, (it.category === "crypto" ? 0.025 : 0.009), (hashStr(id) % 20 - 6) / 100);
  return series.map((v, i) => ({ t: addDays(DEMO_TODAY, i - days + 1), v }));
}

/* 섹터 수익률 (히트맵) */
export const SECTORS: SectorPerformance[] = [
  { id: "kr-semi", name: "반도체", nameEn: "Semiconductors", market: "KR", change1D: -0.92, change1W: 3.1, change1M: 9.8, weight: 32, leaders: ["005930", "000660"] },
  { id: "kr-battery", name: "2차전지", nameEn: "Batteries", market: "KR", change1D: -1.42, change1W: -3.1, change1M: -6.4, weight: 8, leaders: ["373220", "086520"] },
  { id: "kr-auto", name: "자동차", nameEn: "Autos", market: "KR", change1D: 1.38, change1W: 2.6, change1M: 2.1, weight: 7, leaders: ["005380"] },
  { id: "kr-defense", name: "방산", nameEn: "Defense", market: "KR", change1D: 2.31, change1W: 5.6, change1M: 12.4, weight: 5, leaders: ["012450"] },
  { id: "kr-bio", name: "바이오", nameEn: "Biotech", market: "KR", change1D: 0.44, change1W: -1.2, change1M: 3.5, weight: 9, leaders: ["207940"] },
  { id: "kr-finance", name: "금융", nameEn: "Financials", market: "KR", change1D: 0.92, change1W: 2.4, change1M: 5.1, weight: 10, leaders: ["105560"] },
  { id: "kr-internet", name: "인터넷", nameEn: "Internet", market: "KR", change1D: -0.21, change1W: 1.1, change1M: -2.3, weight: 5, leaders: ["035420", "035720"] },
  { id: "kr-power", name: "전력기기", nameEn: "Power Equipment", market: "KR", change1D: 2.64, change1W: 8.4, change1M: 14.7, weight: 4, leaders: [] },
  { id: "kr-ship", name: "조선", nameEn: "Shipbuilding", market: "KR", change1D: 1.12, change1W: 3.3, change1M: 7.9, weight: 5, leaders: [] },
  { id: "kr-chem", name: "화학", nameEn: "Chemicals", market: "KR", change1D: -0.94, change1W: -2.2, change1M: -4.8, weight: 4, leaders: [] },
  { id: "kr-robot", name: "로봇", nameEn: "Robotics", market: "KR", change1D: 3.12, change1W: 7.4, change1M: 18.2, weight: 2, leaders: [] },
  { id: "kr-retail", name: "유통·소비재", nameEn: "Consumer", market: "KR", change1D: -0.12, change1W: 0.4, change1M: -1.1, weight: 4, leaders: [] },
  { id: "us-tech", name: "정보기술", nameEn: "Information Technology", market: "US", change1D: -0.93, change1W: 2.88, change1M: 5.4, weight: 34, leaders: ["NVDA", "AAPL", "MSFT"] },
  { id: "us-comm", name: "커뮤니케이션", nameEn: "Communication Services", market: "US", change1D: -1.47, change1W: 5.53, change1M: 4.1, weight: 10, leaders: ["GOOGL"] },
  { id: "us-disc", name: "경기소비재", nameEn: "Consumer Discretionary", market: "US", change1D: -0.02, change1W: 3.72, change1M: 1.2, weight: 10, leaders: ["AMZN", "TSLA"] },
  { id: "us-fin", name: "금융", nameEn: "Financials", market: "US", change1D: 0.69, change1W: 1.9, change1M: 2.9, weight: 13, leaders: [] },
  { id: "us-health", name: "헬스케어", nameEn: "Health Care", market: "US", change1D: 1.68, change1W: -0.49, change1M: 1.6, weight: 9, leaders: [] },
  { id: "us-ind", name: "산업재", nameEn: "Industrials", market: "US", change1D: 0.53, change1W: 5.69, change1M: 3.3, weight: 8, leaders: [] },
  { id: "us-energy", name: "에너지", nameEn: "Energy", market: "US", change1D: 0.78, change1W: 5.08, change1M: -5.2, weight: 3, leaders: [] },
  { id: "us-util", name: "유틸리티", nameEn: "Utilities", market: "US", change1D: 1.43, change1W: 2.45, change1M: 6.8, weight: 3, leaders: [] },
  { id: "us-staples", name: "필수소비재", nameEn: "Consumer Staples", market: "US", change1D: 1.11, change1W: -0.73, change1M: -1.4, weight: 5, leaders: [] },
  { id: "us-material", name: "소재", nameEn: "Materials", market: "US", change1D: -0.03, change1W: 3.01, change1M: 0.9, weight: 2, leaders: [] },
  { id: "us-re", name: "부동산", nameEn: "Real Estate", market: "US", change1D: 0.11, change1W: 1.36, change1M: 2.2, weight: 2, leaders: [] },
];

/* 투자자별 수급 (억원) */
export const INVESTOR_FLOWS: InvestorFlow[] = (() => {
  const out: InvestorFlow[] = [];
  const base = [
    [4210, -1830, -2380],
    [-2640, 1120, 1520],
    [3180, 940, -4120],
    [5820, -1260, -4560],
    [1240, 2310, -3550],
    [-860, -1420, 2280],
    [2970, 680, -3650],
    [4410, -520, -3890],
    [-1520, 1840, -320],
    [3650, 1210, -4860],
  ];
  let d = DEMO_TODAY;
  const dates: string[] = [];
  while (dates.length < base.length) {
    const wd = new Date(`${d}T12:00:00+09:00`).getDay();
    if (wd !== 0 && wd !== 6) dates.unshift(d);
    d = addDays(d, -1);
  }
  dates.forEach((date, i) => {
    const [f, inst, ind_] = base[i];
    out.push({ date, market: "KOSPI", foreign: f, institution: inst, individual: ind_ });
    out.push({ date, market: "KOSDAQ", foreign: Math.round(f * 0.18 - 240), institution: Math.round(inst * 0.22 + 90), individual: Math.round(ind_ * 0.2 + 150) });
  });
  return out;
})();

/* 상승·하락·거래대금 상위 (국내) */
export const TOP_GAINERS: Mover[] = [
  { ticker: "012450", name: "한화에어로스페이스", market: "KOSPI", price: 965000, currency: "KRW", changePct: 3.21, tradingValue: 6120 },
  { ticker: "005380", name: "현대차", market: "KOSPI", price: 272500, currency: "KRW", changePct: 1.42, tradingValue: 3410 },
  { ticker: "105560", name: "KB금융", market: "KOSPI", price: 118900, currency: "KRW", changePct: 1.19, tradingValue: 1840 },
  { ticker: "207940", name: "삼성바이오로직스", market: "KOSPI", price: 1182000, currency: "KRW", changePct: 0.85, tradingValue: 1260 },
  { ticker: "035420", name: "NAVER", market: "KOSPI", price: 250500, currency: "KRW", changePct: 0.6, tradingValue: 1720 },
];

export const TOP_LOSERS: Mover[] = [
  { ticker: "086520", name: "에코프로", market: "KOSDAQ", price: 84300, currency: "KRW", changePct: -3.66, tradingValue: 3120 },
  { ticker: "373220", name: "LG에너지솔루션", market: "KOSPI", price: 382000, currency: "KRW", changePct: -2.05, tradingValue: 4410 },
  { ticker: "000660", name: "SK하이닉스", market: "KOSPI", price: 601500, currency: "KRW", changePct: -1.72, tradingValue: 17260 },
  { ticker: "035720", name: "카카오", market: "KOSPI", price: 58300, currency: "KRW", changePct: -1.19, tradingValue: 1380 },
  { ticker: "005930", name: "삼성전자", market: "KOSPI", price: 100100, currency: "KRW", changePct: -1.08, tradingValue: 20940 },
];

export const TOP_TRADING_VALUE: Mover[] = [...TOP_GAINERS, ...TOP_LOSERS]
  .sort((a, b) => b.tradingValue - a.tradingValue)
  .slice(0, 6);

export const POPULAR_SEARCHES = ["005930", "NVDA", "000660", "TSLA", "012450", "AAPL", "005380", "MSFT"];

/* 주요 경제지표 추이 */
function monthly(id: string, name: string, country: EconomicSeries["country"], unit: string, values: number[]): EconomicSeries {
  const months: string[] = [];
  for (let i = values.length - 1; i >= 0; i--) {
    const d = new Date(2026, 9 - i, 1); // 2026-10 까지
    months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }
  return { id, name, country, unit, points: values.map((v, i) => ({ t: months[i], v })) };
}

export const ECONOMIC_SERIES: EconomicSeries[] = [
  monthly("us-cpi", "미국 CPI (YoY)", "US", "%", [2.9, 3.0, 2.8, 2.7, 2.6, 2.7, 2.8, 2.7, 2.6, 2.5, 2.6, 2.5]),
  monthly("us-core-pce", "미국 근원 PCE (YoY)", "US", "%", [2.8, 2.9, 2.8, 2.7, 2.7, 2.6, 2.6, 2.7, 2.6, 2.5, 2.5, 2.4]),
  monthly("us-unemp", "미국 실업률", "US", "%", [4.2, 4.3, 4.3, 4.4, 4.4, 4.3, 4.4, 4.5, 4.4, 4.5, 4.5, 4.6]),
  monthly("fed-rate", "미국 기준금리 (상단)", "US", "%", [4.0, 4.0, 3.75, 3.75, 3.75, 3.5, 3.5, 3.5, 3.5, 3.5, 3.5, 3.5]),
  monthly("kr-cpi", "한국 CPI (YoY)", "KR", "%", [2.1, 2.4, 2.2, 2.0, 1.9, 2.1, 2.2, 2.0, 1.9, 2.0, 2.1, 2.2]),
  monthly("bok-rate", "한국 기준금리", "KR", "%", [2.5, 2.5, 2.5, 2.25, 2.25, 2.25, 2.25, 2.25, 2.25, 2.25, 2.25, 2.25]),
  monthly("kr-export", "한국 수출 증가율 (YoY)", "KR", "%", [3.6, 8.4, 6.2, -1.2, 4.8, 9.1, 5.5, 7.3, 11.2, 8.8, 6.4, 9.7]),
];

/* AI PB's Market View */
export const MARKET_VIEW: MarketView = {
  stance: "neutral",
  headline: "금리 5%·달러 강세·유가라는 매크로 역풍 속에서, AI로 향하는 돈은 줄지 않고 '어디로' 가는지만 바뀌고 있습니다.",
  sentiment: {
    score: 46,
    label: "중립, 경계 쪽으로 기울어짐",
    description:
      "코스피는 1주간 큰 폭으로 반등했지만, 미국 10년물이 5%대에 머물고 달러인덱스가 5거래일 연속 오르며 위험선호를 제한하고 있습니다. 반도체는 수출 규제 우려로 흔들리는 반면 전력·인프라와 방어 업종으로 자금이 이동하는 등 업종 간 온도 차가 큽니다.",
  },
  upFactors: [
    "AI 수요는 숫자로 확인되는 중 — 코어위브 가이던스 상향, 앤트로픽 IPO 수요 (11/12)",
    "AI 투자의 범위 확대: 칩이 흔들려도 전력·건설·인프라 업종은 1주 +9~14% 강세",
    "원화 약세는 자동차 등 수출주 채산성에 우호적",
    "고용 둔화(ADP 7.6만)가 이어지면 금리 상승 압력이 누그러질 여지",
  ],
  downFactors: [
    "미 10년물 5.06% — 채권만으로 5%를 받는 환경에서 성장주의 상대 매력 약화",
    "연준 금리 인상 기대에 달러 5거래일 연속 강세, 외국인 수급 부담",
    "엔비디아 리더십 공백에 이어 칩 우회 반출 인정·상원 청문회 등 규제 리스크",
    "호르무즈 유조선 추가 피격 — 유가→물가→금리로 이어지는 고리 재가동 가능성",
  ],
  shortTermOutlook:
    "이번 주 방향은 금요일(12/4) 미국 비농업고용이 쥐고 있습니다. 고용이 예상보다 약하게 나와도 금리가 내려오지 않는다면 시장이 물가를 더 걱정한다는 뜻이어서 성장주에 부담이 이어질 수 있습니다. 코스피는 1주 급반등 이후 반도체 규제 뉴스와 환율에 따라 등락이 커질 가능성이 높습니다.",
  cautions: [
    "반도체 하락이 '수요'가 아니라 '규제' 때문이라면, 실적 추정치와 무관하게 하락이 길어질 수 있습니다.",
    "유가 상승이 발언(noise)인지 실제 공급 차질(trend)인지 구분하세요 — 11/13과 12/3은 성격이 다릅니다.",
    "AI 테마 안에서도 종목 간 격차가 큽니다. '같은 AI'라는 이유로 묶어 판단하지 않는 것이 좋습니다.",
  ],
  comment:
    "지금 시장의 질문은 'AI냐 아니냐'가 아니라 '금리 5%를 이길 만큼 확실한 성장인가'입니다. 엔비디아처럼 불확실성이 커진 곳에서는 돈이 빠지고, 수요가 숫자로 찍히는 곳(가이던스 상향, 전력 인프라 수주)으로 옮겨가고 있습니다. 반도체 비중이 높다면 규제 뉴스에 대한 민감도를 점검하고, 새로 관심을 두는 업종은 '숫자로 확인된 수요'가 있는지를 먼저 보시길 권합니다.",
  confidence: "medium",
  asOf: DEMO_NOW,
};
