import type {
  AIStockView,
  AnalystConsensus,
  BullBearCase,
  CatalystEvent,
  FinancialPeriod,
  Financials,
  StockDetail,
  StockProfile,
  StockSummary,
  Valuation,
} from "@/lib/types";
import { AI_SOURCE, DEMO_NOW, DEMO_SOURCE, DEMO_US_CLOSE } from "./clock";
import { VERDICTS } from "./verdicts";

/* ───────── 헬퍼 ───────── */

function s(x: Omit<StockSummary, "change" | "updatedAt"> & { updatedAt?: string }): StockSummary {
  const prev = x.price / (1 + x.changePct / 100);
  const change = x.currency === "KRW" ? Math.round(x.price - prev) : Math.round((x.price - prev) * 100) / 100;
  return { ...x, change, updatedAt: x.updatedAt ?? (x.country === "KR" ? DEMO_NOW : DEMO_US_CLOSE) };
}

function f(
  period: string,
  revenue: number,
  operatingIncome: number,
  netIncome: number,
  roe: number | null,
  eps: number,
  debtRatio: number | null,
  operatingCashFlow: number,
  freeCashFlow: number,
): FinancialPeriod {
  return {
    period,
    revenue,
    operatingIncome,
    netIncome,
    opMargin: Math.round((operatingIncome / revenue) * 1000) / 10,
    roe,
    eps,
    debtRatio,
    operatingCashFlow,
    freeCashFlow,
  };
}

const basis = (uncertainty: string, asOf = DEMO_NOW): AIStockView["basis"] => ({
  asOf,
  sources: [DEMO_SOURCE, AI_SOURCE],
  uncertainty,
});

const dist = (strong_buy: number, buy: number, hold: number, sell: number, strong_sell = 0) => ({
  strong_buy,
  buy,
  hold,
  sell,
  strong_sell,
});

/* ───────── 종목 기본 목록 ───────── */

export const STOCKS: StockSummary[] = [
  s({ ticker: "005930", name: "삼성전자", nameEn: "Samsung Electronics", aliases: ["삼전", "samsung", "삼성"], market: "KOSPI", country: "KR", currency: "KRW", sector: "반도체", price: 100100, changePct: -1.08, marketCap: 6041000, volume: 21590000, tradingValue: 21850, hasAnalysis: true }),
  s({ ticker: "000660", name: "SK하이닉스", nameEn: "SK hynix", aliases: ["하이닉스", "hynix", "sk하이닉스"], market: "KOSPI", country: "KR", currency: "KRW", sector: "반도체", price: 601500, changePct: -1.72, marketCap: 4455000, volume: 3010000, tradingValue: 18420, hasAnalysis: true }),
  s({ ticker: "005380", name: "현대차", nameEn: "Hyundai Motor", aliases: ["현대자동차", "hyundai"], market: "KOSPI", country: "KR", currency: "KRW", sector: "자동차", price: 272500, changePct: 1.42, marketCap: 561200, volume: 1098000, tradingValue: 2950, hasAnalysis: true }),
  s({ ticker: "NVDA", name: "엔비디아", nameEn: "NVIDIA", aliases: ["nvidia", "엔비디아", "엔비"], market: "NASDAQ", country: "US", currency: "USD", sector: "반도체", price: 186.4, changePct: -3.0, marketCap: 4540, volume: 182400000, tradingValue: 33990, hasAnalysis: true }),
  s({ ticker: "AAPL", name: "애플", nameEn: "Apple", aliases: ["apple", "애플"], market: "NASDAQ", country: "US", currency: "USD", sector: "IT 하드웨어", price: 278.3, changePct: -0.07, marketCap: 4120, volume: 41200000, tradingValue: 11470, hasAnalysis: true }),
  s({ ticker: "MSFT", name: "마이크로소프트", nameEn: "Microsoft", aliases: ["microsoft", "마소", "ms"], market: "NASDAQ", country: "US", currency: "USD", sector: "소프트웨어", price: 486.2, changePct: 0.23, marketCap: 3614, volume: 18700000, tradingValue: 9090, hasAnalysis: true }),
  s({ ticker: "TSLA", name: "테슬라", nameEn: "Tesla", aliases: ["tesla", "테슬라", "테슬"], market: "NASDAQ", country: "US", currency: "USD", sector: "자동차", price: 412.8, changePct: 0.03, marketCap: 1372, volume: 96300000, tradingValue: 39750, hasAnalysis: true }),
  // ↓ 검색·시세만 제공(상세 분석 데이터 준비 중) — 데이터 없음 상태 시연용
  s({ ticker: "373220", name: "LG에너지솔루션", nameEn: "LG Energy Solution", aliases: ["엘지엔솔", "lg엔솔"], market: "KOSPI", country: "KR", currency: "KRW", sector: "2차전지", price: 382000, changePct: -2.05, marketCap: 893900, volume: 1154000, tradingValue: 4410, hasAnalysis: false }),
  s({ ticker: "012450", name: "한화에어로스페이스", nameEn: "Hanwha Aerospace", aliases: ["한화에어로"], market: "KOSPI", country: "KR", currency: "KRW", sector: "방산", price: 965000, changePct: 3.21, marketCap: 489200, volume: 634000, tradingValue: 6120, hasAnalysis: false }),
  s({ ticker: "207940", name: "삼성바이오로직스", nameEn: "Samsung Biologics", aliases: ["삼바"], market: "KOSPI", country: "KR", currency: "KRW", sector: "바이오", price: 1182000, changePct: 0.85, marketCap: 841300, volume: 106600, tradingValue: 1260, hasAnalysis: false }),
  s({ ticker: "105560", name: "KB금융", nameEn: "KB Financial Group", aliases: ["kb", "국민은행"], market: "KOSPI", country: "KR", currency: "KRW", sector: "금융", price: 118900, changePct: 1.19, marketCap: 453600, volume: 1547000, tradingValue: 1840, hasAnalysis: false }),
  s({ ticker: "035420", name: "NAVER", nameEn: "NAVER", aliases: ["네이버", "naver"], market: "KOSPI", country: "KR", currency: "KRW", sector: "인터넷", price: 250500, changePct: 0.6, marketCap: 393000, volume: 693500, tradingValue: 1720, hasAnalysis: false }),
  s({ ticker: "035720", name: "카카오", nameEn: "Kakao", aliases: ["kakao"], market: "KOSPI", country: "KR", currency: "KRW", sector: "인터넷", price: 58300, changePct: -1.19, marketCap: 258700, volume: 2367000, tradingValue: 1380, hasAnalysis: false }),
  s({ ticker: "086520", name: "에코프로", nameEn: "EcoPro", aliases: ["ecopro"], market: "KOSDAQ", country: "KR", currency: "KRW", sector: "2차전지", price: 84300, changePct: -3.66, marketCap: 112200, volume: 3701000, tradingValue: 3120, hasAnalysis: false }),
  s({ ticker: "AMD", name: "AMD", nameEn: "Advanced Micro Devices", aliases: ["amd", "에이엠디"], market: "NASDAQ", country: "US", currency: "USD", sector: "반도체", price: 214.5, changePct: -1.2, marketCap: 348, volume: 52800000, tradingValue: 11330, hasAnalysis: false }),
  s({ ticker: "GOOGL", name: "알파벳", nameEn: "Alphabet", aliases: ["google", "구글", "alphabet"], market: "NASDAQ", country: "US", currency: "USD", sector: "인터넷", price: 318.7, changePct: -2.78, marketCap: 3858, volume: 28100000, tradingValue: 8960, hasAnalysis: false }),
  s({ ticker: "AMZN", name: "아마존", nameEn: "Amazon", aliases: ["amazon", "아마존"], market: "NASDAQ", country: "US", currency: "USD", sector: "경기소비재", price: 232.4, changePct: 0.0, marketCap: 2478, volume: 39400000, tradingValue: 9160, hasAnalysis: false }),
  s({ ticker: "AVGO", name: "브로드컴", nameEn: "Broadcom", aliases: ["broadcom", "브로드컴"], market: "NASDAQ", country: "US", currency: "USD", sector: "반도체", price: 372.1, changePct: -0.44, marketCap: 1752, volume: 21600000, tradingValue: 8040, hasAnalysis: false }),
];

/* ───────── 기업 개요 ───────── */

const PROFILES: Record<string, StockProfile> = {
  "005930": {
    description:
      "메모리 반도체(DRAM·NAND), 파운드리·시스템LSI, 스마트폰·가전, 디스플레이(자회사)까지 아우르는 국내 시가총액 1위 기업입니다. 메모리 업황이 전사 이익의 방향을 결정하며, HBM 경쟁력 회복 여부가 최근 주가의 핵심 변수입니다.",
    businesses: [
      { name: "DS (반도체)", share: 38, note: "메모리·파운드리·시스템LSI" },
      { name: "DX (모바일·가전)", share: 48, note: "갤럭시, TV, 생활가전" },
      { name: "SDC (디스플레이)", share: 9, note: "OLED 패널" },
      { name: "Harman", share: 5, note: "전장·오디오" },
    ],
    founded: "1969년",
    headquarters: "경기 수원",
    employees: 125000,
    fiscalYearEnd: "12월",
  },
  "000660": {
    description:
      "DRAM과 NAND를 생산하는 메모리 반도체 전문 기업입니다. AI 서버용 HBM(고대역폭 메모리) 시장의 선도 공급사로, 매출에서 HBM 등 고부가 DRAM 비중이 빠르게 확대되었습니다.",
    businesses: [
      { name: "DRAM", share: 77, note: "HBM, 서버·모바일 DRAM" },
      { name: "NAND", share: 21, note: "eSSD 중심" },
      { name: "기타", share: 2 },
    ],
    founded: "1983년",
    headquarters: "경기 이천",
    employees: 32000,
    fiscalYearEnd: "12월",
  },
  "005380": {
    description:
      "현대·제네시스 브랜드로 승용차, SUV, 상용차를 생산·판매하는 완성차 기업입니다. 미국 시장 판매 비중이 높아 관세·환율 정책 변화에 민감하며, 하이브리드 라인업 확대와 주주환원 정책이 주요 투자 포인트입니다.",
    businesses: [
      { name: "차량", share: 78, note: "현대·제네시스" },
      { name: "금융", share: 17, note: "현대캐피탈 등" },
      { name: "기타", share: 5 },
    ],
    founded: "1967년",
    headquarters: "서울 서초",
    employees: 75000,
    fiscalYearEnd: "12월",
  },
  NVDA: {
    description:
      "GPU와 AI 가속기, 데이터센터 네트워킹을 설계하는 팹리스 반도체 기업입니다. CUDA 소프트웨어 생태계를 기반으로 AI 학습·추론 인프라 시장에서 지배적인 점유율을 보유하고 있습니다.",
    businesses: [
      { name: "Data Center", share: 89, note: "GPU·네트워킹·시스템" },
      { name: "Gaming", share: 7 },
      { name: "Pro Visualization·Auto", share: 4 },
    ],
    founded: "1993년",
    headquarters: "미국 캘리포니아 산타클라라",
    employees: 36000,
    fiscalYearEnd: "1월",
  },
  AAPL: {
    description:
      "아이폰, 맥, 아이패드, 웨어러블 등 하드웨어와 앱스토어·클라우드·결제 등 서비스 사업을 영위합니다. 서비스 매출 비중 확대로 이익률이 구조적으로 높아졌고, 온디바이스 AI 기능이 교체 수요를 자극할지가 관심사입니다.",
    businesses: [
      { name: "iPhone", share: 50 },
      { name: "Services", share: 26 },
      { name: "Mac·iPad", share: 14 },
      { name: "Wearables·Home", share: 10 },
    ],
    founded: "1976년",
    headquarters: "미국 캘리포니아 쿠퍼티노",
    employees: 166000,
    fiscalYearEnd: "9월",
  },
  MSFT: {
    description:
      "Azure 클라우드, Microsoft 365, Windows, LinkedIn, Xbox 등을 운영하는 소프트웨어·클라우드 기업입니다. OpenAI와의 파트너십을 바탕으로 Copilot 등 생성형 AI 기능을 기업용 제품군 전반에 통합하고 있습니다.",
    businesses: [
      { name: "Intelligent Cloud", share: 42, note: "Azure, 서버 제품" },
      { name: "Productivity & Business", share: 33, note: "M365, LinkedIn, Dynamics" },
      { name: "More Personal Computing", share: 25, note: "Windows, Xbox, 검색" },
    ],
    founded: "1975년",
    headquarters: "미국 워싱턴 레드먼드",
    employees: 228000,
    fiscalYearEnd: "6월",
  },
  TSLA: {
    description:
      "전기차, 에너지 저장장치(ESS), 태양광 사업을 영위합니다. 자동차 판매 성장 둔화 속에서 자율주행(FSD)·로보택시·휴머노이드 로봇 등 미래 사업 기대가 밸류에이션의 큰 부분을 차지합니다.",
    businesses: [
      { name: "Automotive", share: 74 },
      { name: "Energy Storage", share: 14 },
      { name: "Services & Other", share: 12 },
    ],
    founded: "2003년",
    headquarters: "미국 텍사스 오스틴",
    employees: 125000,
    fiscalYearEnd: "12월",
  },
};

const BASIC_PROFILE = (st: StockSummary): StockProfile => ({
  description: `${st.name}(${st.nameEn})은 ${st.market}에 상장된 ${st.sector} 업종 기업입니다. 상세 기업 개요와 분석 데이터는 데이터 연동 후 제공될 예정입니다.`,
  businesses: [],
});

/* ───────── 재무 ───────── */

const FINANCIALS: Record<string, Financials> = {
  "005930": {
    unit: "조원",
    epsUnit: "원",
    annual: [
      f("2022", 302.2, 43.4, 55.7, 17.1, 8057, 26.4, 62.2, 8.1),
      f("2023", 258.9, 6.6, 15.5, 4.1, 2131, 25.4, 44.1, -13.4),
      f("2024", 300.9, 32.7, 34.5, 9.0, 4950, 27.3, 73.0, 18.2),
      f("2025", 331.6, 41.2, 39.8, 9.8, 5720, 26.1, 79.4, 22.6),
      f("2026E", 382.4, 72.5, 61.3, 14.2, 8810, 25.0, 104.0, 41.5),
    ],
    quarterly: [
      f("3Q25", 86.1, 12.2, 11.3, null, 1640, 26.4, 21.4, 7.3),
      f("4Q25", 88.9, 13.8, 12.1, null, 1760, 26.1, 23.0, 8.1),
      f("1Q26", 89.4, 15.6, 13.4, null, 1950, 25.8, 22.1, 7.0),
      f("2Q26", 92.1, 17.9, 14.8, null, 2150, 25.4, 25.3, 9.6),
      f("3Q26", 97.3, 19.8, 16.2, null, 2350, 25.1, 27.0, 11.2),
    ],
  },
  "000660": {
    unit: "조원",
    epsUnit: "원",
    annual: [
      f("2022", 44.6, 7.0, 2.2, 3.6, 3063, 64.1, 14.8, -4.9),
      f("2023", 32.8, -7.7, -9.1, -15.6, -12517, 86.7, 4.3, -6.0),
      f("2024", 66.2, 23.5, 19.8, 31.1, 27182, 40.5, 29.8, 11.9),
      f("2025", 92.8, 41.6, 33.4, 38.4, 45870, 33.2, 47.1, 20.4),
      f("2026E", 128.6, 64.9, 51.2, 42.0, 70310, 28.0, 70.2, 34.8),
    ],
    quarterly: [
      f("3Q25", 24.4, 11.4, 9.0, null, 12380, 33.8, 12.6, 5.6),
      f("4Q25", 26.1, 12.7, 10.1, null, 13870, 33.2, 13.5, 6.2),
      f("1Q26", 28.3, 13.9, 10.9, null, 14970, 31.4, 14.8, 6.9),
      f("2Q26", 31.0, 15.6, 12.4, null, 17030, 29.9, 16.9, 8.2),
      f("3Q26", 33.9, 17.4, 13.8, null, 18950, 28.5, 18.6, 9.4),
    ],
  },
  "005380": {
    unit: "조원",
    epsUnit: "원",
    annual: [
      f("2022", 142.5, 9.8, 7.4, 9.0, 27412, 182.5, 1.1, -7.5),
      f("2023", 162.7, 15.1, 12.3, 13.7, 46380, 179.6, 6.9, -2.8),
      f("2024", 175.2, 14.2, 13.2, 13.1, 50040, 186.2, 2.4, -6.1),
      f("2025", 183.1, 12.4, 11.6, 10.8, 44820, 184.0, 5.2, -3.4),
      f("2026E", 190.5, 13.1, 12.2, 10.9, 47650, 180.1, 7.3, -1.9),
    ],
    quarterly: [
      f("3Q25", 46.7, 2.5, 2.5, null, 9640, 185.2, 1.6, -0.7),
      f("4Q25", 46.9, 3.0, 2.8, null, 10910, 184.0, 1.9, -0.4),
      f("1Q26", 45.2, 3.3, 3.1, null, 12110, 183.1, 1.4, -0.9),
      f("2Q26", 48.8, 3.4, 3.2, null, 12480, 182.6, 2.0, -0.3),
      f("3Q26", 47.6, 3.0, 2.9, null, 11360, 181.9, 1.7, -0.6),
    ],
  },
  NVDA: {
    unit: "십억달러",
    epsUnit: "달러",
    annual: [
      f("FY23", 27.0, 4.2, 4.4, 17.9, 0.17, 54.5, 5.6, 3.8),
      f("FY24", 60.9, 33.0, 29.8, 91.5, 1.19, 54.3, 28.1, 27.0),
      f("FY25", 130.5, 81.5, 72.9, 119.2, 2.94, 41.6, 64.1, 60.9),
      f("FY26", 205.8, 129.4, 112.6, 104.5, 4.6, 33.8, 98.2, 91.4),
      f("FY27E", 302.1, 193.3, 164.0, 92.0, 6.71, 30.0, 146.5, 136.0),
    ],
    quarterly: [
      f("2Q FY26", 46.7, 28.4, 26.4, null, 1.07, 35.2, 15.4, 13.5),
      f("3Q FY26", 57.0, 36.0, 31.9, null, 1.3, 33.8, 23.8, 22.1),
      f("4Q FY26", 64.4, 40.8, 35.7, null, 1.46, 33.0, 31.2, 29.6),
      f("1Q FY27", 69.2, 44.1, 38.5, null, 1.57, 31.9, 30.9, 28.8),
      f("2Q FY27", 74.8, 47.9, 41.4, null, 1.69, 31.2, 34.6, 32.1),
    ],
  },
  AAPL: {
    unit: "십억달러",
    epsUnit: "달러",
    annual: [
      f("FY22", 394.3, 119.4, 99.8, 197.0, 6.11, 236.0, 122.2, 111.4),
      f("FY23", 383.3, 114.3, 97.0, 156.1, 6.13, 179.3, 110.5, 99.6),
      f("FY24", 391.0, 123.2, 93.7, 164.6, 6.08, 209.1, 118.3, 108.8),
      f("FY25", 416.2, 133.1, 112.0, 151.9, 7.46, 187.4, 111.5, 98.8),
      f("FY26E", 445.8, 145.6, 122.4, 148.0, 8.34, 180.0, 127.0, 116.0),
    ],
    quarterly: [
      f("4Q FY25", 102.5, 32.4, 27.5, null, 1.85, 187.4, 29.7, 26.5),
      f("1Q FY26", 138.4, 50.8, 42.1, null, 2.84, 182.6, 39.9, 37.1),
      f("2Q FY26", 98.6, 31.0, 25.9, null, 1.76, 181.9, 26.1, 23.4),
      f("3Q FY26", 97.1, 30.2, 25.1, null, 1.71, 181.0, 28.6, 25.8),
      f("4Q FY26", 109.7, 35.3, 29.8, null, 2.03, 180.4, 31.2, 28.0),
    ],
  },
  MSFT: {
    unit: "십억달러",
    epsUnit: "달러",
    annual: [
      f("FY22", 198.3, 83.4, 72.7, 47.2, 9.65, 64.5, 89.0, 65.1),
      f("FY23", 211.9, 88.5, 72.4, 38.8, 9.68, 51.8, 87.6, 59.5),
      f("FY24", 245.1, 109.4, 88.1, 37.1, 11.8, 47.4, 118.5, 74.1),
      f("FY25", 281.7, 128.5, 101.8, 33.3, 13.64, 41.9, 136.2, 71.6),
      f("FY26E", 324.0, 149.4, 118.6, 31.5, 15.95, 38.0, 158.0, 74.0),
    ],
    quarterly: [
      f("1Q FY26", 77.7, 38.0, 27.7, null, 3.72, 41.0, 45.1, 25.7),
      f("2Q FY26", 80.4, 37.5, 30.1, null, 4.03, 40.3, 31.9, 17.4),
      f("3Q FY26", 81.8, 37.9, 30.5, null, 4.1, 39.4, 40.2, 20.1),
      f("4Q FY26", 84.1, 39.4, 31.2, null, 4.2, 38.4, 43.5, 19.6),
      f("1Q FY27", 88.6, 42.3, 33.6, null, 4.52, 37.6, 47.8, 21.4),
    ],
  },
  TSLA: {
    unit: "십억달러",
    epsUnit: "달러",
    annual: [
      f("2022", 81.5, 13.7, 12.6, 33.6, 3.62, 69.0, 14.7, 7.6),
      f("2023", 96.8, 8.9, 15.0, 27.9, 4.3, 67.1, 13.3, 4.4),
      f("2024", 97.7, 7.1, 7.1, 10.4, 2.04, 67.6, 14.9, 3.6),
      f("2025", 95.3, 5.8, 5.6, 7.4, 1.6, 64.2, 15.6, 6.2),
      f("2026E", 104.8, 6.9, 6.4, 7.8, 1.82, 62.0, 16.8, 5.4),
    ],
    quarterly: [
      f("3Q25", 28.1, 1.6, 1.4, null, 0.39, 64.8, 6.2, 4.0),
      f("4Q25", 25.6, 1.4, 1.2, null, 0.35, 64.2, 3.8, 1.4),
      f("1Q26", 22.4, 1.0, 1.0, null, 0.28, 63.5, 2.9, 0.6),
      f("2Q26", 25.9, 1.7, 1.5, null, 0.43, 62.9, 4.1, 1.2),
      f("3Q26", 27.8, 1.9, 1.7, null, 0.48, 62.1, 4.9, 1.9),
    ],
  },
};

/* ───────── 밸류에이션 ───────── */

const VALUATIONS: Record<string, Valuation> = {
  "005930": {
    per: 11.5, pbr: 1.62, psr: 1.58, evEbitda: 5.4, dividendYield: 1.43,
    history: [
      { period: "2022", per: 7.2, pbr: 1.06 }, { period: "2023", per: 33.8, pbr: 1.38 },
      { period: "2024", per: 10.8, pbr: 0.92 }, { period: "2025", per: 14.6, pbr: 1.31 }, { period: "현재(12M Fwd)", per: 11.5, pbr: 1.62 },
    ],
    peers: [
      { ticker: "000660", name: "SK하이닉스", per: 8.7, pbr: 2.95, evEbitda: 4.8 },
      { ticker: "MU", name: "마이크론", per: 10.2, pbr: 2.41, evEbitda: 6.1 },
      { ticker: "TSM", name: "TSMC", per: 22.4, pbr: 6.8, evEbitda: 12.9 },
    ],
  },
  "000660": {
    per: 8.7, pbr: 2.95, psr: 3.46, evEbitda: 4.8, dividendYield: 0.36,
    history: [
      { period: "2022", per: 27.1, pbr: 0.98 }, { period: "2023", per: null, pbr: 1.82 },
      { period: "2024", per: 6.4, pbr: 1.73 }, { period: "2025", per: 10.6, pbr: 3.21 }, { period: "현재(12M Fwd)", per: 8.7, pbr: 2.95 },
    ],
    peers: [
      { ticker: "005930", name: "삼성전자", per: 11.5, pbr: 1.62, evEbitda: 5.4 },
      { ticker: "MU", name: "마이크론", per: 10.2, pbr: 2.41, evEbitda: 6.1 },
      { ticker: "NVDA", name: "엔비디아", per: 27.8, pbr: 31.4, evEbitda: 23.6 },
    ],
  },
  "005380": {
    per: 5.6, pbr: 0.58, psr: 0.29, evEbitda: 7.9, dividendYield: 4.66,
    history: [
      { period: "2022", per: 4.9, pbr: 0.45 }, { period: "2023", per: 3.9, pbr: 0.53 },
      { period: "2024", per: 4.2, pbr: 0.55 }, { period: "2025", per: 5.8, pbr: 0.6 }, { period: "현재(12M Fwd)", per: 5.6, pbr: 0.58 },
    ],
    peers: [
      { ticker: "000270", name: "기아", per: 4.8, pbr: 0.71, evEbitda: 2.9 },
      { ticker: "TM", name: "도요타", per: 9.6, pbr: 1.05, evEbitda: 10.2 },
      { ticker: "GM", name: "GM", per: 6.1, pbr: 0.82, evEbitda: 8.4 },
    ],
  },
  NVDA: {
    per: 27.8, pbr: 31.4, psr: 15.0, evEbitda: 23.6, dividendYield: 0.02,
    history: [
      { period: "FY23", per: 63.5, pbr: 20.9 }, { period: "FY24", per: 52.8, pbr: 35.6 },
      { period: "FY25", per: 41.2, pbr: 42.3 }, { period: "FY26", per: 38.6, pbr: 36.1 }, { period: "현재(12M Fwd)", per: 27.8, pbr: 31.4 },
    ],
    peers: [
      { ticker: "AMD", name: "AMD", per: 31.4, pbr: 5.6, evEbitda: 27.2 },
      { ticker: "AVGO", name: "브로드컴", per: 33.1, pbr: 24.1, evEbitda: 28.9 },
      { ticker: "TSM", name: "TSMC", per: 22.4, pbr: 6.8, evEbitda: 12.9 },
    ],
  },
  AAPL: {
    per: 33.4, pbr: 54.8, psr: 9.2, evEbitda: 26.1, dividendYield: 0.38,
    history: [
      { period: "FY22", per: 22.6, pbr: 44.1 }, { period: "FY23", per: 27.9, pbr: 43.0 },
      { period: "FY24", per: 37.4, pbr: 60.1 }, { period: "FY25", per: 34.2, pbr: 55.6 }, { period: "현재(12M Fwd)", per: 33.4, pbr: 54.8 },
    ],
    peers: [
      { ticker: "MSFT", name: "마이크로소프트", per: 30.5, pbr: 9.6, evEbitda: 21.4 },
      { ticker: "GOOGL", name: "알파벳", per: 26.3, pbr: 8.4, evEbitda: 18.2 },
      { ticker: "005930", name: "삼성전자", per: 11.5, pbr: 1.62, evEbitda: 5.4 },
    ],
  },
  MSFT: {
    per: 30.5, pbr: 9.6, psr: 11.2, evEbitda: 21.4, dividendYield: 0.7,
    history: [
      { period: "FY22", per: 26.6, pbr: 11.6 }, { period: "FY23", per: 35.2, pbr: 12.4 },
      { period: "FY24", per: 37.8, pbr: 12.2 }, { period: "FY25", per: 36.1, pbr: 11.1 }, { period: "현재(12M Fwd)", per: 30.5, pbr: 9.6 },
    ],
    peers: [
      { ticker: "GOOGL", name: "알파벳", per: 26.3, pbr: 8.4, evEbitda: 18.2 },
      { ticker: "AMZN", name: "아마존", per: 31.9, pbr: 6.7, evEbitda: 15.3 },
      { ticker: "ORCL", name: "오라클", per: 29.4, pbr: 22.8, evEbitda: 22.1 },
    ],
  },
  TSLA: {
    per: 226.8, pbr: 16.4, psr: 13.1, evEbitda: 104.2, dividendYield: null,
    history: [
      { period: "2022", per: 34.0, pbr: 8.6 }, { period: "2023", per: 57.8, pbr: 12.6 },
      { period: "2024", per: 198.0, pbr: 18.4 }, { period: "2025", per: 245.0, pbr: 17.1 }, { period: "현재(12M Fwd)", per: 226.8, pbr: 16.4 },
    ],
    peers: [
      { ticker: "BYD", name: "BYD", per: 19.8, pbr: 4.2, evEbitda: 8.6 },
      { ticker: "005380", name: "현대차", per: 5.6, pbr: 0.58, evEbitda: 7.9 },
      { ticker: "GM", name: "GM", per: 6.1, pbr: 0.82, evEbitda: 8.4 },
    ],
  },
};

/* ───────── 컨센서스 (예시 증권사명 사용, 실제 리포트 아님) ───────── */

const CONSENSUS: Record<string, AnalystConsensus | null> = {
  "005930": {
    distribution: dist(6, 22, 3, 0), avgTarget: 124500, highTarget: 145000, lowTarget: 98000, coverage: 31,
    changes: [
      { date: "2026-11-24", broker: "예시증권 A", rating: "buy", prevTarget: 115000, newTarget: 130000 },
      { date: "2026-11-20", broker: "예시증권 C", rating: "buy", prevTarget: 110000, newTarget: 125000 },
      { date: "2026-11-14", broker: "예시증권 F", rating: "hold", prevTarget: 98000, newTarget: 98000 },
      { date: "2026-11-05", broker: "예시증권 B", rating: "strong_buy", prevTarget: 128000, newTarget: 145000 },
    ],
    reports: [
      { id: "r-ssec-1", date: "2026-11-24", broker: "예시증권 A", title: "HBM4 공급 확대가 확인시켜 줄 이익 레벨업", rating: "buy", target: 130000 },
      { id: "r-ssec-2", date: "2026-11-20", broker: "예시증권 C", title: "범용 DRAM 가격 상승이 실적 상단을 연다", rating: "buy", target: 125000 },
    ],
  },
  "000660": {
    distribution: dist(9, 21, 2, 0), avgTarget: 742000, highTarget: 850000, lowTarget: 580000, coverage: 32,
    changes: [
      { date: "2026-11-25", broker: "예시증권 D", rating: "buy", prevTarget: 680000, newTarget: 780000 },
      { date: "2026-11-18", broker: "예시증권 A", rating: "strong_buy", prevTarget: 750000, newTarget: 850000 },
      { date: "2026-11-10", broker: "예시증권 E", rating: "hold", prevTarget: 600000, newTarget: 580000 },
    ],
    reports: [
      { id: "r-hynix-1", date: "2026-11-25", broker: "예시증권 D", title: "2027년에도 HBM 리더십은 유효하다", rating: "buy", target: 780000 },
      { id: "r-hynix-2", date: "2026-11-18", broker: "예시증권 A", title: "메모리 사이클의 정점 논쟁, 이익이 답한다", rating: "strong_buy", target: 850000 },
    ],
  },
  "005380": {
    distribution: dist(2, 19, 6, 1), avgTarget: 312000, highTarget: 360000, lowTarget: 250000, coverage: 28,
    changes: [
      { date: "2026-11-21", broker: "예시증권 B", rating: "buy", prevTarget: 330000, newTarget: 310000 },
      { date: "2026-11-12", broker: "예시증권 G", rating: "hold", prevTarget: 290000, newTarget: 270000 },
    ],
    reports: [{ id: "r-hmc-1", date: "2026-11-21", broker: "예시증권 B", title: "관세 비용은 반영 완료, 이제는 환원 정책", rating: "buy", target: 310000 }],
  },
  NVDA: {
    distribution: dist(18, 36, 6, 1), avgTarget: 228.5, highTarget: 275, lowTarget: 150, coverage: 61,
    changes: [
      { date: "2026-11-20", broker: "Demo Securities US-1", rating: "buy", prevTarget: 215, newTarget: 240 },
      { date: "2026-11-20", broker: "Demo Securities US-3", rating: "strong_buy", prevTarget: 250, newTarget: 275 },
      { date: "2026-11-21", broker: "Demo Securities US-5", rating: "hold", prevTarget: 170, newTarget: 175 },
    ],
    reports: [{ id: "r-nvda-1", date: "2026-11-20", broker: "Demo Securities US-1", title: "차세대 플랫폼 램프업, 공급이 수요를 따라가는 중", rating: "buy", target: 240 }],
  },
  AAPL: {
    distribution: dist(8, 20, 14, 3), avgTarget: 292.0, highTarget: 340, lowTarget: 215, coverage: 45,
    changes: [
      { date: "2026-11-03", broker: "Demo Securities US-2", rating: "buy", prevTarget: 280, newTarget: 300 },
      { date: "2026-10-31", broker: "Demo Securities US-4", rating: "hold", prevTarget: 245, newTarget: 255 },
    ],
    reports: [],
  },
  MSFT: {
    distribution: dist(16, 38, 4, 0), avgTarget: 585.0, highTarget: 650, lowTarget: 480, coverage: 58,
    changes: [{ date: "2026-10-30", broker: "Demo Securities US-1", rating: "buy", prevTarget: 600, newTarget: 590 }],
    reports: [],
  },
  // 테슬라: 컨센서스 데이터 미연동 → "데이터 없음" 상태 시연
  TSLA: null,
};

/* ───────── AI 분석 ───────── */

const AI_VIEWS: Record<string, AIStockView> = {
  "005930": {
    stance: "positive",
    summary: "범용 메모리 가격 상승이 이익을 먼저 끌어올리고 있고, HBM 공급 확대는 '추가 상승 여력'으로 작용하는 구간입니다.",
    rationale: [
      "DRAM 고정거래가격 상승이 2분기 연속 이어지며 DS 부문 이익 추정치가 빠르게 상향",
      "HBM 주요 고객사 공급 물량 확대 기대 — 확정 시 경쟁사 대비 할인 축소 요인",
      "12개월 선행 PER 11배대로 과거 업황 회복기 평균(13~14배) 대비 부담이 크지 않음",
    ],
    recentMoveCause: "11월 중순 엔비디아 CEO 사퇴 충격 이후 1주간 급반등했지만, 오늘은 미국의 반도체 수출 규제 강화 우려와 필라델피아 반도체 지수 -2.6%의 영향으로 약세입니다. 메모리 가격 상승이라는 실적 재료와 규제라는 외부 변수가 맞서는 구간입니다.",
    fundamental: "3분기 영업이익은 전년 대비 약 60% 증가했습니다. 메모리가 실적을 견인했고, 파운드리 적자 축소 속도는 아직 더딥니다. 순현금 구조와 연 70조원 이상의 영업현금흐름이 재무 안정성을 뒷받침합니다.",
    valuation: "PBR 1.6배는 지난 10년 밴드의 상단에 근접했습니다. 다만 이익 성장률을 감안한 PER 기준으로는 아직 중간 수준입니다. 이익 추정치가 꺾이지 않는 한 밸류에이션이 직접적인 하락 요인이 되긴 어렵습니다.",
    sentiment: "외국인은 최근 10거래일 중 7일 순매수했고, 개인은 차익실현 매도 우위입니다. 신용잔고는 평균 수준으로 과열 신호는 제한적입니다.",
    shortTerm: "단기적으로는 10만원 안착 여부와 외국인 수급 지속성이 관건입니다. 연말 수급 공백과 차익실현 매물에 따른 등락이 예상됩니다.",
    longTerm: "중장기 관점에서는 HBM 경쟁력 회복과 파운드리 수익성 개선이 함께 확인돼야 '디스카운트 해소' 단계로 넘어갈 수 있습니다. 메모리 단일 사이클에 의존하는 구조라면 이익 변동성은 여전히 큽니다.",
    keyVariables: ["HBM4 고객 인증 및 공급 일정", "DRAM 고정거래가격 추이", "파운드리 2nm 수율·수주", "원·달러 환율", "주주환원(자사주) 정책"],
    cautions: ["업황 회복기에는 주가가 실적보다 먼저 움직이므로, 실적 발표 시점에 '선반영' 하락이 나타날 수 있습니다.", "개별 보도 기반 기대감은 공식 공시로 확인되기 전까지 변동성이 큽니다."],
    finalComment: [
      "삼성전자는 지금 '이익이 주가를 따라잡는' 구간에 있습니다. 범용 메모리 가격이 오르면서 실적 자체가 좋아지고 있고, 그 위에 HBM이라는 선택지가 얹혀 있는 구조입니다.",
      "다만 HBM 공급 확대는 아직 기대의 영역이 큽니다. 기대가 확인되면 추가 상승 여지가 생기지만, 지연될 경우 단기 조정의 빌미가 될 수 있습니다.",
      "보유 중이라면 메모리 가격 추이와 HBM 공급 공식 확인 여부를 체크포인트로 삼고, 새로 관심을 두신다면 한 번에 결정하기보다 실적 발표 전후 변동성을 활용하는 접근이 무리가 적습니다.",
    ],
    confidence: "medium",
    basis: basis("HBM 공급 관련 내용은 공식 공시가 아닌 보도·업계 추정에 기반하며, 메모리 가격 전망은 분기마다 크게 바뀔 수 있습니다."),
  },
  "000660": {
    stance: "positive",
    summary: "HBM 선도 지위가 이익의 '질'을 바꿔 놓았고, 남은 쟁점은 2027년 공급 과잉 가능성뿐입니다.",
    rationale: [
      "HBM 매출 비중 확대로 영업이익률이 50%대에 진입 — 과거 사이클 고점보다 높은 수익성",
      "주요 고객사와의 차세대 HBM 공급 협상이 연내 마무리될 것이라는 기대",
      "선행 PER 8~9배로 이익 성장 대비 저평가 구간이라는 해석이 다수",
    ],
    recentMoveCause: "11/13 엔비디아 CEO 사퇴로 최대 고객사 리스크가 부각됐다가, AMD·브로드컴 등 다른 AI 칩으로 수요가 분산될 뿐 HBM 수요는 유지된다는 해석에 반등했습니다. 오늘은 미국 반도체 수출 규제 우려로 약세입니다.",
    fundamental: "3분기 영업이익률 51%로 사상 최고 수준입니다. 부채비율이 30%대로 낮아졌고, 설비투자를 늘리면서도 잉여현금흐름이 플러스를 유지하고 있습니다.",
    valuation: "PBR 약 3배로 역사적 밴드 상단을 넘어섰습니다. 이는 '메모리=경기민감주'라는 기존 평가 틀에서 'AI 인프라 공급자'로 재평가되는 과정으로 해석됩니다. 다만 이익이 정점을 찍는다는 신호가 나오면 PBR 기준으로 되돌아갈 위험도 큽니다.",
    sentiment: "외국인과 기관이 동시 순매수 중입니다. 다만 레버리지 ETF와 개인 신용잔고가 최근 증가해 단기 과열 지표는 '주의' 수준입니다.",
    shortTerm: "미국 AI 반도체 지수와 동조화가 강해, 단기 방향은 엔비디아 등 해외 AI 관련주 흐름에 크게 좌우될 가능성이 높습니다.",
    longTerm: "AI 서버 투자가 2027년 이후에도 이어진다면 HBM 수요는 구조적으로 성장합니다. 반면 경쟁사의 HBM 진입이 본격화되면 가격 협상력이 약해질 수 있습니다.",
    keyVariables: ["차세대 HBM 공급 가격·물량 확정", "북미 빅테크 AI 설비투자 가이던스", "경쟁사 HBM 고객 인증", "범용 DRAM 재고 수준"],
    cautions: ["사상 최고 이익 구간에서는 '좋은 실적에도 주가 하락'이 나타날 수 있습니다.", "해외 AI 반도체주와의 높은 상관관계로 외부 충격에 취약합니다."],
    finalComment: [
      "SK하이닉스는 이번 사이클에서 '메모리 회사'에서 'AI 인프라 핵심 부품사'로 평가가 바뀌고 있는 대표 종목입니다. 수익성과 재무구조 모두 과거와는 다른 수준이 됐습니다.",
      "투자 판단의 핵심은 '이 높은 이익이 얼마나 오래 유지되는가'입니다. 2027년 HBM 공급이 수요를 넘어서는지, 경쟁사가 따라오는 속도가 어떤지를 분기마다 확인해야 합니다.",
      "주가가 이미 많이 오른 만큼, 변동성이 커질 때 비중이 과도하지 않은지 점검하는 것이 우선입니다.",
    ],
    confidence: "medium",
    basis: basis("HBM 가격 협상 결과는 비공개이며 업계 추정치에 의존합니다. AI 투자 사이클의 지속 기간은 불확실성이 큽니다."),
  },
  "005380": {
    stance: "neutral",
    summary: "실적은 관세 비용을 흡수하며 바닥을 다지고 있지만, 주가를 움직일 새로운 동력은 주주환원 외에 뚜렷하지 않습니다.",
    rationale: [
      "미국 관세 영향으로 영업이익률이 6%대로 하락했으나 추가 악화는 제한적",
      "하이브리드 판매 호조와 제네시스 믹스 개선이 이익률 방어",
      "PBR 0.6배, 배당수익률 4%대로 하방 경직성은 높은 편",
    ],
    recentMoveCause: "달러 강세에 따른 원화 약세가 수출 채산성 기대를 높이며 강세입니다. 다만 미국 금리 5% 환경은 자동차 할부 금리를 높여 현지 수요에는 부담입니다.",
    fundamental: "매출은 견조하게 늘고 있지만 관세·인센티브 비용으로 이익이 정체돼 있습니다. 금융 부문을 제외한 제조 부문의 현금흐름은 안정적입니다.",
    valuation: "PER 5배대, PBR 0.6배로 글로벌 완성차 대비 낮은 수준입니다. 저평가 자체보다는 이를 해소할 계기(환원 확대, 지배구조 개선)가 필요한 상황입니다.",
    sentiment: "외국인 보유 비중은 높은 수준에서 소폭 감소 중이며, 개인 투자자 관심도는 낮아진 상태입니다.",
    shortTerm: "환율 방향과 미국 월간 판매 실적이 단기 주가 변수입니다. 원화 약세는 우호적이지만, 미국 고금리로 인한 할부 수요 둔화가 상쇄 요인입니다.",
    longTerm: "미국 현지 생산 확대가 관세 부담을 낮추는 2027년 이후 이익률 회복과 주주환원 확대가 함께 진행될 경우 재평가가 가능합니다.",
    keyVariables: ["원·달러 환율", "미국 관세 정책 변화", "미국 월간 판매·인센티브", "자사주 매입·소각 규모"],
    cautions: ["배당 기준일 전후로 주가 변동이 커질 수 있습니다.", "전기차 전환 속도 둔화가 중장기 성장 서사에 부담이 될 수 있습니다."],
    finalComment: [
      "현대차는 '싸지만 오를 이유가 아직 부족한' 상태입니다. 관세로 인한 이익 감소는 상당 부분 숫자로 확인됐고, 낮은 밸류에이션과 높은 배당이 주가 하단을 받쳐주고 있습니다.",
      "변화의 신호는 두 가지입니다. 미국 현지 생산 확대로 관세 부담이 실제로 줄어드는지, 그리고 회사가 주주환원을 더 키우는지입니다.",
      "배당 수익과 안정성을 중시한다면 매력적인 선택지일 수 있지만, 짧은 기간의 주가 상승을 기대하기에는 촉매가 부족합니다.",
    ],
    confidence: "medium",
    basis: basis("관세 정책은 정치 일정에 따라 급변할 수 있으며, 환율 전망의 불확실성이 큽니다."),
  },
  NVDA: {
    stance: "neutral",
    summary: "AI 수요는 여전히 강하지만, 리더십 공백과 규제 리스크가 겹치며 '불확실성 할인'이 붙은 구간입니다.",
    rationale: [
      "11/12 젠슨 황 CEO 사퇴 — 33년간 회사를 이끈 창업자의 이탈로 전략·고객 관계의 연속성에 대한 의문",
      "12/2 칩 일부의 중국 우회 반출 인정 보도, 상원 청문회 경계 — 수출 규제 강화로 번질 가능성",
      "반면 데이터센터 수요 자체는 견조하고, 11/17 실적 발표 일정도 예정대로 진행",
    ],
    recentMoveCause: "11/13 사퇴 소식에 프리마켓에서 -14%까지 밀렸다가 -4%대로 마감했고, 12/2에는 우회 반출 인정 보도로 -3% 하락했습니다. 같은 기간 AMD·브로드컴은 반사이익 기대로 강세를 보여, 돈이 AI를 떠나기보다 AI 안에서 옮겨가는 모습입니다.",
    fundamental: "매출총이익률 70%대 중반, 영업이익률 60%대로 수익성은 압도적입니다. 이번 리스크는 숫자가 아니라 지배구조와 규제에서 나왔다는 점이 과거 조정과 다릅니다.",
    valuation: "선행 PER은 지난 3년 평균보다 낮아졌습니다. 다만 리더십·규제 불확실성이 해소되기 전까지는 '싸 보여도 할인이 유지되는' 구간이 이어질 수 있습니다.",
    sentiment: "옵션 시장에서 하방 헤지 수요가 늘었고, 반사이익 기대가 있는 경쟁사로 단기 자금이 이동했습니다.",
    shortTerm: "상원 청문회 일정과 신임 CEO 선임 소식에 따라 변동성이 클 전망입니다. 금리 5% 환경이라 악재에 대한 민감도도 높습니다.",
    longTerm: "AI 인프라 수요가 이어진다는 큰 그림은 유효합니다. 다만 하이퍼스케일러의 자체 칩(ASIC) 전환이 이번 리더십 공백을 계기로 빨라질지가 장기 점유율의 관건입니다.",
    keyVariables: ["신임 CEO 선임", "상원 청문회·수출 규제", "하이퍼스케일러 ASIC 전환 속도", "미 10년물 금리"],
    cautions: ["규제 뉴스는 예측이 어렵고 하루 만에 큰 폭의 갭을 만들 수 있습니다.", "시가총액 비중이 커서 엔비디아의 변동이 지수와 국내 반도체주로 전이됩니다."],
    finalComment: [
      "엔비디아의 문제는 '덜 팔려서'가 아니라 '누가, 어떤 규칙 안에서 파느냐'로 바뀌었습니다. 수요는 강하지만 리더십 공백과 규제 리스크가 겹쳐 불확실성 할인이 붙어 있습니다.",
      "이 할인이 풀리려면 신임 CEO 선임과 청문회 결과라는 두 개의 확인 포인트가 필요합니다. 그 전까지는 경쟁사와 전력 인프라 쪽으로 자금이 옮겨가는 흐름을 함께 보는 것이 좋습니다.",
      "보유 중이라면 국내 반도체주까지 포함한 전체 AI 노출도를 점검해 보시길 권합니다.",
    ],
    confidence: "low",
    basis: basis("리더십 교체와 규제 결과는 예측이 어렵습니다.", DEMO_US_CLOSE),
  },
  AAPL: {
    stance: "neutral",
    summary: "서비스 이익이 실적을 안정적으로 받치고 있지만, 아이폰 교체 수요의 '재가속' 근거는 아직 약합니다.",
    rationale: ["서비스 매출 두 자릿수 성장, 전사 이익의 40% 이상 기여", "신형 아이폰 초기 판매는 양호하나 중국 수요 회복은 제한적", "PER 33배로 성장률 대비 높은 프리미엄"],
    recentMoveCause: "11월 중 주가는 박스권에서 움직였습니다. AI 기능 업데이트 기대와 앱스토어 규제 리스크가 상쇄되는 모습입니다.",
    fundamental: "FY25 매출은 6% 성장, 순이익률 27%입니다. 연간 1,000억 달러 이상 잉여현금흐름으로 자사주 매입을 지속하고 있습니다.",
    valuation: "과거 5년 평균 PER 28배를 웃돕니다. 안정성 프리미엄으로 정당화되지만, 성장률이 낮아지면 할인 요인이 될 수 있습니다.",
    sentiment: "방어적 대형주로서 기관 선호는 유지되나 신규 자금 유입은 둔화됐습니다.",
    shortTerm: "연말 쇼핑 시즌 판매 데이터와 중국 판매 지표가 단기 변수입니다.",
    longTerm: "온디바이스 AI가 교체 주기를 단축할 수 있을지, 서비스 부문 규제가 수익성을 훼손할지가 핵심입니다.",
    keyVariables: ["아이폰 중국 판매", "앱스토어 수수료 규제", "AI 기능 출시 일정", "자사주 매입 규모"],
    cautions: ["규제 소송 결과에 따라 서비스 이익 전망이 바뀔 수 있습니다."],
    finalComment: [
      "애플은 '잘 벌지만 빠르게 크지는 않는' 기업입니다. 서비스 사업 덕분에 이익이 안정적이고, 막대한 현금으로 주주환원을 꾸준히 하고 있습니다.",
      "현재 주가는 이 안정성에 대한 프리미엄을 이미 상당 부분 반영하고 있습니다. 추가 상승을 위해서는 AI 기능이 실제 판매 증가로 이어지는 증거가 필요합니다.",
    ],
    confidence: "medium",
    basis: basis("AI 기능의 수요 효과는 아직 실증 데이터가 부족합니다.", DEMO_US_CLOSE),
  },
  MSFT: {
    stance: "positive",
    summary: "Azure 성장 재가속이 AI 수익화의 가장 명확한 증거이며, 투자 부담은 이익률로 흡수되고 있습니다.",
    rationale: ["Azure 성장률 30%대 후반으로 재가속", "Copilot 유료 좌석 증가로 M365 ARPU 상승", "설비투자 급증에도 영업이익률 47% 유지"],
    recentMoveCause: "최근 약보합은 설비투자 증가에 따른 잉여현금흐름 감소 우려가 반영된 것으로 보입니다.",
    fundamental: "매출 성장 15%, 영업이익 성장 18%로 레버리지가 작동 중입니다. 다만 설비투자 확대로 FCF 증가율은 둔화됐습니다.",
    valuation: "선행 PER 30배로 과거 평균 수준입니다. 클라우드 성장 지속 시 부담스럽지 않은 구간입니다.",
    sentiment: "기관 보유 비중이 높고 변동성이 낮은 대표 우량주로 인식됩니다.",
    shortTerm: "AI 데이터센터 투자 회수 기간에 대한 시장 논쟁이 단기 주가를 좌우할 수 있습니다.",
    longTerm: "기업용 AI 시장에서의 플랫폼 지위가 장기 성장의 근거입니다. OpenAI와의 관계 변화는 지켜볼 변수입니다.",
    keyVariables: ["Azure 성장률", "설비투자 및 FCF", "Copilot 채택률", "OpenAI 파트너십 구조"],
    cautions: ["설비투자 증가 속도가 매출 성장을 넘어서면 밸류에이션 재평가가 나타날 수 있습니다."],
    finalComment: [
      "마이크로소프트는 AI를 '실제 매출로 바꾸고 있다'는 점을 가장 분명하게 보여주는 빅테크입니다.",
      "투자 부담이 커지는 만큼 현금흐름 지표를 함께 보시는 것이 좋습니다. 성장과 수익성의 균형이 유지되는 한 핵심 우량주로서의 지위는 견고합니다.",
    ],
    confidence: "high",
    basis: basis("AI 수익화 속도에 대한 추정은 회사 공개 지표가 제한적입니다.", DEMO_US_CLOSE),
  },
  TSLA: {
    stance: "negative",
    summary: "본업인 자동차 이익은 축소되고 있는데, 주가는 자율주행·로봇이라는 미래 옵션을 크게 선반영하고 있습니다.",
    rationale: ["차량 판매 2년 연속 정체, 가격 인하로 자동차 이익률 하락", "ESS 사업은 고성장 중이나 전사 이익 기여는 제한적", "PER 200배 이상 — 로보택시 상용화 시나리오가 상당 부분 반영"],
    recentMoveCause: "이번 주 하락은 유럽 판매 부진 데이터와 로보택시 확장 일정 지연 보도가 겹친 영향입니다.",
    fundamental: "2025년 영업이익률 6%대로 하락했습니다. 대규모 순현금으로 재무 안정성은 높지만, 수익성 지표는 약화 추세입니다.",
    valuation: "전통적 지표로는 설명이 어려운 수준입니다. 자율주행 소프트웨어 매출이 의미 있게 발생하기 전까지는 기대감에 의존하는 구조입니다.",
    sentiment: "개인 투자자 비중이 높고 옵션 거래가 활발해 뉴스에 따른 변동성이 매우 큽니다.",
    shortTerm: "4분기 인도량과 로보택시 지역 확장 일정이 단기 변수입니다. 기대와 실망에 따라 하루 5% 이상 변동이 빈번할 수 있습니다.",
    longTerm: "FSD 상용화와 휴머노이드 로봇이 실제 매출로 이어진다면 지금의 밸류에이션이 정당화될 수 있습니다. 그렇지 않다면 큰 폭의 재평가 위험이 존재합니다.",
    keyVariables: ["분기 인도량", "로보택시 규제 승인·확장", "FSD 유료 전환율", "중국 EV 가격 경쟁"],
    cautions: ["변동성이 매우 커서 분할 접근과 비중 관리가 특히 중요합니다.", "경영진 발언에 따른 단기 급등락이 잦습니다."],
    finalComment: [
      "테슬라는 '지금의 자동차 회사'와 '미래의 AI·로봇 회사' 사이의 간극이 매우 큰 종목입니다. 현재 실적만 보면 주가를 설명하기 어렵고, 투자자는 사실상 미래 사업의 성공 확률에 투자하고 있습니다.",
      "이 비전을 믿는다면 높은 변동성을 감내할 수 있는 비중 내에서 접근하는 것이 합리적이며, 실적 중심 투자자라면 본업 이익률이 바닥을 확인하는지를 먼저 확인할 필요가 있습니다.",
    ],
    confidence: "low",
    basis: basis("자율주행·로봇 사업은 규제·기술 불확실성이 매우 크며, 시나리오별 가치 편차가 큽니다. 증권사 컨센서스 데이터는 아직 연동되지 않았습니다.", DEMO_US_CLOSE),
  },
};

/* ───────── Bull / Bear ───────── */

const BULL_BEAR: Record<string, BullBearCase> = {
  "005930": {
    bull: {
      growthDrivers: ["범용 DRAM·NAND 가격 상승 사이클", "HBM 주요 고객 공급 확대", "파운드리 2nm 수주 확보 시 적자 축소"],
      catalysts: ["HBM4 공급 계약 공시", "4분기 잠정실적(1월 초)", "자사주 매입·소각 추가 발표"],
      earningsUpside: ["메모리 가격 상승률이 시장 추정치를 웃돌 경우 2026년 영업이익 80조원 이상 가능"],
    },
    bear: {
      risks: ["HBM 인증 지연 시 기대감 소멸", "스마트폰·가전 수요 둔화", "파운드리 적자 장기화"],
      competition: ["HBM에서 SK하이닉스·마이크론 대비 후발", "중국 메모리 업체의 범용 제품 증설"],
      uncertainties: ["미·중 반도체 규제", "AI 투자 사이클 둔화 가능성"],
    },
  },
  "000660": {
    bull: {
      growthDrivers: ["AI 서버용 HBM 수요의 구조적 성장", "eSSD 등 AI 스토리지 수요 증가"],
      catalysts: ["차세대 HBM 가격·물량 확정", "북미 빅테크 설비투자 상향"],
      earningsUpside: ["2027년 HBM 공급 부족이 이어지면 영업이익률 55% 이상 유지 가능"],
    },
    bear: {
      risks: ["메모리 사이클 정점 우려에 따른 밸류에이션 하락", "해외 AI 반도체주 급락에 동조"],
      competition: ["삼성전자·마이크론의 HBM 점유율 확대"],
      uncertainties: ["2027년 HBM 공급 과잉 가능성", "고객사 집중도"],
    },
  },
  "005380": {
    bull: { growthDrivers: ["하이브리드 판매 확대", "미국 현지 생산 확대"], catalysts: ["관세 인하 합의", "주주환원 확대 발표"], earningsUpside: ["관세율 하향 시 연간 수조원 이익 개선 여지"] },
    bear: { risks: ["원화 강세 지속", "미국 인센티브 증가"], competition: ["중국 완성차의 해외 진출 확대"], uncertainties: ["미국 통상 정책", "전기차 수요 회복 시점"] },
  },
  NVDA: {
    bull: { growthDrivers: ["AI 학습·추론 수요", "네트워킹·소프트웨어 매출 확대", "소버린 AI"], catalysts: ["신임 CEO 선임으로 불확실성 해소", "차세대 플랫폼 출하"], earningsUpside: ["수요가 견조해 실적 자체는 컨센서스 상회 가능"] },
    bear: { risks: ["창업자 CEO 사퇴에 따른 리더십 공백", "칩 우회 반출 관련 청문회·수출 규제 강화"], competition: ["빅테크 자체 칩(ASIC)·TPU", "AMD·브로드컴의 반사이익"], uncertainties: ["신임 CEO 전략", "미 10년물 5%대 고금리"] },
  },
  AAPL: {
    bull: { growthDrivers: ["서비스 매출 성장", "온디바이스 AI"], catalysts: ["AI 기능 출시", "연말 판매 호조"], earningsUpside: ["교체 주기 단축 시 아이폰 매출 재가속"] },
    bear: { risks: ["앱스토어 규제", "중국 판매 부진"], competition: ["중국 스마트폰 업체"], uncertainties: ["관세", "AI 경쟁력"] },
  },
  MSFT: {
    bull: { growthDrivers: ["Azure AI 수요", "Copilot 수익화"], catalysts: ["분기 실적에서 Azure 가속 확인"], earningsUpside: ["AI 매출 비중 확대에 따른 ARPU 상승"] },
    bear: { risks: ["설비투자 부담", "FCF 둔화"], competition: ["AWS·Google Cloud"], uncertainties: ["OpenAI 관계 변화", "AI 투자 회수 기간"] },
  },
  TSLA: {
    bull: { growthDrivers: ["로보택시", "ESS", "휴머노이드 로봇"], catalysts: ["로보택시 지역 확장 승인", "FSD 해외 출시"], earningsUpside: ["소프트웨어 매출 발생 시 이익률 급개선"] },
    bear: { risks: ["차량 판매 정체", "가격 인하에 따른 이익률 하락"], competition: ["중국 EV 업체", "자율주행 경쟁사"], uncertainties: ["규제 승인", "경영진 리스크"] },
  },
};

/* ───────── 카탈리스트 ───────── */

const CATALYSTS: Record<string, CatalystEvent[]> = {
  "005930": [
    { id: "c1", date: "2026-12-31", type: "dividend", title: "4분기 배당 기준일", description: "분기 배당 기준일. 결산 배당 규모는 1월 실적 발표와 함께 공개 예정.", importance: "medium", confirmed: true },
    { id: "c2", date: "2027-01-07", type: "earnings", title: "4분기 잠정실적 발표", description: "메모리 가격 상승의 이익 반영 폭을 확인하는 첫 이벤트.", importance: "high", confirmed: false },
    { id: "c3", date: "2027-01-06", type: "industry", title: "CES 2027", description: "가전·모바일 신제품 및 AI 전략 발표.", importance: "low", confirmed: true },
    { id: "c4", date: "2026-12-15", type: "product", title: "HBM4 공급 관련 고객 인증 결과(예상)", description: "업계 예상 시점이며 공식 일정 아님.", importance: "high", confirmed: false },
  ],
  "000660": [
    { id: "c1", date: "2026-12-31", type: "dividend", title: "결산 배당 기준일", description: "", importance: "low", confirmed: true },
    { id: "c2", date: "2027-01-22", type: "earnings", title: "4분기 실적 발표", description: "HBM 가격 협상 결과와 2027년 투자 계획 언급 여부 주목.", importance: "high", confirmed: false },
    { id: "c3", date: "2026-12-03", type: "industry", title: "미 빅테크 연례 개발자 행사", description: "AI 인프라 투자 계획 업데이트.", importance: "medium", confirmed: true },
  ],
  "005380": [
    { id: "c1", date: "2026-12-01", type: "other", title: "11월 판매 실적", description: "국내·미국 판매 및 하이브리드 비중.", importance: "medium", confirmed: true },
    { id: "c2", date: "2026-12-31", type: "dividend", title: "결산 배당 기준일", description: "", importance: "medium", confirmed: true },
    { id: "c3", date: "2027-01-23", type: "earnings", title: "4분기 실적 발표", description: "", importance: "high", confirmed: false },
  ],
  NVDA: [
    { id: "c0", date: "2026-12-10", type: "policy", title: "상원 청문회 (예상)", description: "칩 우회 반출 관련. 일정은 보도 기준이며 공식 확정 전입니다.", importance: "high", confirmed: false },
    { id: "c00", date: "2026-12-31", type: "other", title: "신임 CEO 선임 (시점 미정)", description: "이사회가 내·외부 후보를 검토 중. 임시 CEO 체제.", importance: "high", confirmed: false },
    { id: "c1", date: "2026-12-04", type: "dividend", title: "분기 배당 지급", description: "", importance: "low", confirmed: true },
    { id: "c2", date: "2027-01-06", type: "industry", title: "CES 2027 기조연설", description: "", importance: "medium", confirmed: true },
    { id: "c3", date: "2027-02-25", type: "earnings", title: "4Q FY27 실적 발표", description: "", importance: "high", confirmed: false },
  ],
  AAPL: [{ id: "c1", date: "2027-01-29", type: "earnings", title: "1Q FY26 실적 발표", description: "연말 시즌 판매 결과.", importance: "high", confirmed: false }],
  MSFT: [{ id: "c1", date: "2027-01-27", type: "earnings", title: "2Q FY27 실적 발표", description: "", importance: "high", confirmed: false }],
  TSLA: [
    { id: "c1", date: "2027-01-02", type: "other", title: "4분기 인도량 발표", description: "", importance: "high", confirmed: false },
    { id: "c2", date: "2026-12-10", type: "policy", title: "자율주행 관련 규제 공청회(예상)", description: "공식 일정 미확정.", importance: "medium", confirmed: false },
  ],
};

const RANGE_52W: Record<string, [number, number]> = {
  "005930": [103500, 53200],
  "000660": [628000, 168000],
  "005380": [301500, 187600],
  NVDA: [212.2, 94.3],
  AAPL: [289.9, 172.4],
  MSFT: [555.4, 356.3],
  TSLA: [488.5, 214.3],
};

export function buildStockDetail(ticker: string): StockDetail | null {
  const summary = STOCKS.find((x) => x.ticker === ticker);
  if (!summary) return null;
  const r = RANGE_52W[ticker];
  return {
    summary,
    verdict: VERDICTS[ticker] ?? null,
    profile: PROFILES[ticker] ?? BASIC_PROFILE(summary),
    aiView: AI_VIEWS[ticker] ?? null,
    financials: FINANCIALS[ticker] ?? null,
    valuation: VALUATIONS[ticker] ?? null,
    consensus: CONSENSUS[ticker] ?? null,
    bullBear: BULL_BEAR[ticker] ?? null,
    catalysts: CATALYSTS[ticker] ?? [],
    high52w: r ? r[0] : null,
    low52w: r ? r[1] : null,
  };
}

/** 관심종목 화면 등에서 사용하는 AI 스탠스 요약 */
export function stanceOf(ticker: string) {
  return AI_VIEWS[ticker]?.stance ?? null;
}
