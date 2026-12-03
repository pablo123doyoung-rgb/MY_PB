import type { Briefing, BriefingIndexItem, BriefingIssue, BriefingType, Stance } from "@/lib/types";
import { addDays, dayOfWeek, hashStr } from "@/lib/utils";
import { AI_SOURCE, DEMO_NOW, DEMO_SOURCE, DEMO_TODAY } from "./clock";

export const BRIEFING_TYPE_LABEL: Record<BriefingType, { ko: string; en: string; time: string; desc: string }> = {
  morning: { ko: "모닝 브리핑", en: "Morning Briefing", time: "07:30", desc: "국내 증시 개장 전" },
  midday: { ko: "미드데이 브리핑", en: "Midday Briefing", time: "11:20", desc: "국내 증시 장중" },
  closing: { ko: "마감 브리핑", en: "Closing Briefing", time: "16:10", desc: "국내 증시 마감 후" },
  us_preview: { ko: "미국장 프리뷰", en: "US Market Preview", time: "22:00", desc: "미국 증시 개장 전" },
};

export const BRIEFING_TYPES: BriefingType[] = ["morning", "midday", "closing", "us_preview"];

interface Scenario {
  sources?: Briefing["sources"];
  stance: Stance;
  title: string;
  oneLiner: string;
  framework: Briefing["framework"];
  exec: string[];
  issues: BriefingIssue[];
  global: string[];
  domestic: string[];
  macro: string[];
  ratesFx: string[];
  flows: string[];
  sectors: string[];
  corporate: string[];
  broker: string[];
  schedule: string[];
  up: string[];
  down: string[];
  watch: Briefing["watchSectors"];
  risks: string[];
  ai: string;
}

/* ───────── 오늘(데모 기준일) 시나리오: 가장 상세 ───────── */

const KB_SRC = (d: string) => ({ label: `시장 데이터 (${d})`, url: null, kind: "research" as const });

const TODAY: Scenario = {
  sources: [KB_SRC("2026.12.3"), { ...AI_SOURCE, label: "MY PB 해석" }, DEMO_SOURCE],
  stance: "neutral",
  title: "규제에 멈춘 반도체, 5%에 멈춘 금리",
  oneLiner: "반도체 수출 규제 우려로 미국 기술주 랠리가 멈췄고, 고용 둔화에도 10년물 금리는 5%대에서 내려오지 않았습니다. 국내 증시는 반도체 약세와 전력·수출주 강세가 엇갈리는 하루가 예상됩니다.",
  framework: {
    whatHappened: "S&P500은 보합, 나스닥은 -0.4%로 랠리가 멈췄고 다우는 7거래일 연속 상승했습니다. 필라델피아 반도체 지수는 -2.6%, 엔비디아는 -3%였습니다. 11월 ADP 민간고용은 7.6만 명으로 예상(8만 명)을 밑돌았습니다.",
    why: "반도체 수출 규제 강화 우려가 다시 불거졌고, 젠슨 황의 칩 우회 반출 인정 보도로 상원 청문회 경계감이 커졌습니다. 동시에 연준의 금리 인상 기대로 달러가 5거래일 연속 강세였고, 호르무즈 유조선 피격으로 유가가 올랐습니다.",
    soWhat: "고용이 약해져도 금리가 내려오지 않는다는 건 시장이 물가를 더 걱정한다는 뜻입니다. 금리 5% 환경에서 규제라는 변수까지 붙은 반도체는 당분간 변동성이 크고, 돈은 전력·인프라처럼 수요가 숫자로 확인되는 곳으로 옮겨가고 있습니다.",
    whatsNext: "내일 밤(12/4) 미국 비농업고용, 다음 주 CPI(12/10)와 FOMC가 금리 5%의 지속 여부를 결정합니다. 엔비디아 관련 청문회 일정과 신임 CEO 선임도 반도체 방향을 좌우합니다.",
  },
  exec: [
    "뉴욕: S&P500 보합(0.0%), 나스닥 -0.4%, 다우 +0.6%(7거래일 연속 상승)",
    "필라델피아 반도체 -2.6% — 수출 규제 강화 우려, 장비주 중심 약세",
    "미 10년물 5.06% 보합, 달러인덱스 104.83(5거래일 연속 강세)",
    "WTI 86.99달러(+0.67%) — 호르무즈 유조선 추가 피격",
    "코스피는 반도체 약세 vs 전력·수출주 강세로 혼조 출발 예상",
  ],
  issues: [
    { title: "반도체 수출 규제 강화 우려 재부각", detail: "수요가 아닌 규제 변수로 반도체·장비주가 약세. 국내 메모리 업체는 중국 공장 장비 반입 규제 범위가 관건.", impact: "negative", tickers: ["005930", "000660"] },
    { title: "엔비디아 -3%, 칩 우회 반출 인정 보도", detail: "11/12 CEO 사퇴에 이어 규제 리스크가 겹치며 불확실성 할인 확대.", impact: "negative", tickers: ["NVDA"] },
    { title: "고용 둔화에도 10년물 5.06%", detail: "ADP 7.6만 명(예상 8만 명). 금리가 내려오지 않는다는 점이 더 중요한 신호.", impact: "negative" },
    { title: "달러 5거래일 연속 강세", detail: "연준 인상 기대 반영. 원화 약세는 수출주엔 우호적, 외국인 수급엔 부담.", impact: "neutral", tickers: ["005380"] },
    { title: "전력·인프라 업종 강세 지속", detail: "건설·엔지니어링 1주 +13.6%, 독립 전력 생산 +9.2%. AI 투자 수혜가 전력망으로 확산.", impact: "positive" },
  ],
  global: [
    "수요일 뉴욕 증시는 반도체 수출 규제 강화 우려에 기술주 랠리가 멈췄습니다. 다우는 헬스케어·필수소비재 강세로 7거래일 연속 올랐지만, 나스닥은 -0.4%였습니다. 업종별로는 건강관리(+1.7%)와 유틸리티(+1.4%)가 강했고 통신서비스(-1.5%)가 약했습니다.",
    "유럽은 위험선호가 회복되며 방산·항공·바이오 중심으로 유로스톡스50이 +1.2% 올랐습니다. 중국은 당국의 증시 지원 기대 속에 반도체주로 매수세가 들어오며 상승했습니다.",
    "워렌 버핏이 별세했지만, 지난 5월 은퇴 발표 후 승계가 끝나 있어 버크셔 해서웨이 주가는 +0.4%로 안정적이었습니다.",
  ],
  domestic: [
    "코스피는 1주간 13% 넘게 반등하며 5,300선을 회복했습니다. 다만 반등을 이끈 반도체가 오늘은 미국 규제 우려로 약세가 예상됩니다.",
    "원화 약세 수혜가 기대되는 자동차와, 전력 인프라 강세를 따라갈 전력기기 업종이 상대적으로 강할 전망입니다. 예상 범위는 5,300~5,420pt입니다.",
  ],
  macro: [
    "11월 ADP 민간고용은 7.6만 명으로 예상치(8만 명)를 밑돌았고, 10월 증가폭도 8.6만 명에서 6.7만 명으로 하향됐습니다.",
    "그럼에도 연준 위원들의 매파적 기조가 이어지며 시장은 추가 긴축 가능성을 가격에 반영하고 있습니다. 12/4 비농업고용이 이번 주 가장 중요한 지표입니다.",
  ],
  ratesFx: [
    "미 10년물은 5.06%로 보합, 2년물은 4.86%입니다. 고용 부진과 견조한 증시가 맞물리며 방향을 정하지 못했습니다.",
    "달러인덱스는 104.83으로 5거래일 연속 올랐습니다. 원·달러 환율도 상승 압력을 받고 있습니다.",
    "WTI는 86.99달러(+0.67%), 브렌트는 95.8달러. 호르무즈 해협 유조선 추가 피격 소식이 영향을 줬습니다. 금은 3,652달러로 +1.4%.",
  ],
  flows: [
    "최근 1주 코스피 반등은 외국인 반도체 매수가 이끌었습니다. 오늘은 미국 반도체 약세와 달러 강세로 외국인 매수 강도가 약해질 가능성이 있습니다.",
  ],
  sectors: [
    "주도: 전력기기·전선(미국 전력 인프라 강세), 자동차(원화 약세), 방산",
    "약세: 반도체·장비(수출 규제 우려), 2차전지",
    "AI 테마 안에서 자금 이동: 엔비디아 → AMD·브로드컴(11/13), 칩 → 전력 인프라(12/3)",
  ],
  corporate: [
    "엔비디아: 칩 우회 반출 인정 보도, 상원 청문회 경계",
    "버크셔 해서웨이: 워렌 버핏 별세, 승계 완료로 주가 영향 제한",
    "콴타 서비시스: 전력망 투자 수요 기대에 +4.2%",
  ],
  broker: ["예시 데이터입니다. 실제 목표주가 변경은 리서치 데이터 연동 후 제공됩니다."],
  schedule: [
    "12/03(목) 미국 11월 S&P 글로벌 서비스 PMI, 세일즈포스 실적",
    "12/04(금) 미국 11월 비농업고용",
    "12/10(목) 미국 11월 CPI",
    "12/11(금) 새벽 FOMC 결과",
  ],
  up: ["AI 수요는 숫자로 확인 중 (가이던스 상향·IPO 수요)", "전력·인프라로의 수혜 확산", "원화 약세에 따른 수출주 채산성"],
  down: ["미 10년물 5%대 고착", "반도체 수출 규제·엔비디아 청문회", "달러 강세와 외국인 수급", "호르무즈 리스크에 따른 유가 상승"],
  watch: [
    { name: "전력기기·전선", reason: "미국 전력 인프라 업종 1주 +9~14%. 국내 업체의 북미 수주로 이어지는지 확인", tickers: [] },
    { name: "자동차", reason: "원화 약세 수혜. 다만 미국 고금리로 할부 수요는 부담", tickers: ["005380"] },
    { name: "메모리 반도체", reason: "규제 범위가 장비인지 칩인지에 따라 영향이 다름", tickers: ["005930", "000660"] },
  ],
  risks: ["반도체 규제 뉴스에 따른 갭 하락", "12/4 고용지표 이후 금리 재상승", "호르무즈 해협 통항 차질 시 유가 급등"],
  ai: "오늘 시장을 한 문장으로 요약하면 '금리 5%를 이길 만큼 확실한 성장만 산다'입니다. 고용이 약해져도 금리가 내려오지 않는 환경에서, 규제라는 변수가 붙은 반도체는 할인을 받고 수요가 숫자로 찍히는 전력 인프라는 프리미엄을 받고 있습니다. 반도체 비중이 높다면 규제 뉴스에 대한 민감도를 점검하고, 유가 상승은 발언이 아닌 실제 사건이라는 점에서 이전보다 무게를 두고 보시길 권합니다.",
};

/** 특정 날짜의 실제 시장 사례 기반 시나리오 (실제 시장 사례 + MY PB 해석) */
const DATED: Record<string, Scenario> = {
  "2026-11-12": {
    sources: [KB_SRC("2026.11.12"), { ...AI_SOURCE, label: "MY PB 해석" }],
    stance: "positive",
    title: "AI가 매출로 찍히자 반도체에 다시 돈이 들어왔다",
    oneLiner: "코어위브의 가이던스 상향과 앤트로픽 IPO 수요가 AI 관련주 전반에 온기를 퍼뜨리며 필라델피아 반도체 지수가 5%대 급등했습니다. 다만 달러 강세와 유가 상승이 금리 부담을 다시 키우고 있습니다.",
    framework: {
      whatHappened: "필라델피아 반도체 지수 +5.7%, 코어위브 +24.7%. 코어위브는 3분기 매출 +168%와 함께 연간 매출 가이던스를 130~133억 달러로 올렸습니다. 앤트로픽 IPO에는 공모 물량의 수 배에 달하는 수요가 몰렸습니다.",
      why: "AI 투자가 실제 매출로 확인됐고, 코어위브가 2028년 상반기 흑자전환 계획을 밝히며 과도한 차입 우려가 줄었습니다.",
      soWhat: "AI 투자 열기는 아직 식지 않았다는 신호입니다. 반면 '빅스텝' 거론에 달러가 강해지고, 미-이란 협상 기대 후퇴로 유가가 오르며 금리 부담은 커지고 있습니다.",
      whatsNext: "반도체 반등이 하루짜리인지 확인해야 합니다. 연준 위원 발언과 유가 흐름이 금리 기대를 바꿀 수 있습니다.",
    },
    exec: ["필라델피아 반도체 +5.7%, S&P500 +1.3%, 나스닥 +1.6%", "코어위브 가이던스 상향·흑자전환 계획에 +24.7%", "앤트로픽 IPO 수요 공모 물량의 수 배", "미 채권시장 휴장, 달러인덱스 102.90(+0.65%) — 빅스텝 거론", "WTI 86.53달러(+0.57%) — 미-이란 협상 기대 후퇴"],
    issues: [
      { title: "필라델피아 반도체 5%대 급등", detail: "AI 관련주 전반으로 온기 확산.", impact: "positive", tickers: ["000660", "005930"] },
      { title: "코어위브 가이던스 상향", detail: "AI가 실제 매출로 찍히기 시작했다는 증거.", impact: "positive" },
      { title: "앤트로픽 IPO 수요 수 배", detail: "AI 투자 열기는 아직 식지 않았다.", impact: "positive" },
      { title: "빅스텝 거론, 달러 강세", detail: "금리가 더 오르면 성장주는 부담.", impact: "negative" },
      { title: "이란 협상 기대 후퇴, 유가 상승", detail: "물가 걱정은 결국 금리 걱정.", impact: "negative" },
    ],
    global: ["AI 관련주 전반에 온기가 퍼지며 마이크론(+11.9%), 델(+11.8%), 슈퍼마이크로(+9.5%) 등 AI 하드웨어가 강했습니다.", "유럽 STOXX600은 지정학 불안 완화와 AI 투자심리 회복으로 사상 최고치를 경신했습니다."],
    domestic: ["미국 AI 반도체 강세는 국내 메모리 대형주에 가장 먼저 전달됩니다."],
    macro: ["인플레이션 압력에 연준의 '빅스텝' 가능성이 거론되기 시작했습니다."],
    ratesFx: ["미국 채권시장은 재향군인의 날로 휴장했습니다. 달러인덱스 102.90(+0.65%).", "WTI 86.53달러(+0.57%) — 이란의 농축 핵물질 반출 불허."],
    flows: ["AI 하드웨어로 매수세가 집중됐습니다."],
    sectors: ["주도: 반도체·장비, 통신장비, 건설·엔지니어링", "약세: 브로드라인 리테일, 섬유·의류"],
    corporate: ["코어위브: 3분기 매출 +168%, 연간 가이던스 상향, 2028년 상반기 흑자전환 계획", "앤트로픽: IPO 로드쇼 수요 공모 물량의 수 배"],
    broker: ["예시 데이터입니다."],
    schedule: ["11/13(금) 미국 10월 PPI, 유로존 3분기 GDP 잠정치"],
    up: ["AI 매출 확인", "AI 투자 열기 지속"],
    down: ["빅스텝 거론·달러 강세", "유가 상승"],
    watch: [{ name: "메모리 반도체", reason: "미국 반도체 급등의 국내 전이", tickers: ["000660", "005930"] }],
    risks: ["금리 상승 시 AI 성장주 밸류에이션 부담"],
    ai: "AI가 '기대'에서 '매출'로 넘어가는 증거가 나온 날입니다. 다만 같은 날 달러와 유가가 금리 부담을 키우고 있다는 점을 함께 보셔야 합니다. AI 기대가 금리 부담을 이길 수 있는지가 다음 질문입니다.",
  },
  "2026-11-13": {
    sources: [KB_SRC("2026.11.13"), { ...AI_SOURCE, label: "MY PB 해석" }],
    stance: "negative",
    title: "AI 대장주가 흔들리자 돈은 AI 안에서 자리를 옮겼다",
    oneLiner: "젠슨 황 CEO 사퇴로 엔비디아가 장중 -14%까지 밀렸고, AMD·브로드컴은 반사이익 기대에 5%대 올랐습니다. 트럼프의 이란 강경 발언에 유가와 10년물 금리(5.13%)가 함께 뛰었습니다.",
    framework: {
      whatHappened: "엔비디아 프리마켓 -14%, 종가 -4.3%. AMD +5.9%, 브로드컴 +5.5%. 네비우스는 가이던스 부진으로 -16.8%. 미 10년물 5.13%(+13.5bp), WTI 88.74달러(+2.55%).",
      why: "창업자 CEO의 사퇴로 AI 대장주의 리더십에 공백이 생겼고, 트럼프 대통령이 '이란과 합의가 필요 없다'며 태도를 바꾸면서 유가와 금리가 함께 올랐습니다.",
      soWhat: "돈은 AI를 떠난 것이 아니라 AI 안에서 옮겨갔습니다. 다만 10년물 5%를 넘는 금리는 성장주 전반의 부담입니다 — 채권만 들고 있어도 5%입니다.",
      whatsNext: "엔비디아 후임 선임과 11/17 실적, 하이퍼스케일러의 자체 칩 전략, 그리고 유가가 '말'이 아닌 '사건'으로 오르는지 확인해야 합니다.",
    },
    exec: ["엔비디아 -4.3%(장중 -14%) — 젠슨 황 CEO 사퇴", "AMD +5.9%, 브로드컴 +5.5% 반사이익 기대", "네비우스 -16.8% 가이던스 부진, 코어위브 -6.9%", "미 10년물 5.13%(+13.5bp), 달러인덱스 103.18 사흘 연속 상승", "WTI 88.74달러(+2.55%) — 트럼프 이란 강경 발언"],
    issues: [
      { title: "젠슨 황 CEO 사퇴", detail: "AI 대장주가 흔들리면 시장 전체가 흔들릴까?", impact: "negative", tickers: ["NVDA", "000660", "005930"] },
      { title: "AMD·브로드컴 반사이익", detail: "엔비디아 빈자리를 노리는 쪽으로 돈 이동.", impact: "neutral", tickers: ["AMD", "AVGO"] },
      { title: "네비우스 가이던스 부진", detail: "AI 인프라라고 다 같은 AI는 아니다.", impact: "negative" },
      { title: "미 10년물 5.13%", detail: "채권만 들고 있어도 5%인데 굳이 주식을?", impact: "negative" },
      { title: "트럼프 이란 강경 발언에 유가 +2.55%", detail: "말 한마디에 오른 유가, 말 한마디에 내려올 수도.", impact: "negative" },
    ],
    global: ["GPU 가격 하락 기대에 하이퍼스케일러는 대체로 강세였습니다(알파벳 +1.8%).", "중국 증시는 미국의 반도체 수출 규제·감시 강화 우려로 하락했고, 유럽은 견조한 기업 실적이 지수를 지지했습니다."],
    domestic: ["엔비디아 향 HBM 비중이 큰 국내 메모리 업체의 고객 리스크가 부각될 수 있습니다."],
    macro: ["연준 위원들의 매파적 발언이 이어지며 추가 긴축 가능성이 반영되고 있습니다."],
    ratesFx: ["미 10년물 5.13%(+13.5bp) — 유가 상승 영향.", "달러인덱스 103.18(+0.27%), 사흘 연속 상승.", "WTI 88.74달러(+2.55%)."],
    flows: ["엔비디아에서 AMD·브로드컴·하이퍼스케일러로 자금 이동."],
    sectors: ["주도: 에너지, 통신장비, 자동차", "약세: 금속·채광, 미디어, 우주항공·국방"],
    corporate: ["엔비디아: 젠슨 황 CEO 사퇴, 콜레트 크레스 CFO 임시 CEO", "네비우스: 매출 가이던스 부진"],
    broker: ["예시 데이터입니다."],
    schedule: ["11/17 엔비디아 실적 발표"],
    up: ["AI 내 자금 이동(반사이익)", "견조한 하이퍼스케일러"],
    down: ["엔비디아 리더십 공백", "10년물 5% 돌파", "유가·달러 동반 강세"],
    watch: [{ name: "AI 반도체", reason: "엔비디아 대체 수요의 수혜 범위", tickers: ["AMD", "AVGO", "000660"] }],
    risks: ["대장주 리더십 공백의 장기화", "금리 5% 고착"],
    ai: "대장주가 흔들릴 때 돈이 어디로 가는지를 보여준 날입니다. AI 수요가 사라진 것이 아니라 공급자가 바뀔 수 있다는 질문이 생겼습니다. 동시에 10년물 5%는 모든 성장주의 할인율을 높입니다. 국내 메모리 업체는 '누가 칩을 만들든 HBM은 필요하다'는 논리가 유지되는지 확인해야 합니다.",
  },
};

/* ───────── 아카이브용 시나리오 (요약형) ───────── */

const ARCHIVE: Scenario[] = [
  {
    stance: "neutral",
    title: "엔비디아 실적 이후, 숫자보다 질문이 바뀌었다",
    oneLiner: "엔비디아 실적은 기대를 웃돌았지만 'AI 투자 지속 기간' 논쟁이 부각되며 반도체 업종의 변동성이 커졌습니다.",
    framework: {
      whatHappened: "엔비디아가 시장 기대를 소폭 웃도는 실적과 가이던스를 발표했으나 주가 반응은 제한적이었습니다.",
      why: "빅테크의 AI 설비투자 회수 기간에 대한 의문이 커지며 '좋은 실적'만으로는 추가 상승 동력이 부족하다는 인식이 퍼졌습니다.",
      soWhat: "국내 반도체 대형주도 미국 AI 반도체와 동조화가 강해 단기 등락이 커질 수 있습니다.",
      whatsNext: "빅테크 설비투자 관련 발언과 메모리 가격 집계가 다음 방향을 결정할 변수입니다.",
    },
    exec: ["엔비디아 실적 기대 상회, 주가는 보합권", "필라델피아 반도체지수 변동성 확대", "코스피 반도체 대형주 차익실현 출회 가능성"],
    issues: [
      { title: "엔비디아 실적 발표", detail: "가이던스 상회에도 주가 반응 제한", impact: "neutral", tickers: ["NVDA"] },
      { title: "AI 투자 과잉 논쟁", detail: "빅테크 투자 회수 기간 의문", impact: "negative", tickers: ["000660"] },
      { title: "미 국채금리 보합", detail: "FOMC 의사록 해석 엇갈림", impact: "neutral" },
      { title: "원·달러 1,450원대", detail: "달러 강보합", impact: "neutral" },
      { title: "방산주 강세", detail: "수출 기대감 유지", impact: "positive", tickers: ["012450"] },
    ],
    global: ["뉴욕 증시는 엔비디아 실적 발표 이후 혼조세를 보였습니다.", "유럽 증시는 금리 부담 속 약보합으로 마감했습니다."],
    domestic: ["코스피는 반도체 차익실현과 방산·금융 강세가 엇갈리며 보합권 등락이 예상됩니다."],
    macro: ["FOMC 의사록에서 위원 간 금리 경로에 대한 이견이 확인됐습니다."],
    ratesFx: ["미 10년물 4.98% 보합, 원·달러 1,450원대 등락."],
    flows: ["외국인은 반도체 중심 순매도, 기관은 금융·방산 순매수."],
    sectors: ["주도: 방산, 금융", "약세: 반도체(차익실현), 2차전지"],
    corporate: ["엔비디아 3Q FY27 실적 발표", "현대차 자사주 취득 신탁계약 체결"],
    broker: ["엔비디아: 다수 증권사 목표주가 상향"],
    schedule: ["미국 신규 실업수당 청구건수", "한국 소비자심리지수"],
    up: ["AI 반도체 실적 견조", "방산 수출 기대"],
    down: ["AI 투자 과잉 논쟁", "외국인 반도체 차익실현"],
    watch: [{ name: "방산", reason: "수출 계약 기대 지속", tickers: ["012450"] }],
    risks: ["AI 반도체 밸류에이션 조정"],
    ai: "실적은 좋았지만 시장이 묻는 질문이 바뀌었습니다. 반도체 비중이 높다면 단기 변동성에 대비하고, 업종 분산 여부를 점검할 시점입니다.",
  },
  {
    stance: "negative",
    title: "금리 반등과 달러 강세, 외국인 매도가 지수를 누른다",
    oneLiner: "미국 물가 지표가 예상을 웃돌며 금리가 반등했고, 원·달러 상승과 함께 외국인 매도가 이어질 가능성이 높습니다.",
    framework: {
      whatHappened: "미국 생산자물가가 예상치를 상회하며 10년물 금리가 5%대로 반등했습니다.",
      why: "물가 둔화 속도가 기대보다 느리다는 신호가 나오며 12월 금리 인하 기대가 후퇴했습니다.",
      soWhat: "금리·달러 동반 강세는 성장주와 외국인 수급에 부담입니다.",
      whatsNext: "다음 주 PCE 물가가 금리 경로 기대를 다시 조정할 변수입니다.",
    },
    exec: ["미 PPI 예상 상회, 10년물 5%대 반등", "나스닥 -1.1%", "원·달러 1,460원 돌파 시도"],
    issues: [
      { title: "미 PPI 예상 상회", detail: "물가 둔화 지연 우려", impact: "negative" },
      { title: "달러 강세", detail: "원·달러 1,460원 근접", impact: "negative" },
      { title: "기술주 약세", detail: "밸류에이션 부담 재부각", impact: "negative", tickers: ["NVDA", "MSFT"] },
      { title: "금융주 상대 강세", detail: "금리 상승 수혜 기대", impact: "positive", tickers: ["105560"] },
      { title: "유가 상승", detail: "중동 지정학 리스크", impact: "neutral" },
    ],
    global: ["뉴욕 증시는 금리 반등에 기술주 중심으로 하락했습니다."],
    domestic: ["코스피는 외국인 매도와 환율 상승 부담으로 약세 출발이 예상됩니다."],
    macro: ["미국 PPI가 전월 대비 예상치를 상회했습니다."],
    ratesFx: ["미 10년물 5.02%(+7bp), 달러인덱스 103.6."],
    flows: ["외국인 코스피 2,640억원 순매도."],
    sectors: ["주도: 금융, 보험", "약세: 반도체, 인터넷, 2차전지"],
    corporate: ["SK하이닉스 신규 팹 투자 계획 발표"],
    broker: ["NAVER: 목표주가 하향(예시증권 E)"],
    schedule: ["미국 PCE 물가", "한국 산업활동동향"],
    up: ["금융주 금리 수혜"],
    down: ["금리 반등", "달러 강세", "외국인 매도"],
    watch: [{ name: "금융", reason: "금리 상승 수혜", tickers: ["105560"] }],
    risks: ["환율 1,460원 돌파 시 외국인 매도 확대"],
    ai: "금리와 환율이 함께 오르는 날은 지수 방어가 어렵습니다. 성급한 저가 매수보다 PCE 결과를 확인한 뒤 판단해도 늦지 않습니다.",
  },
  {
    stance: "positive",
    title: "고용 둔화에 금리 숨 고르기, 성장주 반등",
    oneLiner: "미국 고용 지표 둔화로 금리 상승세가 잠시 멈추며 성장주가 반등했고, 국내 증시도 반도체·인터넷 중심의 상승이 예상됩니다. 다만 10년물은 여전히 5% 언저리입니다.",
    framework: {
      whatHappened: "미국 민간 고용이 예상치를 하회하며 금리가 하락했습니다.",
      why: "노동시장 둔화가 연준의 추가 긴축 부담을 덜어준다는 해석입니다.",
      soWhat: "성장주와 외국인 수급에 우호적인 환경입니다.",
      whatsNext: "고용 둔화가 '경기 침체' 우려로 번지는지 여부가 다음 관건입니다.",
    },
    exec: ["미 민간고용 예상 하회", "10년물 4.9%대 하락", "나스닥 +1.2%"],
    issues: [
      { title: "미 고용 둔화", detail: "민간고용 예상 하회, 금리 숨 고르기", impact: "positive" },
      { title: "성장주 반등", detail: "금리 하락 수혜", impact: "positive", tickers: ["NVDA", "MSFT"] },
      { title: "원·달러 하락", detail: "1,440원대", impact: "positive" },
      { title: "2차전지 약세 지속", detail: "수요 둔화", impact: "negative", tickers: ["373220"] },
      { title: "유가 하락", detail: "공급 과잉 우려", impact: "neutral" },
    ],
    global: ["뉴욕 증시는 금리 하락에 기술주 중심으로 상승했습니다."],
    domestic: ["코스피는 외국인 순매수 유입에 상승 출발이 예상됩니다."],
    macro: ["미국 민간 고용이 예상치를 밑돌았습니다."],
    ratesFx: ["미 10년물 4.93%(-6bp), 원·달러 1,442원."],
    flows: ["외국인 코스피 4,410억원 순매수."],
    sectors: ["주도: 반도체, 인터넷", "약세: 2차전지, 화학"],
    corporate: ["마이크로소프트 신규 데이터센터 투자 발표"],
    broker: ["SK하이닉스: 목표주가 상향(예시증권 A)"],
    schedule: ["미국 ISM 서비스업", "한국 외환보유액"],
    up: ["금리 상승세 일시 정지", "외국인 순매수"],
    down: ["경기 둔화 우려로의 전이 가능성"],
    watch: [{ name: "반도체", reason: "금리 하락 + 외국인 수급", tickers: ["000660", "005930"] }],
    risks: ["고용 둔화의 경기 침체 해석"],
    ai: "금리가 잠시 숨을 고른 것은 우호적이지만, 10년물은 여전히 5% 언저리이고 그 이유가 '경기 둔화'라는 점을 잊지 마세요. 실적이 받쳐주는 업종 위주로 보는 것이 안전합니다.",
  },
  {
    stance: "neutral",
    title: "방향성 부재, 업종별 순환매 장세",
    oneLiner: "뚜렷한 거시 변수 없이 업종별 순환매가 이어지는 가운데, 방산·전력기기 등 정책 테마가 상대적으로 강할 전망입니다.",
    framework: {
      whatHappened: "미국 증시는 주요 지표 발표 공백 속에 혼조 마감했습니다.",
      why: "12월 FOMC를 앞두고 관망 심리가 강해졌습니다.",
      soWhat: "지수보다 업종·종목 선택이 성과를 좌우하는 구간입니다.",
      whatsNext: "다음 주 주요 지표 발표 전까지 순환매가 이어질 가능성이 높습니다.",
    },
    exec: ["뉴욕 혼조 마감", "국내 순환매 장세 예상", "정책 테마 강세 지속"],
    issues: [
      { title: "관망 심리", detail: "FOMC 앞둔 대기", impact: "neutral" },
      { title: "전력망 특별법", detail: "시행령 입법예고", impact: "positive" },
      { title: "방산 수출 기대", detail: "협상 막바지", impact: "positive", tickers: ["012450"] },
      { title: "중국 PMI 우려", detail: "경기 둔화", impact: "negative" },
      { title: "환율 보합", detail: "1,450원 내외", impact: "neutral" },
    ],
    global: ["뉴욕 증시는 혼조세로 마감했습니다."],
    domestic: ["코스피는 보합권 등락 속 업종별 차별화가 예상됩니다."],
    macro: ["주요 지표 발표 공백."],
    ratesFx: ["미 10년물 5.01% 보합."],
    flows: ["외국인·기관 엇갈린 매매."],
    sectors: ["주도: 전력기기, 방산, 조선", "약세: 화학, 유통"],
    corporate: ["현대차 미국 공장 하이브리드 확대 검토"],
    broker: ["현대차: 목표주가 하향(예시증권 B)"],
    schedule: ["미국 내구재 주문"],
    up: ["정책 테마 강세"],
    down: ["관망 심리", "중국 경기 우려"],
    watch: [{ name: "전력기기", reason: "정책 수혜", tickers: [] }],
    risks: ["테마 과열 후 급락"],
    ai: "방향성이 없는 장에서는 무리한 매매가 손실로 이어지기 쉽습니다. 단기 테마 추종보다 보유 종목의 실적 일정을 점검하는 시간으로 활용하세요.",
  },
];

/* ───────── 빌더 ───────── */

const TYPE_LEAD: Record<BriefingType, (d: string) => string> = {
  morning: () => "개장 전 체크포인트입니다.",
  midday: () => "오전장 흐름을 정리했습니다. 개장 직후 반도체 중심 매수세가 유입됐고, 오전 11시 현재 코스피는 시가 대비 소폭 상승 중입니다.",
  closing: () => "마감 시황입니다. 장 후반 기관 매수세가 유입되며 지수는 오전 흐름을 대체로 유지했습니다.",
  us_preview: () => "미국장 개장 전 점검입니다. 국내 마감 이후 미국 선물은 보합권에서 움직이고 있습니다.",
};

function build(date: string, type: BriefingType, sc: Scenario): Briefing {
  const meta = BRIEFING_TYPE_LABEL[type];
  const createdAt = `${date}T${meta.time}:00+09:00`;
  const asOfTime = { morning: "07:00", midday: "11:00", closing: "15:40", us_preview: "21:30" }[type];
  const dataAsOf = `${date}T${asOfTime}:00+09:00`;
  const typeTitle = type === "morning" ? sc.title : `${meta.ko} · ${sc.title}`;
  return {
    id: `${date}-${type}`,
    date,
    type,
    title: typeTitle,
    oneLiner: sc.oneLiner,
    createdAt,
    dataAsOf,
    sources: sc.sources ?? [DEMO_SOURCE, AI_SOURCE],
    framework: sc.framework,
    executiveSummary: sc.exec,
    topIssues: sc.issues,
    sections: [
      { key: "global", title: "글로벌 증시 동향", titleEn: "Global Markets", paragraphs: sc.global },
      { key: "domestic", title: "국내 증시 동향 및 전망", titleEn: "Korea Market", paragraphs: [TYPE_LEAD[type](date), ...sc.domestic] },
      { key: "macro", title: "주요 거시경제 이슈", titleEn: "Macro", paragraphs: sc.macro },
      { key: "rates_fx", title: "금리·환율·채권·원자재", titleEn: "Rates, FX & Commodities", paragraphs: sc.ratesFx },
      { key: "flows", title: "외국인·기관 수급", titleEn: "Investor Flows", paragraphs: sc.flows },
      { key: "sectors", title: "주도 업종 및 테마", titleEn: "Sectors & Themes", paragraphs: [], bullets: sc.sectors },
      { key: "corporate", title: "주요 기업 뉴스 및 공시", titleEn: "Corporate News & Filings", paragraphs: [], bullets: sc.corporate },
      { key: "broker", title: "증권사 투자의견·목표주가 변화", titleEn: "Rating & Target Changes", paragraphs: ["예시 증권사명을 사용한 데모 데이터입니다."], bullets: sc.broker },
      { key: "schedule", title: "주요 경제지표·실적 발표 일정", titleEn: "Upcoming Schedule", paragraphs: [], bullets: sc.schedule },
    ],
    watchSectors: sc.watch,
    risks: sc.risks,
    upFactors: sc.up,
    downFactors: sc.down,
    aiView: { stance: sc.stance, comment: sc.ai },
    isDemo: true,
  };
}

/** 최근 거래일 목록 (주말 제외) */
function tradingDays(count: number) {
  const out: string[] = [];
  let d = DEMO_TODAY;
  while (out.length < count) {
    const wd = dayOfWeek(d);
    if (wd !== 0 && wd !== 6) out.push(d);
    d = addDays(d, -1);
  }
  return out;
}

const NOW_MS = new Date(DEMO_NOW).getTime();

export const BRIEFINGS: Briefing[] = (() => {
  const list: Briefing[] = [];
  tradingDays(18).forEach((date, i) => {
    BRIEFING_TYPES.forEach((type) => {
      const sc = i === 0 ? TODAY : DATED[date] ?? ARCHIVE[hashStr(date) % ARCHIVE.length];
      const b = build(date, type, sc);
      if (new Date(b.createdAt).getTime() <= NOW_MS) list.push(b);
    });
  });
  return list;
})();

export const BRIEFING_INDEX: BriefingIndexItem[] = BRIEFINGS.map((b) => ({
  id: b.id,
  date: b.date,
  type: b.type,
  title: b.title,
  oneLiner: b.oneLiner,
  stance: b.aiView.stance,
  createdAt: b.createdAt,
}));
