# MY PB — 누구나 무료로 쓰는 AI PB (Frontend Prototype)

> **Everyone deserves a private banker.** 누구에게나 열려 있는 나만의 PB

증권사 PB가 주요 고객에게 제공하던 시장 브리핑·종목 분석·투자 인사이트를 누구나 온라인에서 이용할 수 있게 하는 서비스의 프론트엔드 프로토타입입니다.
모든 콘텐츠는 **What happened → Why → So what → What's next** 네 가지 질문에 답하는 구조로 설계했습니다.

⚠️ 현재 화면의 시세·뉴스·리포트·일정·AI 응답은 모두 **시연용 예시(Demo) 데이터**입니다. 화면 곳곳에 `Demo` 배지와 출처·기준 시각을 표시하며, 예시 증권사(예시증권 A~G, Demo Securities)와 예시 뉴스 출처는 실존 기관이 아닙니다.

---

## 실행

```bash
npm install
npm run dev          # http://localhost:3000
npm run build && npm start
npm run build:static # 정적 HTML 미리보기(out/) — API Route 없이 배포할 때
npm run typecheck
```

외부 API 키 없이 전체 사이트가 동작합니다. Node 20 이상 권장.

## 기술 스택

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · shadcn/ui 방식 컴포넌트(Radix 기반) · Lucide Icons · Recharts · next-themes
폰트: Pretendard Variable(본문·한글), IBM Plex Sans(숫자·tabular figures) — 로컬 번들, 외부 요청 없음

## 페이지

| 경로 | 메뉴 | 주요 기능 |
|---|---|---|
| `/` | Home | 아침 5분 동선: 핵심 지표 → 모닝 브리핑(헤드라인·3분 요약·4가지 질문·일정·리스크) → 간밤의 생각 흐름 → 오늘의 국장 지도 → 뉴스·종목 |
| `/briefing` | Daily Briefing | 모닝·미드데이·마감·미국장 프리뷰, 날짜별 아카이브(`?date=&type=`), 작성/데이터 기준 시각·출처, 미발행·휴장일 상태 |
| `/briefing/flow` | 생각의 흐름 | 사실 → 생각 → 질문 → 다음에 볼 것 카드, 매크로·실적/기업·산업/테마 렌즈, 신호 지속성(일회성/지켜볼/추세), 여러 날을 잇는 스토리라인 (11/12·11/13·12/3 실제 사례 기반 예시) |
| `/market` | Market Overview | **국장 지도**(조회 상위 → 등락률 상·하위 → 테마별 자금 → 거래대금 1등 → 강세/약세·주도 섹터·주도주, 테마록 상세) 포함.  시장별 필터 지표판, 지표 비교(기준=100, 최대 3개, 기간 전환), 섹터 히트맵(국내/미국·1일/1주/1개월), 투자자 수급, 경제지표 추이 |
| `/stocks` | Stock Research | 통합 검색 결과(`?q=`), 국가·업종 필터, 검색 결과 없음 화면 |
| `/stocks/[ticker]` | 종목 상세 | **PB 판단**(신규 매수/조정 시 매수/보유·관망/비중 축소/매도 검토, 투자 포인트, 위험별 선행지표·무효화 조건, KPI 5, Bear/Base/Bull, 선반영 평가, 낙관 vs 비관), **차트 체크**(20·50·200일선·52주 위치 자동 계산), AI PB Investment View, 기간별 주가 차트, 기업 개요, 뉴스(목록/타임라인·검색·정렬), 재무(연간/분기), 밸류에이션·피어 비교, 컨센서스, Bull/Bear, 카탈리스트, 최종 코멘트(출처·기준일·불확실성), 종목 내 AI 질문 |
| `/ideas` | Investment Ideas | 테마 성과·자금 흐름, 산업별 투자 환경, 아이디어(배경·논리·관련 종목/ETF·변수·리스크·AI 인사이트) |
| `/research` | Research Center | 증권사·종목·산업·유형·기간 필터와 검색, AI 요약, 목표주가·투자의견 변경, 복수 리포트 비교 |
| `/calendar` | Economic Calendar | 일간/주간/월간 전환, 국가·유형·중요도 필터, 이전/예상/실제치·영향 |
| `/watchlist` | Watchlist | 그룹 생성·이름 변경·삭제·이동, 종목 추가/삭제, AI 스탠스, 뉴스, 예정 이벤트, 통합 브리핑 — **Local Storage 저장** |
| `/ai-pb` | AI Personal PB | 상담 분야·추천 질문, 맥락 전달(`?ctx=stock&id=005930&label=…&q=…`), 타이핑 애니메이션, 출처 표시 영역 |

상세 분석 데이터가 있는 종목: 삼성전자(005930), SK하이닉스(000660), 현대차(005380), 엔비디아(NVDA), 애플(AAPL), 마이크로소프트(MSFT), 테슬라(TSLA).
그 외 11개 종목은 시세만 제공하며 AI 분석·재무 영역에서 **데이터 없음** 상태를 시연합니다. 테슬라는 컨센서스 미연동 상태를 시연합니다.

데모 기준 시각은 `2026-12-03 11:30 KST`입니다. 시장 국면(미 10년물 5%대, 달러 강세, 유가, AI 내 자금 이동)은 KB증권 리서치 모닝코멘트(11/12·11/13·12/3)의 사실을 참고해 맞췄고, 시세 수치는 여전히 예시입니다 (`src/lib/mock/clock.ts`).
푸터의 **로딩 실패 화면 시연하기** 버튼으로 모든 데이터 영역의 오류·재시도 화면을 확인할 수 있습니다.

## 구조

```
src/
  app/                    # 라우트 (페이지는 얇게, 화면 조립만 담당)
  components/
    ui/                   # shadcn/ui 스타일 기본 컴포넌트 (button, badge, tabs, sheet, skeleton …)
    common/               # 도메인 공통: Panel, Change, Sparkline, StanceScale, FourQuestions, 차트, 뉴스 목록, 상태 화면
    layout/               # 헤더(시세 스트립·GNB·통합검색), 모바일 메뉴/탭바, 푸터
    home/ briefing/ market/ stock/ ideas/ research/ calendar/ watchlist/ ai/
  hooks/                  # useAsync(로딩·오류·재시도), useWatchlist(Local Storage)
  lib/
    types/                # 모든 도메인 타입 (Indicator, StockDetail, AIStockView, Briefing, EconEvent …)
    data-source/          # DataSource 인터페이스 + mock 구현 + http 구현(골격)
    services/             # UI가 사용하는 유일한 데이터 진입점
    mock/                 # 예시 데이터 (UI와 완전히 분리)
    utils/                # 포맷터, 라벨, 시드 난수
```

### 데이터 흐름

```
Component ──▶ lib/services/* ──▶ dataSource (DataSource 인터페이스)
                                   ├─ mockDataSource  (현재 · lib/mock/*)
                                   └─ httpDataSource  (예정 · /api/* Route Handler)
                                                         └─ 서버에서만 API 키 사용
```

- 모든 응답은 `WithMeta<T>` = `{ data, meta: { source[], updatedAt, isDemo } }` 형태로 출처·기준 시각이 함께 전달되고, UI는 `MetaLine`으로 일관되게 표시합니다.
- AI 분석은 자유 텍스트가 아닌 구조화 타입(`AIStockView`, `MarketView`, `Briefing.framework`)으로 관리합니다. LLM 연동 시 JSON Schema/structured output으로 같은 타입을 채우면 됩니다.
- 데이터가 없는 항목은 `null`로 두고 `NoData` 컴포넌트로 표시합니다 — 값을 임의 생성하지 않습니다.

### 실제 API로 전환하기

1. `app/api/**/route.ts` Route Handler를 추가합니다. 엔드포인트 목록은 `src/lib/data-source/http.ts` 상단 주석 참고.
2. Route Handler 안에서 서버 환경변수(`.env.example` 참고)로 외부 API(시세, 뉴스, Open DART, 재무, 경제 일정, OpenAI, Supabase)를 호출하고, 응답을 `lib/types` 타입으로 정규화합니다.
3. `.env.local`에 `NEXT_PUBLIC_DATA_SOURCE=api`를 설정합니다.

API 키에는 `NEXT_PUBLIC_` 접두사를 붙이지 않습니다. 브라우저는 같은 도메인의 `/api/*`만 호출하므로 키가 클라이언트 번들에 포함되지 않습니다.
정기 브리핑 자동 생성은 스케줄러(Supabase cron, Vercel Cron 등) → LLM → `briefings` 테이블 저장 → `/api/briefings` 조회 흐름을 권장합니다.

## 관점(Perspective)과 자동화

- 화면에는 출처를 표시하지 않습니다. 대신 모든 데이터는 내부적으로 원본과 연결해 두고 발행 전에 숫자를 자동 대조합니다.
- 브리핑·생각의 흐름·국장 지도·종목 판단에는 공유 버튼(기기 공유 / Threads 작성 / 요약+링크 복사)이 있고, `public/og.png`로 링크 미리보기를 제공합니다. 배포 주소는 `NEXT_PUBLIC_SITE_URL`에 넣으세요.

- `src/lib/ai/perspective.ts` — 서비스의 관점을 코드로 정의: 세 가지 렌즈와 추적 신호, 생각의 흐름 작성 규칙, 국장 지도 4단계와 판정 기준, 종목 분석 프롬프트(`buildStockAnalysisPrompt`)와 PB 판단 스키마, 모닝 브리핑 조립 순서
- `docs/DATA_PIPELINE.md` — 하루 일정, 데이터 소스(KIS 순위 API, EDGAR, DART, FRED 등), 텔레그램 읽기·쓰기, 국장 지도 자동화, 생각의 흐름 → 모닝 브리핑 파이프라인, 종목 판단 갱신, 참고 저장소에서 배운 점

## 디자인 원칙

- 화이트 + 딥 네이비(`#0E1A33`) 기본, 코발트(`#2448C4`) 포인트. 상승 = 빨강, 하락 = 파랑 (항상 ▲▼ 기호 병기 → 색만으로 정보 전달하지 않음)
- 그라데이션·과한 라운드·장식 배제, 1px 라인과 정보 밀도 중심 레이아웃
- **AI 스탠스 5단계 스케일**을 시그니처 요소로 사용. 가격 색(빨강/파랑)과 혼동되지 않도록 잉크 단색으로 위치만 표시
- 라이트/다크 모드는 CSS 변수 토큰(`src/app/globals.css`)으로 각각 별도 지정
- 반응형: PC(상단 GNB) / 태블릿(햄버거 메뉴) / 모바일(햄버거 + 하단 탭바 + 검색 시트)
- 접근성: 키보드 포커스 표시, 검색 콤보박스 ARIA 패턴, `/` 단축키로 검색, reduced-motion 대응, 본문 바로가기

## 범위 밖 (현재 단계)

회원가입·로그인, 본인 인증, 계좌 연동, 주문·매매, 자산 자동 수집, 결제·구독(무료 서비스), 자동매매·투자일임, 실제 백엔드·외부 API 연동.
PB 판단은 개인 상황을 고려한 권유가 아닌 일반 의견이며, 수익 보장 표현을 쓰지 않습니다.

## 실데이터 수집 (1차: 무료 API)

| 수집기 | 필요한 환경변수 | 저장 테이블 |
| --- | --- | --- |
| FRED (미국 금리·물가·달러) | `FRED_API_KEY` | `observations` |
| EIA (유가·원유재고) | `EIA_API_KEY` | `observations` |
| 한국은행 ECOS (기준금리·환율·국고채) | `ECOS_API_KEY` | `observations` |
| Open DART (국내 공시) | `OPEN_DART_API_KEY` | `filings` |
| SEC EDGAR (미국 공시) | `SEC_CONTACT_EMAIL` | `filings` |

- 공통: `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `CRON_SECRET` (Vercel 환경변수에만 저장)
- DB 구조: `supabase/schema.sql`을 Supabase SQL Editor에서 실행
- 예약 실행: `vercel.json` → 매일 UTC 20시(한국 05시대) `/api/cron/collect`
- 수동 실행: Vercel → Settings → Cron Jobs → Run
- 상태 확인: 배포 주소의 `/api/status` (키 값은 노출하지 않고 설정 여부만 표시)
- 키가 없는 수집기는 건너뛰고(`skipped`), 일부 실패는 `partial`, 전체 실패는 `failed`로 `collector_runs`에 기록
