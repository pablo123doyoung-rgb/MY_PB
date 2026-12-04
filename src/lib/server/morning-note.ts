/**
 * PB 모닝 노트 — MY PB의 메인 콘텐츠.
 *
 * 3단계로 만든다.
 *  1) 데이터 묶음: 매크로·국내 수급·발표 일정·뉴스 헤드라인·주요 기사 코멘트·공시·실적·섹터 판단·어제 노트
 *  2) 초안 (수석 전략가): 이슈별 What → Why → So what → 대응 → 반대 시나리오 → 확인 지표, 오늘의 전략·아이디어·리스크
 *  3) 데스크 검토 (리서치센터장): 근거 없는 주장·뻔한 말·약한 so what·모순·누락을 찾아 고쳐 쓴 최종본
 * 그다음 숫자 검증(입력에 없는 숫자가 든 문장은 삭제)과 금지 표현 검사를 거쳐 저장한다.
 */
import { buildPerspectivePrompt } from "@/lib/ai/perspective";
import { KR_SECTORS, KR_UNIVERSE, universeByTicker } from "@/lib/kr-universe";
import { claudeConfigured, claudeJson, type ClaudeUsage } from "./claude";
import { db } from "./db";
import { generateJson } from "./gemini";
import { kstToday, notify } from "./generate";
import { loadFinancials, loadKrMarket } from "./kr-data";
import { buildMacroFacts, loadObservations } from "./market-data";
import { makeBad, scrubDeep } from "./verify";

/* ═══════════ 타입 ═══════════ */

export type Dir = "positive" | "negative" | "mixed";
export interface NoteIssue {
  id: string;
  title: string;
  category: string;
  importance: 1 | 2 | 3;
  whatHappened: string;
  why: string;
  soWhat: {
    market: string;
    sectors: { name: string; direction: Dir; why: string }[];
    stocks: { ticker: string; name: string; direction: Dir; why: string }[];
  };
  action: { holders: string; newMoney: string; watchers: string };
  counterView: string;
  watch: string[];
  horizon: string;
  durability: "noise" | "watch" | "trend";
  conviction: "high" | "medium" | "low";
}
export interface MorningNote {
  date: string;
  title: string;
  oneLiner: string;
  marketCall: {
    stance: "very_positive" | "positive" | "neutral" | "negative" | "very_negative";
    confidence: "high" | "medium" | "low";
    headline: string;
    summary: string;
    kospiBias: string;
    keyLevels: string[];
  };
  issues: NoteIssue[];
  strategy: {
    summary: string;
    overweight: { sector: string; why: string }[];
    underweight: { sector: string; why: string }[];
    cash: string;
    tactics: string[];
  };
  ideas: { ticker: string; name: string; style: string; thesis: string; condition: string; risk: string; horizon: string }[];
  risks: { risk: string; trigger: string; response: string }[];
  calendar: { when: string; event: string; why: string }[];
  review: { call: string; outcome: string; verdict: "적중" | "빗나감" | "진행 중"; lesson: string }[];
  closing: string;
  generatedAt: string;
  model: string;
}
export interface NoteReview {
  removedSentences: string[];
  bannedPhrases: string[];
  editorNotes: string[];
  inputCounts: Record<string, number>;
  usage: Record<string, ClaudeUsage | undefined>;
  stages: string[];
}

/* ═══════════ 1) 데이터 묶음 ═══════════ */

export const KEY_FILING = /(단일판매|공급계약|잠정|영업\(잠정\)|자기주식|자사주|유상증자|무상증자|최대주주|합병|분할|타법인주식|신규시설|투자판단|배당|소송|감자|전환사채|거래정지|조회공시)/;

async function gather(date: string) {
  const c = db();
  if (!c) throw new Error("Supabase 미설정");
  const since30h = new Date(Date.now() - 30 * 3600_000).toISOString();
  const since2d = new Date(Date.now() - 2 * 86_400_000).toISOString();
  const today = `${date}T00:00:00+09:00`;

  const [obs, kr, newsRes, picksRes, filingsRes, sectorRes, prevRes, calRes] = await Promise.all([
    loadObservations(420),
    loadKrMarket().catch(() => null),
    c.from("news_items").select("source,topic,title,published_at,lang").gte("published_at", since30h).order("published_at", { ascending: false }).limit(1000),
    c.from("news_picks").select("headline,comment,impact,importance,category,tickers,published_at").gte("picked_at", since30h).order("picked_at", { ascending: false }).limit(60),
    c.from("filings").select("source,company,ticker,title,filed_at,meta").gte("filed_at", since2d).order("filed_at", { ascending: false }).limit(1500),
    c.from("stock_verdicts").select("ticker,action,reason,created_at").like("ticker", "SECTOR:%").lt("created_at", today).order("created_at", { ascending: false }).limit(200),
    c.from("briefings").select("briefing_date,content").lt("briefing_date", date).order("briefing_date", { ascending: false }).limit(1).maybeSingle(),
    c.from("observations").select("series_id,observed_on,meta").eq("source", "fred_cal").gte("observed_on", date).lte("observed_on", shift(date, 8)).order("observed_on", { ascending: true }).limit(100),
  ]);

  const macro: Record<string, unknown>[] = buildMacroFacts(obs);
  const market = kr
    ? {
        id: "kr:market",
        date: kr.date,
        kospi: kr.kospi,
        kosdaq: kr.kosdaq,
        foreignNet억원: kr.foreignNet,
        tradingValue억원: kr.tradingValue?.last ?? null,
        kospi30d: kr.series.kospi.map((p) => [p.d.slice(5), Math.round(p.v)]),
      }
    : null;

  // 뉴스: 제목 중복 제거, 주제별 상한
  const seen = new Set<string>();
  const perTopic = new Map<string, number>();
  const news = (newsRes.data ?? [])
    .filter((n) => {
      const k = n.title.toLowerCase().replace(/[^a-z0-9가-힣]/g, "").slice(0, 50);
      if (seen.has(k)) return false;
      seen.add(k);
      const t = n.topic ?? "etc";
      const cnt = perTopic.get(t) ?? 0;
      if (cnt >= (n.source === "fed" ? 10 : 35)) return false;
      perTopic.set(t, cnt + 1);
      return true;
    })
    .slice(0, 180)
    .map((n, i) => ({ id: `news:${i}`, t: String(n.published_at).slice(5, 16), topic: n.topic, h: n.title }));

  const picks = (picksRes.data ?? []).slice(0, 30).map((p, i) => ({ id: `pick:${i}`, h: p.headline, comment: p.comment, impact: p.impact, tickers: p.tickers }));

  const uni = new Set(KR_UNIVERSE.map((s) => s.ticker));
  const filings = (filingsRes.data ?? [])
    .filter((f) => f.source === "edgar" || KEY_FILING.test(f.title))
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, 45)
    .map((f, i) => ({ id: `filing:${i}`, company: f.company, ticker: f.ticker, title: f.title, date: String(f.filed_at).slice(0, 10) }));
  function rank(f: { ticker: string | null; meta: unknown }) {
    const cls = (f.meta as { corp_cls?: string } | null)?.corp_cls;
    return f.ticker && uni.has(f.ticker) ? 0 : cls === "Y" ? 1 : 2;
  }

  // 섹터별 직전 판단 (최근 것 하나씩)
  const sectorPrev = new Map<string, { position: string; headline: string; date: string }>();
  for (const r of sectorRes.data ?? []) {
    const s = r.ticker.slice(7);
    if (!sectorPrev.has(s)) sectorPrev.set(s, { position: r.action, headline: r.reason, date: String(r.created_at).slice(0, 10) });
  }

  // 실적 요약 (유니버스 전체, 억원·%)
  const fins = await loadFinancials(KR_UNIVERSE.map((s) => s.ticker));
  const fin = KR_UNIVERSE.map((s) => {
    const f = fins.get(s.ticker);
    return f
      ? { t: s.ticker, n: s.name, sec: s.sector, p: f.period, revYoY: f.revenueYoY, opQ: f.opQ, opYoY: f.opYoY, opM: f.opMargin, opCumYoY: f.opCumYoY, debt: f.debtRatio }
      : { t: s.ticker, n: s.name, sec: s.sector };
  });

  const prevContent = prevRes.data?.content as { note?: MorningNote; briefing?: { title?: string; oneLiner?: string } } | undefined;
  const prevNote = prevContent?.note
    ? {
        date: prevRes.data?.briefing_date,
        marketCall: prevContent.note.marketCall,
        issues: prevContent.note.issues.map((i) => ({ title: i.title, soWhat: i.soWhat.market, watch: i.watch })),
        ideas: prevContent.note.ideas.map((i) => ({ ticker: i.ticker, name: i.name, condition: i.condition })),
        strategy: prevContent.note.strategy.summary,
      }
    : prevContent?.briefing
      ? { date: prevRes.data?.briefing_date, briefing: { title: prevContent.briefing.title, oneLiner: prevContent.briefing.oneLiner } }
      : null;

  const calendar = (calRes.data ?? []).map((r) => ({ date: r.observed_on, event: (r.meta as { name?: string })?.name }));

  return {
    macro,
    market,
    news,
    picks,
    filings,
    sectors: [...sectorPrev.entries()].map(([sector, v]) => ({ sector, ...v })),
    fin,
    prevNote,
    calendar,
  };
}

function shift(date: string, days: number) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

/* ═══════════ 2) 프롬프트 ═══════════ */

const NOTE_SCHEMA = `{
  "title": "오늘 노트 제목 (핵심을 담은 한 문장, 25자 안팎)",
  "oneLiner": "고객에게 보내는 첫 문장. 오늘 시장을 한 문장으로",
  "marketCall": {
    "stance": "very_positive|positive|neutral|negative|very_negative",
    "confidence": "high|medium|low",
    "headline": "오늘 국내 증시를 보는 PB의 결론 한 줄",
    "summary": "왜 그렇게 보는지 3~4문장. 간밤 → 국내 연결 → 오늘 장의 핵심 변수 순서",
    "kospiBias": "오늘·이번 주 코스피 흐름에 대한 조건형 시각 (예: '외국인 순매수가 이어지면 ~, 반대로 ~이면 ~')",
    "keyLevels": ["판단이 바뀌는 기준선 2~4개 (입력에 있는 숫자 기준, 예: '미 10년물 5.0%', '원·달러 1,350원')"]
  },
  "issues": [{
    "id": "i1",
    "title": "이슈 제목 (무슨 일인지 바로 알게)",
    "category": "매크로|실적·기업|산업·테마|정책|수급",
    "importance": 3,
    "whatHappened": "사실 2~3문장. 숫자·날짜 포함, 입력 id에 있는 것만",
    "why": "왜 일어났는지 — 원인과 메커니즘 2~3문장",
    "soWhat": {
      "market": "국내 시장 전체에 주는 의미 2문장 (방향·강도·기간)",
      "sectors": [{ "name": "섹터명", "direction": "positive|negative|mixed", "why": "한 문장" }],
      "stocks": [{ "ticker": "유니버스 종목 코드", "name": "종목명", "direction": "positive|negative|mixed", "why": "한 문장" }]
    },
    "action": {
      "holders": "이미 관련 종목을 가진 고객에게: 구체적 대응 (조건형)",
      "newMoney": "새로 들어가려는 고객에게: 진입 조건·방식 (분할·확인 후 등)",
      "watchers": "관망하는 고객에게: 무엇을 보고 언제 움직일지"
    },
    "counterView": "이 해석이 틀릴 수 있는 시나리오와 그때의 신호",
    "watch": ["다음에 확인할 지표·이벤트 (기준선 포함) 2~3개"],
    "horizon": "단기(1~5일)|중기(1~3개월)|장기(3개월+)",
    "durability": "noise|watch|trend",
    "conviction": "high|medium|low",
    "evidence": ["근거 입력 id 2개 이상"]
  }],
  "strategy": {
    "summary": "오늘의 포트폴리오 전략 2~3문장",
    "overweight": [{ "sector": "섹터명", "why": "한 문장" }],
    "underweight": [{ "sector": "섹터명", "why": "한 문장" }],
    "cash": "현금·채권 비중에 대한 시각 한두 문장 (금리 수준과 비교)",
    "tactics": ["오늘 장에서 쓸 실전 대응 3~4개 (예: 장 초반 갭 상승 시 추격보다 ~ 확인)"]
  },
  "ideas": [{
    "ticker": "유니버스 종목 코드",
    "name": "종목명",
    "style": "실적 모멘텀|눌림목|턴어라운드|방어|수혜 연결 중 하나",
    "thesis": "왜 지금 이 종목인지 2문장 (실적 숫자와 오늘 이슈 연결)",
    "condition": "어떤 조건이 확인되면 접근하는지",
    "risk": "이 아이디어가 틀리는 경우",
    "horizon": "단기|중기"
  }],
  "risks": [{ "risk": "오늘·이번 주 리스크", "trigger": "현실화 신호(기준선)", "response": "그때의 대응" }],
  "calendar": [{ "when": "MM/DD 또는 '오늘 밤'", "event": "일정", "why": "국내 시장에 왜 중요한지 한 문장" }],
  "review": [{ "call": "어제 노트의 판단", "outcome": "오늘 데이터로 본 결과", "verdict": "적중|빗나감|진행 중", "lesson": "배운 점·수정할 점 한 문장" }],
  "closing": "PB가 고객에게 건네는 마무리 한두 문장 (오늘 꼭 기억할 것)"
}`;

const BANNED = ["무조건", "확실히 오", "확실한 수익", "수익 보장", "보장합니다", "사세요", "파세요", "매수하세요", "매도하세요", "지금 사", "지금 팔", "100% ", "목표주가", "목표가"];

function systemPrompt() {
  return `${buildPerspectivePrompt().replace("출력은 반드시 지정된 JSON 스키마(ThoughtCard[])만 반환합니다.", "")}
[역할]
당신은 국내 대형 증권사 WM센터의 수석 PB이자 투자전략가입니다. 매일 아침 7시 반, 고액 자산가 고객에게 보내는 '모닝 노트'를 씁니다.
고객은 바쁘고, 뉴스는 이미 봤습니다. 고객이 원하는 것은 뉴스 요약이 아니라 "그래서 내 계좌에 무슨 의미이고, 오늘 무엇을 해야 하는가"입니다.
증권사 리서치의 평범한 데일리보다 한 단계 깊고, 더 솔직하고, 더 실행 가능해야 합니다.

[좋은 노트의 기준]
1. 선별: 입력 중 국내 투자자의 돈에 실제로 영향을 주는 이슈 4~6개만 고른다. 영향이 큰 순서로 정렬한다. 화제성보다 파급력.
2. 메커니즘: '왜'는 원인과 전달 경로로 설명한다 (예: 유가 → 기대인플레 → 미 금리 → 원·달러 → 외국인 수급 → 대형 성장주).
3. So what은 구체적으로: 섹터와 종목(유니버스 안에서)을 이름으로 짚고, 방향·강도·기간을 말한다. "변동성에 유의", "관망이 필요" 같은 빈말은 근거와 조건 없이는 쓰지 않는다.
4. 승자와 패자, 돈의 이동: 같은 이슈에서 이익을 보는 쪽과 손해를 보는 쪽을 나눈다.
5. 대응은 고객 상황별로: 보유자 / 신규 자금 / 관망자. 조건형으로 쓰고 기준선을 준다 ("~을 넘으면", "~이 확인되면").
6. 반대 시나리오: 내 해석이 틀릴 때의 신호를 반드시 적는다. 확신도(conviction)를 솔직하게 매긴다.
7. 연속성: 어제 노트가 있으면 무엇이 달라졌는지 말하고, review에 어제 판단을 오늘 데이터로 냉정하게 채점한다 (틀렸으면 틀렸다고).
8. 숫자: 입력에 있는 숫자만 쓴다. 지표 날짜가 기준일보다 앞서면 '12/2 기준'처럼 날짜를 붙인다. 계산이 필요하면 입력의 change·chg 값을 그대로 쓴다. 금액은 1조원 이상이면 '6.9조원'처럼 조 단위로 쓴다.
9. 뉴스는 헤드라인만 주어진다. topic이 kr_로 시작하는 것은 국내 경제·증권 매체 기사로, 국내 종목·업종 이슈와 '한국은행 일별 데이터 이후의 장 흐름'(예: 그다음 거래일 급락·급등)을 파악하는 1차 재료다. 데이터 날짜 이후의 장 흐름은 이 헤드라인으로 보완하되 숫자는 헤드라인에 있는 것만 쓴다. 헤드라인에서 확실하지 않은 내용은 '보도에 따르면'으로 조심스럽게 쓰거나 쓰지 않는다. 언론사 이름을 출처처럼 나열하지 않는다.
10. 아이디어(ideas)는 유니버스 종목만, 실적 숫자(fin)와 오늘 이슈가 함께 뒷받침될 때만 3~5개. 목표주가는 쓰지 않는다.
11. 문체: 한국어, 존댓말, 짧은 문장. 전문용어는 처음 나올 때 쉬운 말을 괄호로 덧붙인다. 한 필드에 같은 말을 반복하지 않는다.
12. 고객이 읽는 글이다. 본문에 입력 id(news:3, pick:1, obs:us10y, i2 같은 것)나 '입력', '입력 데이터', '데이터에 없다' 같은 작업 용어를 절대 쓰지 않는다. 확인되지 않은 것은 '아직 확인되지 않았습니다'라고 쓰거나 아예 쓰지 않는다. 다른 이슈를 가리킬 때는 이슈 이름으로 말한다.
13. 주말·휴장일 아침이면 '오늘 장' 대신 '다음 거래일(월요일)'을 기준으로 쓴다.

[컴플라이언스]
- 특정 개인의 상황을 전제한 매수·매도 지시("사세요/파세요"), 수익 보장, 단정 표현은 금지. 대신 "비중 확대 관점", "분할 접근", "~ 확인 후 대응"처럼 조건과 근거를 붙인다.
- 섹터 이름은 가능하면 다음 중에서 고른다: ${KR_SECTORS.join(", ")}.`;
}

function packInputs(date: string, g: Awaited<ReturnType<typeof gather>>) {
  return `[입력 데이터 — 기준일(한국 시간) ${date}]

[국내 시장 (한국은행 일별, kr:market)] 지수 등락률은 %, 외국인 순매수·거래대금은 억원
${JSON.stringify(g.market)}

[매크로 지표 (obs:*)] change=직전 관측 대비, change1w·change1m=1주·1달 변화, high3m·low3m=3개월 고저
${JSON.stringify(g.macro)}

[이번 주 미국 주요 경제지표 발표 일정 (미국 날짜)]
${JSON.stringify(g.calendar)}

[주요 기사와 기존 PB 코멘트 (pick:*)]
${JSON.stringify(g.picks)}

[뉴스·발표 헤드라인 (news:*) — 최근 30시간, t=MM-DD HH:mm UTC]
${JSON.stringify(g.news)}

[공시 (filing:*) — 유니버스·코스피 대형주 우선]
${JSON.stringify(g.filings)}

[유니버스 종목 최근 분기 실적 (fin) — opQ 억원, revYoY·opYoY·opCumYoY %, opM 영업이익률 %, debt 부채비율 %]
${JSON.stringify(g.fin)}

[섹터별 직전 PB 판단]
${JSON.stringify(g.sectors)}

[어제 노트]
${JSON.stringify(g.prevNote)}`;
}

/* ═══════════ 정리 ═══════════ */

type Raw = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const s = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const arr = (v: unknown): Raw[] => (Array.isArray(v) ? v : []);
const strs = (v: unknown, n: number) => (Array.isArray(v) ? v.map(s).filter(Boolean).slice(0, n) : []);
const one = <T extends string>(v: unknown, ok: readonly T[], d: T): T => (ok.includes(v as T) ? (v as T) : d);
const DIRS = ["positive", "negative", "mixed"] as const;

function normalize(raw: Raw, date: string, model: string): MorningNote {
  const mc = (raw.marketCall ?? {}) as Raw;
  const st = (raw.strategy ?? {}) as Raw;
  return {
    date,
    title: s(raw.title) || `${date} 모닝 노트`,
    oneLiner: s(raw.oneLiner),
    marketCall: {
      stance: one(mc.stance, ["very_positive", "positive", "neutral", "negative", "very_negative"] as const, "neutral"),
      confidence: one(mc.confidence, ["high", "medium", "low"] as const, "medium"),
      headline: s(mc.headline),
      summary: s(mc.summary),
      kospiBias: s(mc.kospiBias),
      keyLevels: strs(mc.keyLevels, 4),
    },
    issues: arr(raw.issues)
      .map((i, k) => {
        const sw = (i.soWhat ?? {}) as Raw;
        const ac = (i.action ?? {}) as Raw;
        return {
          id: s(i.id) || `i${k + 1}`,
          title: s(i.title),
          category: s(i.category) || "매크로",
          importance: ([1, 2, 3].includes(Number(i.importance)) ? Number(i.importance) : 2) as 1 | 2 | 3,
          whatHappened: s(i.whatHappened),
          why: s(i.why),
          soWhat: {
            market: s(sw.market),
            sectors: arr(sw.sectors)
              .map((x) => ({ name: s(x.name), direction: one(x.direction, DIRS, "mixed"), why: s(x.why) }))
              .filter((x) => x.name)
              .slice(0, 5),
            stocks: arr(sw.stocks)
              .map((x) => {
                const u = universeByTicker.get(s(x.ticker));
                return u ? { ticker: u.ticker, name: u.name, direction: one(x.direction, DIRS, "mixed"), why: s(x.why) } : null;
              })
              .filter((x): x is NonNullable<typeof x> => Boolean(x))
              .slice(0, 5),
          },
          action: { holders: s(ac.holders), newMoney: s(ac.newMoney), watchers: s(ac.watchers) },
          counterView: s(i.counterView),
          watch: strs(i.watch, 3),
          horizon: s(i.horizon) || "단기(1~5일)",
          durability: one(i.durability, ["noise", "watch", "trend"] as const, "watch"),
          conviction: one(i.conviction, ["high", "medium", "low"] as const, "medium"),
        };
      })
      .filter((i) => i.title && i.whatHappened)
      .slice(0, 7),
    strategy: {
      summary: s(st.summary),
      overweight: arr(st.overweight).map((x) => ({ sector: s(x.sector), why: s(x.why) })).filter((x) => x.sector).slice(0, 4),
      underweight: arr(st.underweight).map((x) => ({ sector: s(x.sector), why: s(x.why) })).filter((x) => x.sector).slice(0, 4),
      cash: s(st.cash),
      tactics: strs(st.tactics, 5),
    },
    ideas: arr(raw.ideas)
      .map((x) => {
        const u = universeByTicker.get(s(x.ticker));
        return u ? { ticker: u.ticker, name: u.name, style: s(x.style), thesis: s(x.thesis), condition: s(x.condition), risk: s(x.risk), horizon: s(x.horizon) || "단기" } : null;
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x && x.thesis))
      .slice(0, 5),
    risks: arr(raw.risks).map((x) => ({ risk: s(x.risk), trigger: s(x.trigger), response: s(x.response) })).filter((x) => x.risk).slice(0, 5),
    calendar: arr(raw.calendar).map((x) => ({ when: s(x.when), event: s(x.event), why: s(x.why) })).filter((x) => x.event).slice(0, 6),
    review: arr(raw.review)
      .map((x) => ({ call: s(x.call), outcome: s(x.outcome), verdict: one(x.verdict, ["적중", "빗나감", "진행 중"] as const, "진행 중"), lesson: s(x.lesson) }))
      .filter((x) => x.call && x.outcome)
      .slice(0, 4),
    closing: s(raw.closing),
    generatedAt: new Date().toISOString(),
    model,
  };
}

/** 고객에게 보이면 안 되는 작업 용어·id 흔적 정리 */
function dejargon<T>(v: T): T {
  const fix = (t: string) =>
    t
      .replace(/\s*\((?:근거[:：]?\s*)?(?:(?:news|pick|filing|obs|kr):[\w.:-]+[,\s]*)+\)/g, "")
      .replace(/(?:news|pick|filing|obs):[\w.-]+/g, "")
      .replace(/\bi\d\b\s*(?:의|이슈)?\s*/g, "")
      .replace(/입력(?:\s*데이터)?에(?:는)?\s*없어\s*(?:확인이\s*필요합니다|채점할 수 없습니다)/g, "아직 확인되지 않았습니다")
      .replace(/입력(?:\s*데이터)?에(?:는)?\s*없어/g, "아직 확인되지 않아")
      .replace(/입력(?:\s*데이터)?에(?:는)?\s*없(?:습니다|다)/g, "아직 확인되지 않았습니다")
      .replace(/입력(?:\s*데이터)?(?:상|에서|의)\s*/g, "")
      .replace(/\s{2,}/g, " ")
      .trim();
  const walk = (x: unknown, key = ""): unknown => {
    if (typeof x === "string") return ["ticker", "id", "date", "model"].includes(key) ? x : fix(x);
    if (Array.isArray(x)) return x.map((y) => walk(y, key));
    if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, y]) => [k, walk(y, k)]));
    return x;
  };
  return walk(v) as T;
}

/* ═══════════ 실행 ═══════════ */

const NOTE_MODEL = () => process.env.NOTE_MODEL?.trim() || "claude-opus-5-5";

export async function buildMorningNote(date = kstToday()): Promise<{ note: MorningNote; review: NoteReview }> {
  const g = await gather(date);
  if (!g.macro.length) throw new Error("수집된 지표가 없습니다. 먼저 수집을 실행하세요.");
  const context = packInputs(date, g);
  const system = systemPrompt();
  const usage: NoteReview["usage"] = {};
  const stages: string[] = [];
  let raw: Raw;
  let model = NOTE_MODEL();
  const editorNotes: string[] = [];

  if (claudeConfigured()) {
    // 2) 초안
    const draft = await claudeJson<Raw>(
      system,
      `${date} 아침 모닝 노트를 작성하세요. 위 [입력 데이터]만 근거로 씁니다.
issues는 4~6개, 각 이슈의 evidence에는 근거 입력 id를 2개 이상 넣습니다.
review는 어제 노트가 있을 때만 씁니다(없으면 빈 배열). calendar는 이번 주 일정과 오늘 국내 일정 중 시장에 중요한 것만.

출력 JSON 형식:
${NOTE_SCHEMA}`,
      { model, maxTokens: 40_000, timeoutMs: 600_000, cachedContext: context },
    );
    usage.draft = draft.usage;
    stages.push(`초안 ${draft.model}`);

    // 3) 데스크 검토 + 고쳐 쓰기 (입력 데이터는 캐시에서 다시 읽음)
    try {
      const edit = await claudeJson<{ final: Raw; editorNotes?: string[] }>(
        system,
        `당신은 이제 리서치센터장으로서 아래 초안을 데스크 검토합니다. [입력 데이터]와 하나하나 대조하세요.

[검토 기준]
1. 사실: 입력에 없는 숫자·사실·인과 단정이 있으면 고치거나 지운다. 지표 날짜 표기가 틀리면 고친다.
2. 선별: 더 중요한 입력 이슈가 빠졌으면 넣고, 파급력이 약한 이슈는 빼거나 합친다. 순서는 파급력 순.
3. 깊이: '왜'가 메커니즘 없이 현상만 반복하면 다시 쓴다. so what이 섹터·종목·방향 없이 일반론이면 구체화한다.
4. 실행 가능성: 대응(holders·newMoney·watchers)이 조건·기준선 없이 '관망', '유의'로 끝나면 구체적인 행동과 조건으로 고친다.
5. 일관성: marketCall·strategy·ideas·이슈별 대응이 서로 모순되지 않게 맞춘다 (예: 반도체 비중 확대인데 아이디어는 반도체 회피).
6. 반론: counterView가 형식적이면, 실제로 가장 그럴듯한 반대 시나리오로 바꾼다. conviction은 근거의 양에 맞게 조정한다.
7. 컴플라이언스: 지시형 매매 표현·수익 보장·목표주가를 없앤다.
8. 가독성: 고객이 5분 안에 읽도록 군더더기를 줄이고, 첫 문장만 읽어도 결론을 알게 한다.

[초안]
${JSON.stringify(draft.data)}

출력: { "final": (초안과 같은 JSON 형식의 최종본), "editorNotes": ["무엇을 왜 고쳤는지 3~8개, 짧게"] }`,
        { model, maxTokens: 48_000, timeoutMs: 720_000, cachedContext: context },
      );
      usage.edit = edit.usage;
      raw = edit.data.final ?? draft.data;
      editorNotes.push(...strs(edit.data.editorNotes, 10));
      stages.push(`데스크 검토 ${edit.model}`);
    } catch (e) {
      raw = draft.data;
      editorNotes.push(`데스크 검토 실패로 초안을 사용: ${(e as Error).message.slice(0, 160)}`);
    }
  } else {
    const r = await generateJson<Raw>(`${system}\n\n${context}`, `${date} 아침 모닝 노트를 작성하세요. 출력 JSON 형식:\n${NOTE_SCHEMA}`);
    raw = r.data;
    model = r.model;
    stages.push(`Gemini ${r.model}`);
  }

  // 4) 정리 + 숫자 검증(문장 단위 삭제) + 금지 표현
  const removed: string[] = [];
  const bad = makeBad(context);
  let note = normalize(raw, date, model);
  note = scrubDeep(note, bad, removed);
  note = dejargon(note);
  note.issues = note.issues.filter((i) => i.title && i.whatHappened);
  const text = JSON.stringify(note);
  const banned = BANNED.filter((b) => text.includes(b)).map((b) => b.trim());

  return {
    note,
    review: {
      removedSentences: removed.slice(0, 40),
      bannedPhrases: banned,
      editorNotes,
      inputCounts: { macro: g.macro.length, news: g.news.length, picks: g.picks.length, filings: g.filings.length, calendar: g.calendar.length, fin: g.fin.filter((f) => "p" in f).length },
      usage,
      stages,
    },
  };
}

/** 오늘 행(briefings)에 노트를 합쳐 저장. publish=true면 게시 상태로 */
export async function saveMorningNote(date: string, note: MorningNote, review: NoteReview, publish: boolean) {
  const c = db()!;
  const { data: row } = await c.from("briefings").select("content,status").eq("briefing_date", date).maybeSingle();
  const content = { ...((row?.content as Record<string, unknown>) ?? { date }), note, noteReview: review };
  const nowIso = new Date().toISOString();
  const { error } = await c.from("briefings").upsert(
    {
      briefing_date: date,
      content,
      status: publish ? "published" : (row?.status ?? "draft"),
      model: note.model,
      revised_at: nowIso,
      ...(publish ? { published_at: nowIso } : {}),
    },
    { onConflict: "briefing_date" },
  );
  if (error) throw new Error(`노트 저장 실패: ${error.message}`);
}

export async function runMorningNote(opts: { date?: string; publish?: boolean } = {}) {
  const date = opts.date ?? kstToday();
  const { note, review } = await buildMorningNote(date);
  const ok = note.issues.length >= 3 && review.bannedPhrases.length === 0 && Boolean(note.marketCall.headline);
  const publish = (opts.publish ?? process.env.NOTE_AUTO_PUBLISH !== "false") && ok;
  await saveMorningNote(date, note, review, publish);
  await notify(
    publish
      ? `[MY PB] ${date} 모닝 노트 발행\n${note.title}\n${note.oneLiner}`
      : `[MY PB] ${date} 모닝 노트 초안 (확인 필요: 이슈 ${note.issues.length}개, 금지표현 ${review.bannedPhrases.length}건) /admin`,
  );
  return { date, published: publish, issues: note.issues.length, ideas: note.ideas.length, removed: review.removedSentences.length, stages: review.stages, usage: review.usage };
}
