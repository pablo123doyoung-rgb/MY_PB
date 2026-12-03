import type { ResearchReport } from "@/lib/types";

/**
 * 예시 리서치 목록. 증권사명은 "예시증권 A~G"로 표기하며 실제 리포트가 아닙니다.
 * 리포트 원문은 정식 이용 권한 확보 후 originalUrl로 연결합니다(현재 null).
 */
type R = Omit<ResearchReport, "originalUrl" | "isDemo">;
const r = (x: R): ResearchReport => ({ ...x, originalUrl: null, isDemo: true });

export const BROKERS = ["예시증권 A", "예시증권 B", "예시증권 C", "예시증권 D", "예시증권 E", "예시증권 F", "예시증권 G"];

export const REPORTS: ResearchReport[] = [
  r({ id: "rp01", date: "2026-11-26", broker: "예시증권 D", category: "company", title: "SK하이닉스 — 2027년에도 HBM 리더십은 유효하다", ticker: "000660", industry: "반도체", rating: "buy", prevRating: "buy", target: 780000, prevTarget: 680000, analyst: "애널리스트 김OO", aiSummary: ["차세대 HBM 가격 협상이 우호적으로 진행 중이라고 판단", "2027년 영업이익 추정치 12% 상향", "공급 과잉 우려는 2028년 이후로 이연된다는 시각"] }),
  r({ id: "rp02", date: "2026-11-24", broker: "예시증권 A", category: "company", title: "삼성전자 — HBM4 공급 확대가 확인시켜 줄 이익 레벨업", ticker: "005930", industry: "반도체", rating: "buy", prevRating: "buy", target: 130000, prevTarget: 115000, analyst: "애널리스트 이OO", aiSummary: ["범용 DRAM 가격 상승으로 4분기 영업이익 추정치 상향", "HBM4 공급 확정 시 추가 상향 여지", "파운드리 적자 축소는 2027년 하반기 이후로 가정"] }),
  r({ id: "rp03", date: "2026-11-21", broker: "예시증권 B", category: "company", title: "현대차 — 관세 비용은 반영 완료, 이제는 환원 정책", ticker: "005380", industry: "자동차", rating: "buy", prevRating: "buy", target: 310000, prevTarget: 330000, analyst: "애널리스트 박OO", aiSummary: ["원화 강세를 반영해 목표주가 하향", "관세 영향은 3분기 실적으로 대부분 확인", "자사주 소각 확대가 주가 재평가의 열쇠"] }),
  r({ id: "rp04", date: "2026-11-20", broker: "예시증권 C", category: "company", title: "삼성전자 — 범용 DRAM 가격 상승이 실적 상단을 연다", ticker: "005930", industry: "반도체", rating: "buy", prevRating: "hold", target: 125000, prevTarget: 110000, analyst: "애널리스트 최OO", aiSummary: ["투자의견 중립 → 매수 상향", "메모리 가격 상승 폭이 예상보다 큼", "HBM은 보수적으로 추정에 미반영"] }),
  r({ id: "rp05", date: "2026-11-25", broker: "예시증권 E", category: "industry", title: "2차전지 — 유럽 보조금 축소, 바닥은 아직", industry: "2차전지", rating: null, aiSummary: ["유럽 EV 수요 회복 시점을 2027년 하반기로 지연", "소재 업체 2027년 이익 추정치 하향", "ESS 수요는 유일한 긍정 변수"] }),
  r({ id: "rp06", date: "2026-11-23", broker: "예시증권 F", category: "industry", title: "방산 — 수주 잔고가 말해주는 3년의 가시성", industry: "방산", rating: null, aiSummary: ["주요 방산 기업 수주 잔고가 연 매출의 4배 이상", "동유럽 추가 계약 시 2027년 실적 상향", "밸류에이션 부담은 수주로 정당화되는 구간"] }),
  r({ id: "rp07", date: "2026-11-19", broker: "예시증권 G", category: "industry", title: "전력기기 — AI 데이터센터가 바꾼 변압기 사이클", industry: "전력 인프라", rating: null, aiSummary: ["북미 변압기 리드타임 3년 이상으로 공급 부족 지속", "국내 업체 수출 단가 상승", "정책 수혜(전력망 특별법)로 국내 수주도 개선"] }),
  r({ id: "rp08", date: "2026-11-26", broker: "예시증권 A", category: "macro", title: "12월 FOMC 프리뷰 — 동결이냐 인상이냐", aiSummary: ["유가 반등과 끈적한 물가로 동결 속 매파적 점도표를 기본 시나리오로 제시", "고용 둔화가 뚜렷해지지 않으면 추가 인상 가능성도 배제 어렵다는 시각", "10년물 5% 안팎 고착 시 성장주 밸류에이션 부담"] }),
  r({ id: "rp09", date: "2026-11-22", broker: "예시증권 C", category: "macro", title: "원·달러 환율 전망 — 달러 강세는 언제 꺾이나", aiSummary: ["연준 긴축 기대가 달러 강세의 핵심 동력", "외국인 주식 자금 유입은 원화 약세 속도를 늦추는 요인", "유가 상승이 이어지면 경상수지 부담으로 원화 약세 압력 확대"] }),
  r({ id: "rp10", date: "2026-11-25", broker: "예시증권 B", category: "strategy", title: "12월 투자 전략 — 쏠림 이후의 분산", aiSummary: ["코스피 12월 예상 밴드 4,050~4,350pt", "반도체 비중 유지, 금융·방산·전력기기로 분산 제시", "2차전지·화학은 실적 바닥 확인 후 접근"] }),
  r({ id: "rp11", date: "2026-11-18", broker: "예시증권 D", category: "strategy", title: "2027년 연간 전망 — 이익이 이끄는 두 번째 해", aiSummary: ["2027년 코스피 순이익 증가율 18% 전망", "반도체 이익 비중 45% 이상으로 확대", "밸류업 정책 지속 시 PBR 리레이팅 가능"] }),
  r({ id: "rp12", date: "2026-11-21", broker: "Demo Securities US-1", category: "company", title: "NVIDIA — Supply catching up with demand", ticker: "NVDA", industry: "반도체", rating: "buy", prevRating: "buy", target: 240, prevTarget: 215, analyst: "Analyst J.", aiSummary: ["차세대 플랫폼 공급 확대로 FY28 매출 추정 상향", "총이익률 70%대 중반 유지 가정", "ASIC 경쟁은 2028년 이후 영향"] }),
  r({ id: "rp13", date: "2026-11-21", broker: "Demo Securities US-5", category: "company", title: "Tesla — Robotaxi timeline risk", ticker: "TSLA", industry: "자동차", rating: "hold", prevRating: "buy", target: 380, prevTarget: 450, analyst: "Analyst M.", aiSummary: ["투자의견 매수 → 중립 하향", "로보택시 확장 지연 가능성 반영", "차량 부문 이익률 개선 근거 부족"] }),
  r({ id: "rp14", date: "2026-11-12", broker: "예시증권 G", category: "company", title: "현대차 — 원화 강세가 남긴 숙제", ticker: "005380", industry: "자동차", rating: "hold", prevRating: "buy", target: 270000, prevTarget: 290000, analyst: "애널리스트 정OO", aiSummary: ["투자의견 하향", "환율 1,400원 하회 시 이익 감소 민감도 확대", "배당 매력은 유효"] }),
];
