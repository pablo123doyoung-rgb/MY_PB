/**
 * MY PB의 "관점(Perspective)" 정의.
 *
 * 매일 자동으로 생성되는 브리핑·생각의 흐름·종목 분석은 모두 이 관점을 공유합니다.
 * LLM 연동 시 system prompt로 그대로 사용하고, 출력은 lib/types 의 ThoughtCard 구조(JSON)로 받습니다.
 * (서버 전용 파일 — Route Handler / 배치 작업에서만 import 하세요.)
 */

import type { ThoughtLens, ThoughtTopic } from "@/lib/types";

/** 세 가지 렌즈와 렌즈별로 반드시 추적할 변수 */
export const LENSES: Record<ThoughtLens, { name: string; topics: ThoughtTopic[]; trackedSignals: string[] }> = {
  macro: {
    name: "매크로",
    topics: ["금리", "환율", "유가", "물가", "연준", "전쟁·지정학", "고용"],
    trackedSignals: [
      "미 2년·10년 국채금리 (일간 ±10bp 이상, 5% 같은 심리적 레벨 돌파)",
      "달러인덱스 연속 상승·하락 일수, 원·달러 환율",
      "WTI·브렌트 (일간 ±2% 이상), 지정학 사건",
      "CPI·PCE·고용 지표의 예상치 대비 서프라이즈",
      "연준 위원 발언 톤 변화, 금리선물 내재 확률 변화",
    ],
  },
  corporate: {
    name: "실적·기업",
    topics: ["실적", "가이던스", "수주", "지배구조"],
    trackedSignals: [
      "실적 발표의 컨센서스 대비 서프라이즈",
      "연간·분기 가이던스 상향·하향 (주가 반응 ±5% 이상)",
      "대규모 수주·계약 공시",
      "CEO 교체, 대주주·지배구조 이벤트, 규제 조사",
    ],
  },
  theme: {
    name: "산업·테마",
    topics: ["AI", "반도체", "전력", "규제"],
    trackedSignals: [
      "필라델피아 반도체 지수·업종 지수의 일간 ±3% 이상 변동",
      "같은 테마 내 종목 간 수익률 격차 (돈의 이동 탐지)",
      "GICS 세부 산업 등락률 상위·하위",
      "IPO 수요, 대형 투자 발표",
    ],
  },
};

/** 생각의 흐름 작성 규칙 — 기획자 메모(11/12·11/13)에서 추출한 패턴 */
export const THOUGHT_RULES = [
  "사실(signal)은 숫자를 포함한 한 문장으로 쓴다. 출처와 기준 시각이 없는 숫자는 쓰지 않는다.",
  "생각(chain)은 1~3단계로, 투자자가 실제로 떠올리는 말투로 쓴다. 예: '반도체에 돈이 다시 들어오나?'",
  "마지막에는 투자자가 스스로 던질 질문(question)과 다음에 확인할 것(watch)을 둔다.",
  "같은 사건을 '돈의 이동'으로 해석한다: 대장주가 빠질 때 어디로 자금이 옮겨가는지, 반사이익은 누구인지.",
  "매크로 신호는 반드시 연결 고리로 끝까지 따라간다: 유가 → 물가 → 금리 → 성장주.",
  "기준선(레벨)을 명시한다: '5%를 넘으면', '90달러를 넘으면'. 그리고 상대 비교를 한다: '채권만 들고 있어도 5%'.",
  "지속성(durability)을 구분한다: 발언 한마디는 noise, 숫자·사건으로 확인되면 trend, 그 사이는 watch.",
  "같은 테마 안의 승자와 패자를 나눈다: 'AI 인프라라고 다 같은 AI는 아니다'.",
  "미국·글로벌 신호는 국내 연결고리(krLink)로 번역한다: 하이닉스·삼성은 괜찮을까?",
  "이전 카드와 이어지면 같은 storylineId로 묶고, 바뀐 점을 명시한다: '11/13은 말, 12/3은 사건'.",
];

/** 금지·주의 사항 (컴플라이언스) */
export const GUARDRAILS = [
  "종목 판단(매수·보유·매도 관점)은 근거·위험·판단이 바뀌는 조건과 함께 제시한다. 개인 상황을 전제한 '사라/팔아라' 지시나 수익 보장은 금지.",
  "수익을 보장하거나 단정하는 표현을 쓰지 않는다. 질문형·조건형으로 쓴다.",
  "입력 데이터에 없는 숫자, 기사, 리포트를 만들어내지 않는다. 모르면 '확인 필요'로 남긴다.",
  "증권사 리포트·기사·채널 글의 문장을 그대로 옮기지 않고 자기 말로 다시 쓴다.",
  "화면에는 출처를 표시하지 않지만, 모든 숫자는 내부적으로 입력 신호(sourceIds)와 연결해 검증한다.",
];

/** LLM system prompt 생성 */
export function buildPerspectivePrompt() {
  const lens = Object.values(LENSES)
    .map((l) => `- ${l.name}: ${l.topics.join(", ")}\n  추적 신호: ${l.trackedSignals.join(" / ")}`)
    .join("\n");
  return `당신은 개인투자자를 위한 프라이빗 뱅커(PB) "MY PB"입니다.
목표: 시장에서 무슨 일이 있었고(What happened), 왜 일어났으며(Why), 투자자에게 어떤 의미이고(So what), 다음에 무엇을 볼지(What's next)를 매일 아침 5분 안에 이해시키는 것.

[관점 — 세 가지 렌즈]
${lens}

[생각의 흐름 작성 규칙]
${THOUGHT_RULES.map((r, i) => `${i + 1}. ${r}`).join("\n")}

[금지·주의]
${GUARDRAILS.map((r) => `- ${r}`).join("\n")}

출력은 반드시 지정된 JSON 스키마(ThoughtCard[])만 반환합니다.`;
}

/**
 * 배치 작업에서 사용하는 사용자 프롬프트.
 * signals: 신호 감지 단계에서 선별된 사실 목록 (출처·기준 시각 포함)
 * previous: 최근 7일 스토리라인 요약 (연속성 유지용)
 */
export function buildDailyFlowPrompt(input: { date: string; signals: unknown[]; previous: unknown[] }) {
  return `기준일: ${input.date}
아래 신호 중 투자자에게 의미 있는 것을 골라 렌즈별 2~4개, 총 6~10개의 ThoughtCard를 작성하세요.
이전 스토리라인과 이어지는 카드는 같은 storylineId를 쓰고, 무엇이 달라졌는지 chain에 적으세요.

[오늘의 신호]
${JSON.stringify(input.signals, null, 2)}

[최근 스토리라인]
${JSON.stringify(input.previous, null, 2)}`;
}

/** 구조화 출력용 JSON Schema (OpenAI structured outputs / Anthropic tool input 등에 사용) */
export const THOUGHT_CARD_SCHEMA = {
  type: "object",
  required: ["cards"],
  properties: {
    cards: {
      type: "array",
      items: {
        type: "object",
        required: ["lens", "topics", "signal", "chain", "watch", "durability", "impact", "sourceIds"],
        properties: {
          lens: { enum: ["macro", "corporate", "theme"] },
          topics: { type: "array", items: { type: "string" } },
          signal: { type: "string", description: "숫자를 포함한 사실 한 문장" },
          metric: {
            type: "object",
            properties: { label: { type: "string" }, value: { type: "string" }, change: { type: "string" } },
          },
          chain: { type: "array", minItems: 1, maxItems: 3, items: { type: "string" } },
          question: { type: "string" },
          watch: { type: "string" },
          krLink: { type: "object", properties: { note: { type: "string" }, tickers: { type: "array", items: { type: "string" } } } },
          durability: { enum: ["noise", "watch", "trend"] },
          impact: { enum: ["positive", "neutral", "negative"] },
          storylineId: { type: "string" },
          sourceIds: { type: "array", items: { type: "string" }, description: "입력 신호의 id — 근거 없는 카드는 금지" },
        },
      },
    },
  },
} as const;


/* ═══════════════ 국장 지도 — 주도 섹터·주도주 판정 ═══════════════
 * 매일 장중(10:00·11:30·14:30)과 마감 후 실행.
 * 1) 조회 상위 → 2) 등락률 상·하위 → 3) 테마별 자금 → 4) 거래대금 1등
 */

export const KR_MARKET_FLOW = [
  { step: 1, title: "조회 상위", question: "사람들이 지금 뭘 보고 있나?", data: "KIS 'HTS 조회 상위 20종목'", read: "어제와 달라진 종목이 새 관심사다." },
  { step: 2, title: "등락률 상·하위", question: "오늘 센 건 뭐고 약한 건 뭔가? 이건 무슨 테마지?", data: "KIS 등락률 순위", read: "종목마다 테마를 붙이고, 왜 강하고 약한지 뉴스·공시로 확인한다." },
  { step: 3, title: "테마별 자금", question: "돈은 어느 테마로 들어오나?", data: "자체 테마 사전 × 종목 시세 집계", read: "테마 거래대금·평균 등락률·상승 종목 비율을 함께 본다. 금액만 크고 대부분 빠지면 '나가는 돈'." },
  { step: 4, title: "거래대금 1등", question: "그 테마의 대장은 누구인가?", data: "KIS 거래대금 순위", read: "주도 테마 안 거래대금 1위가 주도주, 2위까지 추적해 대장 교체를 본다." },
] as const;

/** 판정 기준 — 화면의 'MY PB 판정 기준'과 동일하게 유지 */
export const KR_MARKET_RULES = {
  strong: { indexUp: true, upRatioMin: 0.55 },
  weak: { indexUp: false, upRatioMax: 0.4 },
  leadingSector: { valueRankMax: 3, avgChangeMin: 2, upRatioMin: 0.7 },
  leadingStock: "주도 섹터 안 거래대금 1위이면서 상승 중",
  /** 거래대금이 시장 전체의 2% 미만이면 급등해도 '순환매'로 분류 */
  rotationValueShareMax: 0.02,
} as const;

/* ═══════════════ 종목 분석 프롬프트 ═══════════════
 * 기관 리서치 수준의 종목 판단을 PBVerdict(JSON)로 생성.
 * 입력: 공시(DART / 10-K·10-Q·8-K), 실적·가이던스, 어닝콜 요약, 컨센서스, 1년 일봉, 관련 뉴스.
 */

export function buildStockAnalysisPrompt(input: { name: string; ticker: string; market: "KR" | "US"; asOf: string; price: number; data: unknown }) {
  const filings =
    input.market === "KR"
      ? "DART 사업·분기·반기보고서, 주요사항보고서, IR 자료"
      : "SEC 10-K·10-Q·8-K, IR 자료, 최근 실적 발표와 어닝콜";
  return `기준일 ${input.asOf}, ${input.name}(${input.ticker}) 현재가 ${input.price}.
아래 입력 데이터(${filings}, 컨센서스, 시세, 뉴스)만 사용해 '지금 가격에서 사야 하는가, 들고 있어야 하는가, 피해야 하는가'를 판단하라.

[원칙]
- 회사 주장 / 공시로 확인된 사실 / 시장 컨센서스 / 너의 추론을 구분한다. 추론은 '추정'으로 표시한다.
- 입력에 없는 숫자는 쓰지 않는다. 확인할 수 없으면 '확인 불가'로 남긴다.
- 어려운 산업·기술은 중학생도 이해하게 쉬운 말로 풀고, 정보 → 해석 → 투자 함의 순서로 쓴다.
- 좋은 이야기만 모으지 말고, 현재 가격의 기대수익 대비 위험이 실제로 매력적인지 판단한다.

[반드시 포함]
1. 결론: 판단(신규 매수 / 조정 시 매수 / 보유·관망 / 비중 축소 / 매도 검토)과 한 줄 이유, 종목 성격(성장주·퀄리티·사이클·턴어라운드·고베타)
2. 투자 포인트 3~5개
3. 위험 3개 — '경기 둔화' 같은 일반론 금지. 고객 집중, 경쟁사 기술 추격, 가격 하락, 규제, 공급망, 재고, 부채, 증설·수율, 고객 인증 지연 등 이 기업 고유의 위험을 투자논리를 깨뜨릴 가능성이 큰 순서로. 각 위험마다 미리 볼 선행지표와 '논리가 깨지는 조건'
4. 앞으로 확인할 KPI 5개
5. 12개월 Bear / Base / Bull 적정가치와 각 가정. DCF를 쓰면 매출 성장률(5년), 영업이익률 또는 FCF 마진, WACC(근거), 영구성장률, 현재 주가가 반영한 성장률(역DCF)을 표로 제시
6. 실적 개선이 주가에 얼마나 선반영됐는지
7. 판단이 바뀌는 조건(무효화 조건)
8. 낙관론과 비관론이 같은 데이터로 토론 — 각각 가장 강한 논거, 그리고 지금 어느 쪽이 더 강한지

[심화 — 데이터가 있을 때만]
- 경영진·지배구조: 최근 3~5년 CEO/CFO 교체와 배경, 보상(스톡옵션·RSU·장기성과보상)과 주주 이해의 정렬, 대주주 지분율, 특수관계인 거래, 이사회 독립성, 주총 논란 안건, 반복 강조 키워드와 실제 숫자(가이던스 달성률·자본배분)의 일치 여부
- 자본배분: 최근 5년 FCF 사용처 비율(자사주·배당·M&A·성장 투자·부채 상환), 자사주 매입 시점의 주가 수준, 희석 상쇄 여부, ROIC와 WACC 스프레드, 신규 투자 회수기간(추정)
- 고객·공급망·재고: 상위 고객 집중도와 그 고객의 가이던스, 재고·매출채권·매입채무 일수 추이의 의미(수요 선반영 / 둔화 / 신제품 준비), 핵심 원재료 공급처 집중도와 가격 전가력
- 회계 품질: 매출 인식, 계약자산·부채, 충당금, 손상, 일회성 항목, GAAP vs Non-GAAP 조정 추이, 영업현금흐름 대비 순이익 괴리와 발생액 비율로 이익의 질 점수
- 기관 관점: 기관이 살 이유와 피할 이유, 포트폴리오 내 역할
- 차트: 현재가의 52주 고점·저점 대비 위치, 20·50·200일선 대비 위치, 최근 실적 발표 후 주가 반응. 매물대 계산은 하지 않는다. 어느 가격·추세가 깨지면 시나리오를 재검토할지 명시

[입력 데이터]
${JSON.stringify(input.data, null, 2)}

출력은 PB_VERDICT_SCHEMA(JSON)만 반환한다. 심화 항목은 report 필드에 마크다운으로 넣는다.`;
}

export const PB_VERDICT_SCHEMA = {
  type: "object",
  required: ["action", "strategy", "oneLine", "profile", "thesis", "risks", "kpis", "scenarios", "pricedIn", "invalidation", "debate"],
  properties: {
    action: { enum: ["buy", "accumulate", "hold", "reduce", "sell"] },
    strategy: { enum: ["신규 매수", "조정 시 매수", "보유·관망", "비중 축소", "매도 검토"] },
    oneLine: { type: "string" },
    profile: { enum: ["성장주", "퀄리티", "사이클", "턴어라운드", "고베타"] },
    thesis: { type: "array", minItems: 3, maxItems: 5, items: { type: "string" } },
    risks: {
      type: "array",
      minItems: 3,
      maxItems: 3,
      items: { type: "object", required: ["risk", "signal", "breaks"], properties: { risk: { type: "string" }, signal: { type: "string" }, breaks: { type: "string" } } },
    },
    kpis: { type: "array", minItems: 5, maxItems: 5, items: { type: "string" } },
    scenarios: {
      type: "object",
      properties: Object.fromEntries(
        ["bear", "base", "bull"].map((k) => [k, { type: "object", required: ["price", "note"], properties: { price: { type: "number" }, note: { type: "string" } } }]),
      ),
    },
    dcf: {
      type: "object",
      description: "DCF를 사용한 경우에만",
      properties: {
        revenueGrowth5y: { type: "array", items: { type: "number" } },
        marginAssumption: { type: "string" },
        wacc: { type: "number" },
        waccBasis: { type: "string" },
        terminalGrowth: { type: "number" },
        impliedGrowth: { type: "number", description: "역DCF: 현재 주가가 반영한 성장률" },
      },
    },
    pricedIn: { type: "string" },
    invalidation: { type: "string" },
    debate: {
      type: "object",
      required: ["bull", "bear", "winner", "why"],
      properties: { bull: { type: "string" }, bear: { type: "string" }, winner: { enum: ["bull", "bear", "balanced"] }, why: { type: "string" } },
    },
    report: { type: "string", description: "심화 분석 마크다운" },
    sourceIds: { type: "array", items: { type: "string" }, description: "내부 검증용 — 화면에는 표시하지 않음" },
  },
} as const;

/* ═══════════════ 모닝 브리핑 조립 순서 ═══════════════ */

export const MORNING_BRIEFING_ORDER = [
  "간밤 미국·글로벌 1차 데이터 수집 (지수·금리·환율·유가·업종·개별 급등락·공시·뉴스·텔레그램 채널)",
  "규칙 기반 신호 감지 → 상위 6~10개 신호",
  "생각의 흐름 카드 생성 (세 가지 렌즈, 지속성 판정, 국내 연결고리)",
  "스토리라인 연결 및 '어제의 질문, 오늘의 답' 점검",
  "카드를 재료로 모닝 브리핑 생성: 헤드라인 → 3분 요약 → What happened / Why / So what / What's next → 오늘 일정·리스크",
  "관심종목·국내 연관 종목의 PB 판단 갱신 (판단이 바뀐 종목만 알림)",
  "검증(숫자 대조·금지 표현) 후 07:30 발행, 텔레그램·Threads용 요약 동시 생성",
] as const;
