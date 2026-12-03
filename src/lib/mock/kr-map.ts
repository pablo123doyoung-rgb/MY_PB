import type { KrMarketMap, KrRankItem } from "@/lib/types";
import { DEMO_NOW, DEMO_TODAY } from "./clock";

/**
 * 국장 지도 예시 (12/3 장중). 순위·등락률·거래대금은 시연용 예시입니다.
 * 실서비스: KIS 순위 API(HTS 조회 상위, 등락률 순위, 거래대금 순위) + 자체 테마 사전으로 매일 자동 생성.
 */
const r = (ticker: string, name: string, market: "KOSPI" | "KOSDAQ", changePct: number, tradingValue: number, themes: string[]): KrRankItem => ({
  ticker,
  name,
  market,
  changePct,
  tradingValue,
  themes,
});

export const KR_MARKET_MAP: KrMarketMap = {
  date: DEMO_TODAY,
  asOf: DEMO_NOW,
  index: { kospi: { value: 5381.6, changePct: 0.61 }, kosdaq: { value: 735.8, changePct: 0.49 } },
  breadth: {
    kospi: { up: 412, down: 448, flat: 74 },
    kosdaq: { up: 701, down: 893, flat: 102 },
    limitUp: 3,
    limitDown: 0,
  },
  totalValue: 21.4,
  mostViewed: [
    r("005930", "삼성전자", "KOSPI", -1.08, 20940, ["반도체"]),
    r("000660", "SK하이닉스", "KOSPI", -1.72, 17260, ["반도체"]),
    r("267260", "HD현대일렉트릭", "KOSPI", 4.92, 8420, ["전력기기"]),
    r("005380", "현대차", "KOSPI", 1.42, 3410, ["자동차"]),
    r("277810", "레인보우로보틱스", "KOSDAQ", 5.31, 2380, ["로봇"]),
    r("012450", "한화에어로스페이스", "KOSPI", 3.21, 6120, ["방산"]),
  ],
  gainers: [
    r("001440", "대한전선", "KOSPI", 9.84, 6180, ["전력기기", "전선"]),
    r("103590", "일진전기", "KOSPI", 8.61, 2950, ["전력기기", "전선"]),
    r("108490", "로보티즈", "KOSDAQ", 7.42, 1640, ["로봇"]),
    r("277810", "레인보우로보틱스", "KOSDAQ", 5.31, 2380, ["로봇"]),
    r("079550", "LIG넥스원", "KOSPI", 5.18, 1870, ["방산"]),
    r("267260", "HD현대일렉트릭", "KOSPI", 4.92, 8420, ["전력기기"]),
  ],
  losers: [
    r("036930", "주성엔지니어링", "KOSDAQ", -5.84, 1120, ["반도체 장비"]),
    r("240810", "원익IPS", "KOSDAQ", -5.12, 980, ["반도체 장비"]),
    r("042700", "한미반도체", "KOSPI", -4.33, 2210, ["반도체 장비", "HBM"]),
    r("086520", "에코프로", "KOSDAQ", -3.66, 3120, ["2차전지"]),
    r("003670", "포스코퓨처엠", "KOSPI", -3.08, 1290, ["2차전지"]),
    r("000660", "SK하이닉스", "KOSPI", -1.72, 17260, ["반도체"]),
  ],
  topValue: [
    r("005930", "삼성전자", "KOSPI", -1.08, 20940, ["반도체"]),
    r("000660", "SK하이닉스", "KOSPI", -1.72, 17260, ["반도체"]),
    r("267260", "HD현대일렉트릭", "KOSPI", 4.92, 8420, ["전력기기"]),
    r("001440", "대한전선", "KOSPI", 9.84, 6180, ["전력기기", "전선"]),
    r("012450", "한화에어로스페이스", "KOSPI", 3.21, 6120, ["방산"]),
    r("005380", "현대차", "KOSPI", 1.42, 3410, ["자동차"]),
  ],
  themes: [
    {
      id: "power",
      name: "전력기기·전선",
      changePct: 5.62,
      tradingValue: 24100,
      breadth: { up: 9, total: 10 },
      leaders: [
        { ticker: "267260", name: "HD현대일렉트릭", changePct: 4.92, tradingValue: 8420 },
        { ticker: "001440", name: "대한전선", changePct: 9.84, tradingValue: 6180 },
      ],
      why: "간밤 미국 건설·엔지니어링(1주 +13.6%), 독립 전력 생산(+9.2%) 업종 강세. AI 데이터센터 전력 투자 기대가 국내 전력기기로 전이.",
      streak: 3,
    },
    {
      id: "defense",
      name: "방산",
      changePct: 2.84,
      tradingValue: 11200,
      breadth: { up: 7, total: 9 },
      leaders: [
        { ticker: "012450", name: "한화에어로스페이스", changePct: 3.21, tradingValue: 6120 },
        { ticker: "079550", name: "LIG넥스원", changePct: 5.18, tradingValue: 1870 },
      ],
      why: "유럽 증시에서 방산 업종 강세, 호르무즈 유조선 피격 등 지정학 긴장.",
      streak: 2,
    },
    {
      id: "robot",
      name: "로봇",
      changePct: 3.94,
      tradingValue: 5300,
      breadth: { up: 8, total: 12 },
      leaders: [
        { ticker: "277810", name: "레인보우로보틱스", changePct: 5.31, tradingValue: 2380 },
        { ticker: "108490", name: "로보티즈", changePct: 7.42, tradingValue: 1640 },
      ],
      why: "뚜렷한 신규 재료 없이 순환매 유입. 거래대금 규모가 작아 주도 섹터로 보기엔 이르다.",
    },
    {
      id: "auto",
      name: "자동차",
      changePct: 1.58,
      tradingValue: 7900,
      breadth: { up: 6, total: 8 },
      leaders: [
        { ticker: "005380", name: "현대차", changePct: 1.42, tradingValue: 3410 },
        { ticker: "000270", name: "기아", changePct: 1.86, tradingValue: 1950 },
      ],
      why: "달러 5거래일 연속 강세에 따른 원화 약세 — 수출 채산성 기대.",
    },
    {
      id: "semi",
      name: "반도체",
      changePct: -1.42,
      tradingValue: 46200,
      breadth: { up: 3, total: 22 },
      leaders: [
        { ticker: "005930", name: "삼성전자", changePct: -1.08, tradingValue: 20940 },
        { ticker: "000660", name: "SK하이닉스", changePct: -1.72, tradingValue: 17260 },
      ],
      why: "미국 반도체 수출 규제 강화 우려, 필라델피아 반도체 -2.6%. 장비주 낙폭이 더 큼.",
    },
    {
      id: "battery",
      name: "2차전지",
      changePct: -2.61,
      tradingValue: 9100,
      breadth: { up: 2, total: 14 },
      leaders: [
        { ticker: "373220", name: "LG에너지솔루션", changePct: -2.05, tradingValue: 4410 },
        { ticker: "086520", name: "에코프로", changePct: -3.66, tradingValue: 3120 },
      ],
      why: "EV 수요 회복 지연 우려 지속. 반등 재료 부재.",
    },
  ],
  verdict: {
    regime: "rotation",
    label: "쏠림 장세 — 지수는 오르지만 체감은 약하다",
    reason: "코스피 +0.6%에도 하락 종목(1,341개)이 상승 종목(1,113개)보다 많다. 돈이 시장 전체가 아니라 전력기기·방산 일부로만 몰리는 날.",
    leadingSectors: ["전력기기·전선", "방산"],
    leadingStock: { ticker: "267260", name: "HD현대일렉트릭", reason: "주도 섹터 안 거래대금 1위(8,420억), 조회 순위도 반도체 다음 3위." },
    steps: [
      "조회 상위에 삼성전자·SK하이닉스 다음으로 HD현대일렉트릭이 올라왔다 → 관심이 반도체에서 전력기기로 옮겨가는 중이다.",
      "상승률 상위는 대한전선·일진전기·HD현대일렉트릭, 하락률 상위는 반도체 장비주 → 오늘 센 건 전력기기, 약한 건 반도체. 이유는 간밤 미국의 전력 인프라 강세와 반도체 수출 규제 우려.",
      "테마별로 보면 전력기기·전선에 2.4조 원, 10개 중 9개 상승 → 진짜 돈이 들어온 곳. 반도체는 4.6조 원으로 금액은 크지만 22개 중 3개만 올라 '팔고 나가는 돈'이다.",
      "전력기기 안에서 거래대금 1등은 HD현대일렉트릭, 2등은 대한전선 → 오늘의 주도주는 HD현대일렉트릭. 로봇은 많이 올랐지만 거래대금이 작아 주도 섹터로 보기엔 이르다.",
    ],
  },
};
