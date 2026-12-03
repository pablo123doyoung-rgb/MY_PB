import type { EconEvent } from "@/lib/types";

/**
 * 예시 경제 일정. 일정·수치는 시연용이며 실제 발표 일정과 다를 수 있습니다.
 * 시각은 모두 한국시간(KST) 기준.
 */
type E = Omit<EconEvent, "id">;
const raw: E[] = [
  // ── 지난 일정 (실제치 포함)
  { datetime: "2026-11-12T06:20:00+09:00", country: "US", category: "earnings", title: "코어위브 3분기 실적", importance: "high", previous: null, forecast: null, actual: "매출 +168% YoY", impactNote: "연간 매출 가이던스 130~133억 달러로 상향, 2028년 상반기 흑자전환 계획." },
  { datetime: "2026-11-12T23:00:00+09:00", country: "US", category: "policy", title: "엔비디아 CEO 교체 발표", importance: "high", impactNote: "젠슨 황 사퇴, CFO 임시 CEO. 다음 날 엔비디아 장중 -14%." , tickers: ["NVDA"] },
  { datetime: "2026-11-10T22:30:00+09:00", country: "US", category: "inflation", title: "미국 10월 CPI (YoY)", importance: "high", previous: null, forecast: null, actual: null, impactNote: "발표 이후 인플레이션 압력에 '빅스텝' 가능성이 거론됨." },
  { datetime: "2026-11-18T06:20:00+09:00", country: "US", category: "earnings", title: "엔비디아 3Q FY27 실적", importance: "high", previous: null, forecast: null, actual: null, impactNote: "CEO 사퇴(11/12) 직후 발표 — 수요 지속 여부 확인 이벤트.", tickers: ["NVDA"] },
  { datetime: "2026-11-25T22:30:00+09:00", country: "US", category: "growth", title: "미국 3분기 GDP 잠정치", importance: "medium", previous: null, forecast: null, actual: null, impactNote: "성장 견조 여부 확인." },
  { datetime: "2026-11-26T00:00:00+09:00", country: "US", category: "inflation", title: "미국 10월 근원 PCE (YoY)", importance: "high", previous: null, forecast: null, actual: null, impactNote: "연준 선호 물가 지표." },
  { datetime: "2026-11-26T10:00:00+09:00", country: "KR", category: "central_bank", title: "한국은행 금융통화위원회 기준금리 결정", importance: "high", previous: null, forecast: null, actual: null, impactNote: "환율 상승 압력 속 통화정책 방향 확인." },
  { datetime: "2026-11-26T00:00:00+09:00", country: "US", category: "policy", title: "미국 추수감사절 휴장", importance: "low", impactNote: "뉴욕 증시 휴장, 27일은 단축 거래." },

  // ── 오늘
  { datetime: "2026-11-27T08:00:00+09:00", country: "KR", category: "growth", title: "한국 10월 산업활동동향", importance: "medium", previous: "+0.8%", forecast: "+0.3%", actual: "+0.5%", impactNote: "생산 증가 지속, 반도체 생산 호조." },
  { datetime: "2026-11-27T10:30:00+09:00", country: "CN", category: "growth", title: "중국 10월 공업이익 (YoY)", importance: "low", previous: "-1.2%", forecast: "0.5%", actual: null, impactNote: "중국 경기 회복 강도 가늠." },
  { datetime: "2026-11-27T22:30:00+09:00", country: "US", category: "policy", title: "미국 증시 단축 거래 (현지 13시 마감)", importance: "low", impactNote: "거래량 감소로 가격 왜곡 가능." },
  { datetime: "2026-11-27T09:00:00+09:00", country: "KR", category: "ipo", title: "(예시) 에이아이비전 코스닥 상장", importance: "low", impactNote: "시연용 가상 IPO 일정입니다." },

  // ── 다음 주
  { datetime: "2026-11-30T10:30:00+09:00", country: "CN", category: "growth", title: "중국 11월 제조업 PMI", importance: "medium", previous: "49.6", forecast: "49.8", actual: null, impactNote: "50 하회 시 화학·철강 등 중국 관련주 부담." },
  { datetime: "2026-11-30T09:00:00+09:00", country: "KR", category: "ipo", title: "(예시) 그린파워텍 공모청약", importance: "low", impactNote: "시연용 가상 IPO 일정입니다." },
  { datetime: "2026-12-01T09:00:00+09:00", country: "KR", category: "growth", title: "한국 11월 수출입", importance: "high", previous: null, forecast: null, actual: null, impactNote: "반도체 수출 증가율이 지수 방향에 직결." },
  { datetime: "2026-12-01T09:00:00+09:00", country: "KR", category: "industry", title: "현대차·기아 11월 판매 실적", importance: "medium", impactNote: "미국 판매와 하이브리드 비중 확인.", tickers: ["005380"] },
  { datetime: "2026-12-03T00:00:00+09:00", country: "US", category: "growth", title: "미국 11월 ISM 제조업 PMI", importance: "high", previous: null, forecast: null, actual: null, impactNote: "경기 둔화 강도 판단. 50 하회 지속 여부." },
  { datetime: "2026-12-02T08:00:00+09:00", country: "KR", category: "inflation", title: "한국 11월 소비자물가 (YoY)", importance: "medium", previous: null, forecast: null, actual: null, impactNote: "한은 금리 경로 판단 근거." },
  { datetime: "2026-12-02T22:15:00+09:00", country: "US", category: "employment", title: "미국 11월 ADP 민간고용", importance: "medium", previous: "6.7만 (수정)", forecast: "8.0만", actual: "7.6만", impactNote: "예상 하회. 그럼에도 10년물 5.06% 보합 — 시장은 경기보다 물가를 경계." },
  { datetime: "2026-12-03T23:45:00+09:00", country: "US", category: "growth", title: "미국 11월 S&P 글로벌 서비스·종합 PMI", importance: "medium", previous: null, forecast: null, actual: null, impactNote: "서비스 경기와 물가 압력 확인." },
  { datetime: "2026-12-04T06:05:00+09:00", country: "US", category: "earnings", title: "세일즈포스 3Q FY27 실적", importance: "medium", impactNote: "기업용 AI 소프트웨어 수익화 확인." },
  { datetime: "2026-12-04T00:00:00+09:00", country: "US", category: "growth", title: "미국 11월 ISM 서비스업 PMI", importance: "medium", previous: null, forecast: null, actual: null, impactNote: "서비스 경기 판단." },
  { datetime: "2026-12-04T09:00:00+09:00", country: "US", category: "dividend", title: "엔비디아 분기 배당 지급", importance: "low", impactNote: "", tickers: ["NVDA"] },
  { datetime: "2026-12-04T22:30:00+09:00", country: "US", category: "employment", title: "미국 11월 비농업 고용·실업률", importance: "high", previous: null, forecast: null, actual: null, impactNote: "고용이 약해도 금리가 안 내려오는지가 관건. 12월 FOMC 긴축 기대를 가를 지표." },

  // ── 이후
  { datetime: "2026-12-08T09:00:00+09:00", country: "KR", category: "ipo", title: "(예시) 바이오넥스트 코스닥 상장", importance: "low", impactNote: "시연용 가상 IPO 일정입니다." },
  { datetime: "2026-12-10T22:30:00+09:00", country: "US", category: "inflation", title: "미국 11월 CPI (YoY)", importance: "high", previous: null, forecast: null, actual: null, impactNote: "FOMC 직전 마지막 물가 지표. 유가 상승의 물가 전이 여부 확인." },
  { datetime: "2026-12-11T04:00:00+09:00", country: "US", category: "central_bank", title: "FOMC 기준금리 결정 및 점도표", importance: "high", previous: null, forecast: null, actual: null, impactNote: "인상 여부와 점도표. 10년물 5%대 고착 여부를 가를 이벤트." },
  { datetime: "2026-12-11T04:30:00+09:00", country: "US", category: "central_bank", title: "연준 의장 기자회견", importance: "high", impactNote: "추가 긴축 가능성에 대한 힌트." },
  { datetime: "2026-12-12T09:00:00+09:00", country: "US", category: "earnings", title: "브로드컴 4Q FY26 실적", importance: "medium", impactNote: "AI ASIC 수요 확인.", tickers: ["AVGO"] },
  { datetime: "2026-12-18T21:00:00+09:00", country: "EU", category: "central_bank", title: "ECB 통화정책회의", importance: "medium", previous: "1.75%", forecast: "1.75%", actual: null, impactNote: "유로화 및 유럽 증시 방향." },
  { datetime: "2026-12-18T12:00:00+09:00", country: "JP", category: "central_bank", title: "일본은행 금융정책결정회의", importance: "medium", previous: "0.75%", forecast: "0.75%", actual: null, impactNote: "엔화·엔캐리 자금 흐름 영향." },
  { datetime: "2026-12-23T22:30:00+09:00", country: "US", category: "inflation", title: "미국 11월 근원 PCE", importance: "medium", previous: "2.4%", forecast: "2.4%", actual: null, impactNote: "" },
  { datetime: "2026-12-31T09:00:00+09:00", country: "KR", category: "dividend", title: "국내 12월 결산법인 배당 기준일(다수)", importance: "medium", impactNote: "배당락 이후 고배당주 단기 조정 가능.", tickers: ["005930", "005380", "105560"] },
  { datetime: "2026-12-30T15:30:00+09:00", country: "KR", category: "policy", title: "국내 증시 연말 폐장", importance: "low", impactNote: "" },
];

export const ECON_EVENTS: EconEvent[] = raw
  .map((e, i) => ({ ...e, id: `ev${String(i + 1).padStart(2, "0")}` }))
  .sort((a, b) => a.datetime.localeCompare(b.datetime));
