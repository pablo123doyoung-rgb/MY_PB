import { buildPerspectivePrompt, LENSES } from "@/lib/ai/perspective";
import { STOCKS } from "@/lib/mock/stocks";
import type { Briefing, BriefingSection, Impact, MarketView, Stance, ThoughtCard, ThoughtTopic } from "@/lib/types";
import { db } from "./db";
import { env } from "./env";
import { llmJson } from "./llm";
import { buildMacroFacts, loadObservations } from "./market-data";
import { loadKrMarket } from "./kr-data";
import { makeBad, scrubDeep } from "./verify";

/* ───────── 저장 형식 ───────── */

export interface StockNote {
  ticker: string;
  name: string;
  headline: string;
  detail: string;
  impact: Impact;
  watch: string;
}

export interface DailyContent {
  date: string;
  briefing: Briefing;
  marketView: MarketView;
  cards: ThoughtCard[];
  stockNotes: StockNote[];
  yesterdayCheck: { question: string; answer: string }[];
  /** 검증 결과 — 관리자 화면에서 확인 */
  review: { unverifiedNumbers: string[]; bannedPhrases: string[]; droppedCards: number; inputCounts: Record<string, number>; warnings: string[] };
  generatedAt: string;
  model: string;
}

/* ───────── 입력 수집 ───────── */

const KEY_FILING = /(단일판매|공급계약|잠정|실적|영업\(잠정\)|자기주식|자사주|유상증자|무상증자|최대주주|합병|분할|타법인주식|신규시설|투자판단|배당|소송|감자|전환사채|상장폐지|거래정지|조회공시)/;

export function kstToday() {
  return new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
}

async function gatherInputs(date: string) {
  const c = db();
  if (!c) throw new Error("Supabase 미설정");
  const obs = await loadObservations(420);
  const macro: Record<string, unknown>[] = buildMacroFacts(obs);
  // 국내 수급: 코스피 외국인 순매수(억원)·거래대금(억원)
  const kr = await loadKrMarket().catch(() => null);
  if (kr?.foreignNet) {
    macro.push({ id: "obs:KOSPI_FOREIGN", name: "코스피 외국인 순매수(억원)", date: kr.date, value: kr.foreignNet.last, sum5d: kr.foreignNet.sum5d, streakDays: kr.foreignNet.streak });
  }
  if (kr?.tradingValue) macro.push({ id: "obs:KOSPI_VALUE", name: "코스피 거래대금(억원)", date: kr.date, value: kr.tradingValue.last });
  if (kr) macro.push({ id: "obs:KOSPI_TREND", name: "코스피 등락률(%)", date: kr.date, d1: kr.kospi.chg1d, d5: kr.kospi.chg5d, d20: kr.kospi.chg20d });

  const since2d = new Date(Date.now() - 2 * 86_400_000).toISOString();
  const since36h = new Date(Date.now() - 36 * 3600_000).toISOString();

  const { data: filingRows } = await c
    .from("filings")
    .select("source,external_id,company,ticker,form,title,filed_at,meta")
    .gte("filed_at", since2d)
    .order("filed_at", { ascending: false })
    .limit(1000);
  // 우선순위: 관심종목 > 유가증권(코스피) > 코스닥 / 같은 등급 안에서는 최신순
  const watch = new Set(STOCKS.map((s) => s.ticker));
  const rank = (f: { ticker: string | null; meta: { corp_cls?: string } | null }) =>
    f.ticker && watch.has(f.ticker) ? 0 : f.meta?.corp_cls === "Y" ? 1 : 2;
  const filings = (filingRows ?? [])
    .filter((f) => f.source === "edgar" || KEY_FILING.test(f.title))
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, 50)
    .map((f, i) => ({ id: `filing:${i}`, src: f.source, company: f.company, ticker: f.ticker, title: f.title, date: String(f.filed_at).slice(0, 10) }));

  const { data: newsRows } = await c
    .from("news_items")
    .select("source,topic,title,published_at,lang")
    .gte("published_at", since36h)
    .order("published_at", { ascending: false })
    .limit(800);
  const perTopic = new Map<string, number>();
  const seenTitle = new Set<string>();
  const news = (newsRows ?? [])
    .filter((n) => {
      const key = n.title.toLowerCase().replace(/[^a-z0-9가-힣]/g, "").slice(0, 40);
      if (seenTitle.has(key)) return false;
      seenTitle.add(key);
      const k = n.topic ?? "etc";
      const cnt = perTopic.get(k) ?? 0;
      const cap = n.source === "fed" ? 15 : 30;
      if (cnt >= cap) return false;
      perTopic.set(k, cnt + 1);
      return true;
    })
    .map((n, i) => ({ id: `news:${i}`, topic: n.topic, headline: n.title, time: n.published_at, lang: n.lang }));

  // 어제(가장 최근 게시본)의 질문 — "어제의 질문, 오늘의 답"
  const { data: prev } = await c
    .from("briefings")
    .select("briefing_date,content")
    .lt("briefing_date", date)
    .eq("status", "published")
    .order("briefing_date", { ascending: false })
    .limit(1)
    .maybeSingle();
  const previousQuestions = ((prev?.content as DailyContent | undefined)?.cards ?? [])
    .filter((c) => c.question)
    .slice(0, 6)
    .map((c) => ({ date: prev?.briefing_date, signal: c.signal, question: c.question }));

  const watchlist = STOCKS.map((s) => ({ ticker: s.ticker, name: s.name, nameEn: s.nameEn, sector: s.sector, aliases: s.aliases }));

  return { macro, filings, news, previousQuestions, watchlist };
}

/* ───────── 프롬프트 ───────── */

const OUTPUT_SPEC = `반드시 아래 JSON 하나만 출력합니다.
{
  "marketView": {
    "stance": "very_positive|positive|neutral|negative|very_negative",
    "headline": "오늘 시장을 한 문장으로",
    "sentimentScore": 0~100 정수(50=중립),
    "sentimentLabel": "예: 경계 / 중립 / 낙관",
    "sentimentDescription": "왜 그렇게 보는지 한 문장",
    "upFactors": ["상승 요인 2~4개"], "downFactors": ["하락 요인 2~4개"],
    "shortTermOutlook": "1~2주 시각, 조건형으로",
    "cautions": ["주의할 점 1~3개"],
    "comment": "PB 코멘트 2문장",
    "confidence": "high|medium|low"
  },
  "briefing": {
    "title": "모닝브리핑 제목",
    "oneLiner": "한 줄 요약",
    "executiveSummary": ["3분 요약 3줄"],
    "framework": { "whatHappened": "", "why": "", "soWhat": "", "whatsNext": "" },
    "topIssues": [{ "title": "", "detail": "2~3문장", "impact": "positive|neutral|negative", "tickers": ["관심종목 코드만"], "sourceIds": ["입력 id"] }],
    "sections": [{ "key": "global|macro|rates_fx|corporate|sectors|schedule", "title": "", "paragraphs": ["문단"], "bullets": ["선택"] }],
    "watchSectors": [{ "name": "", "reason": "", "tickers": ["관심종목 코드만"] }],
    "risks": ["리스크 2~4개"], "upFactors": [""], "downFactors": [""],
    "aiView": { "stance": "very_positive|positive|neutral|negative|very_negative", "comment": "" }
  },
  "cards": [{
    "lens": "macro|corporate|theme",
    "topics": ["${Object.values(LENSES).flatMap((l) => l.topics).join("|")} 중에서"],
    "signal": "숫자를 포함한 사실 한 문장 (입력에 있는 숫자만)",
    "metric": { "label": "", "value": "", "change": "", "tone": "up|down|flat" },
    "chain": ["생각 1~3단계, 투자자 말투"],
    "question": "투자자가 스스로 던질 질문",
    "watch": "다음에 확인할 것",
    "krLink": { "note": "국내 연결고리", "tickers": ["관심종목 코드만"] },
    "durability": "noise|watch|trend",
    "impact": "positive|neutral|negative",
    "sourceIds": ["입력 id — 근거 없는 카드는 쓰지 말 것"]
  }],
  "stockNotes": [{ "ticker": "관심종목 코드", "headline": "오늘 이 종목의 이슈 한 줄", "detail": "왜 중요한지 + PB 관점(조건형) 2~3문장", "impact": "positive|neutral|negative", "watch": "확인할 것", "sourceIds": [""] }],
  "yesterdayCheck": [{ "question": "어제 던진 질문", "answer": "오늘 데이터로 본 답 (모르면 '아직 확인 필요')" }]
}`;

function buildSystem() {
  return `${buildPerspectivePrompt().replace("출력은 반드시 지정된 JSON 스키마(ThoughtCard[])만 반환합니다.", "")}
[이번 작업]
오늘의 모닝브리핑, 시장 관점, 생각의 흐름 카드(6~10장, 렌즈별 2개 이상), 관심종목 이슈 메모를 한 번에 작성합니다.
- 입력에 있는 숫자만 쓰고, 계산이 필요하면 입력에 주어진 change·yoy 값을 그대로 씁니다. 지수(코스피·S&P 등)와 개별 주가 숫자는 입력에 없으니 쓰지 않습니다.
- 지표의 date가 기준일보다 이틀 이상 앞서면(미국 지표는 발표가 하루 이틀 늦음) '12/1 기준'처럼 날짜를 함께 씁니다. 'prevDate 대비'를 '전거래일 대비'로 바꿔 쓰지 않습니다.
- 카드는 최소 6장, 세 렌즈(macro·corporate·theme)에 각각 2장 이상 씁니다. 실적·기업 렌즈는 공시(filing:*)와 기업 뉴스에서, 산업·테마 렌즈는 AI·반도체·전력 관련 헤드라인에서 찾습니다.
- 공시는 관심종목과 코스피 대형주 공시가 앞쪽에 있습니다. 소형주의 유상증자 같은 일상적인 공시는 시장 의미가 있을 때만 다룹니다.
- 뉴스는 헤드라인만 주어집니다. 헤드라인 문장을 옮기지 말고 사실을 자기 말로 요약하고, 헤드라인만으로 확실하지 않은 내용은 '보도에 따르면'처럼 조심스럽게 쓰거나 생략합니다.
- 언론사·매체·기관 이름을 출처처럼 나열하지 않습니다(연준·한국은행 같은 발표 주체는 사실의 일부로 언급 가능).
- stockNotes는 관심종목 중 오늘 공시나 뉴스가 실제로 있는 종목만 작성합니다(없으면 빈 배열). 매수·매도 지시가 아니라 조건형 관점으로 씁니다.
- 한국어로, 짧고 읽기 쉽게 씁니다.

${OUTPUT_SPEC}`;
}

/* ───────── 검증 ───────── */

const BANNED = ["무조건", "확실히 오", "확실한 수익", "수익 보장", "보장합니다", "사세요", "파세요", "매수하세요", "매도하세요", "지금 사", "지금 팔", "100% "];

function numbersIn(text: string): number[] {
  return (text.match(/[-+]?\d[\d,]*(?:\.\d+)?/g) ?? []).map((t) => Number(t.replace(/,/g, ""))).filter((n) => Number.isFinite(n));
}

function makeChecker(inputText: string) {
  const pool = numbersIn(inputText).map(Math.abs);
  return (text: string): string[] => {
    const bad: string[] = [];
    for (const raw of text.match(/[-+]?\d[\d,]*(?:\.\d+)?/g) ?? []) {
      const x = Math.abs(Number(raw.replace(/,/g, "")));
      if (!Number.isFinite(x)) continue;
      const isInt = Number.isInteger(x) && !raw.includes(".");
      if (isInt && (x <= 31 || (x >= 1990 && x <= 2100))) continue; // 날짜·개수·연도
      const tol = Math.max(0.011, x * 0.004);
      if (!pool.some((p) => Math.abs(p - x) <= tol || Math.abs(p * 100 - x) <= tol)) bad.push(raw);
    }
    return bad;
  };
}

const STANCES: Stance[] = ["very_positive", "positive", "neutral", "negative", "very_negative"];
const IMPACTS: Impact[] = ["positive", "neutral", "negative"];
const TOPICS = new Set<string>(Object.values(LENSES).flatMap((l) => l.topics));
const SECTION_KEYS = new Set(["global", "domestic", "macro", "rates_fx", "flows", "sectors", "corporate", "broker", "schedule", "factors", "ai_view"]);
const TICKERS = new Set(STOCKS.map((s) => s.ticker));

const str = (v: unknown, d = "") => (typeof v === "string" ? v.trim() : d);
const arr = (v: unknown) => (Array.isArray(v) ? v : []);
const strs = (v: unknown, max = 10) => arr(v).map((x) => str(x)).filter(Boolean).slice(0, max);
const pick = <T extends string>(v: unknown, allowed: readonly T[], d: T): T => (allowed.includes(v as T) ? (v as T) : d);
const tick = (v: unknown) => strs(v, 6).filter((t) => TICKERS.has(t));

/* ───────── 생성 ───────── */

type Raw = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export async function generateDaily(date = kstToday()): Promise<DailyContent> {
  const input = await gatherInputs(date);
  if (input.macro.length === 0) throw new Error("수집된 지표가 없습니다. 먼저 수집을 실행하세요.");

  const userPrompt = `기준일(한국 시간): ${date}
[매크로 지표] (id: obs:*)
${JSON.stringify(input.macro)}

[공시] (id: filing:*, src=dart 국내 / edgar 미국)
${JSON.stringify(input.filings)}

[뉴스·발표 헤드라인] (id: news:*, topic=fed_press·fed_speech는 연준 공식 발표)
${JSON.stringify(input.news)}

[어제 던진 질문]
${JSON.stringify(input.previousQuestions)}

[관심종목]
${JSON.stringify(input.watchlist)}`;

  // 기본 브리핑은 모닝 노트(Opus)의 보조 — 비용을 아끼려고 Haiku로. 실패하면 Gemini 무료 등급
  const llm = await llmJson<Raw>("main", buildSystem(), userPrompt, { model: process.env.BRIEF_MODEL?.trim() || "claude-haiku-5-5" });
  const fallbackNote = llm.fallback ?? "";
  if (fallbackNote) await notify(`[MY PB] ${fallbackNote}`);
  const { data: raw, model } = llm;
  const check = makeChecker(userPrompt);
  const unverified = new Set<string>();
  const banned = new Set<string>();
  const scan = (t: string) => {
    for (const b of check(t)) unverified.add(b);
    for (const p of BANNED) if (t.includes(p)) banned.add(p.trim());
  };

  /* 카드: 숫자 검증 실패 시 제외 */
  let dropped = 0;
  const cards: ThoughtCard[] = [];
  for (const [i, c] of arr(raw.cards).entries()) {
    const card = c as Raw;
    const signal = str(card.signal);
    const chain = strs(card.chain, 3);
    if (!signal || chain.length === 0) continue;
    const metric = card.metric && str(card.metric.value) ? { label: str(card.metric.label), value: str(card.metric.value), change: str(card.metric.change) || undefined, tone: pick(card.metric.tone, ["up", "down", "flat"] as const, "flat") } : undefined;
    const numText = [signal, metric?.value ?? "", metric?.change ?? ""].join(" ");
    if (check(numText).length) {
      dropped++;
      continue;
    }
    const all = [signal, ...chain, str(card.question), str(card.watch), str(card.krLink?.note)].join(" ");
    for (const p of BANNED) if (all.includes(p)) banned.add(p.trim());
    cards.push({
      id: `live-${date}-${i}`,
      date,
      lens: pick(card.lens, ["macro", "corporate", "theme"] as const, "macro"),
      topics: strs(card.topics, 4).filter((t) => TOPICS.has(t)) as ThoughtTopic[],
      signal,
      metric,
      chain,
      question: str(card.question) || undefined,
      watch: str(card.watch, "확인 필요"),
      krLink: card.krLink && str(card.krLink.note) ? { note: str(card.krLink.note), tickers: tick(card.krLink.tickers) } : undefined,
      durability: pick(card.durability, ["noise", "watch", "trend"] as const, "watch"),
      impact: pick(card.impact, IMPACTS, "neutral"),
      source: { label: "MY PB 해석", url: null, kind: "ai" },
      isExample: false,
    });
  }

  /* 브리핑 */
  const b = (raw.briefing ?? {}) as Raw;
  const fw = (b.framework ?? {}) as Raw;
  const sections: BriefingSection[] = arr(b.sections)
    .map((s: Raw) => ({
      key: (SECTION_KEYS.has(s.key) ? s.key : "macro") as BriefingSection["key"],
      title: str(s.title),
      titleEn: "",
      paragraphs: strs(s.paragraphs, 6),
      bullets: strs(s.bullets, 8),
    }))
    .filter((s) => s.title && (s.paragraphs.length || s.bullets.length));
  const now = new Date().toISOString();
  const briefing: Briefing = {
    id: `live-${date}`,
    date,
    type: "morning",
    title: str(b.title, `${date} 모닝브리핑`),
    oneLiner: str(b.oneLiner),
    createdAt: now,
    dataAsOf: now,
    sources: [],
    framework: { whatHappened: str(fw.whatHappened), why: str(fw.why), soWhat: str(fw.soWhat), whatsNext: str(fw.whatsNext) },
    executiveSummary: strs(b.executiveSummary, 5),
    topIssues: arr(b.topIssues)
      .map((t: Raw) => ({ title: str(t.title), detail: str(t.detail), impact: pick(t.impact, IMPACTS, "neutral"), tickers: tick(t.tickers) }))
      .filter((t) => t.title)
      .slice(0, 6),
    sections,
    watchSectors: arr(b.watchSectors)
      .map((w: Raw) => ({ name: str(w.name), reason: str(w.reason), tickers: tick(w.tickers) }))
      .filter((w) => w.name)
      .slice(0, 5),
    risks: strs(b.risks, 5),
    upFactors: strs(b.upFactors, 5),
    downFactors: strs(b.downFactors, 5),
    aiView: { stance: pick(b.aiView?.stance, STANCES, "neutral"), comment: str(b.aiView?.comment) },
    isDemo: false,
  };

  const mv = (raw.marketView ?? {}) as Raw;
  const score = Math.max(0, Math.min(100, Math.round(Number(mv.sentimentScore) || 50)));
  const marketView: MarketView = {
    stance: pick(mv.stance, STANCES, briefing.aiView.stance),
    headline: str(mv.headline, briefing.oneLiner),
    sentiment: { score, label: str(mv.sentimentLabel, "중립"), description: str(mv.sentimentDescription) },
    upFactors: strs(mv.upFactors, 5),
    downFactors: strs(mv.downFactors, 5),
    shortTermOutlook: str(mv.shortTermOutlook),
    cautions: strs(mv.cautions, 4),
    comment: str(mv.comment),
    confidence: pick(mv.confidence, ["high", "medium", "low"] as const, "medium"),
    asOf: now,
  };

  const stockNotes: StockNote[] = arr(raw.stockNotes)
    .map((n: Raw) => {
      const s = STOCKS.find((x) => x.ticker === str(n.ticker));
      return s ? { ticker: s.ticker, name: s.name, headline: str(n.headline), detail: str(n.detail), impact: pick(n.impact, IMPACTS, "neutral"), watch: str(n.watch) } : null;
    })
    .filter((n): n is StockNote => Boolean(n && n.headline));

  const yesterdayCheck = arr(raw.yesterdayCheck)
    .map((y: Raw) => ({ question: str(y.question), answer: str(y.answer) }))
    .filter((y) => y.question && y.answer)
    .slice(0, 6);

  // 입력에 없는 숫자가 든 문장은 지우고(문장 단위), 지운 문장은 검토 메모에 남김
  const removed: string[] = [];
  const badNum = makeBad(userPrompt);
  const cleanBriefing = scrubDeep(briefing, badNum, removed);
  const cleanView = scrubDeep(marketView, badNum, removed);
  const cleanNotes = scrubDeep(stockNotes, badNum, removed);
  const cleanCheck = scrubDeep(yesterdayCheck, badNum, removed);
  Object.assign(briefing, cleanBriefing);
  Object.assign(marketView, cleanView);
  stockNotes.splice(0, stockNotes.length, ...cleanNotes);
  yesterdayCheck.splice(0, yesterdayCheck.length, ...cleanCheck);
  for (const r of removed) unverified.add(`(삭제) ${r.slice(0, 80)}`);
  // 금지 표현이 든 문장도 지움 (대체 모델이 '무조건', '확실한 수익' 같은 표현을 쓰는 경우 대비)
  const hasBanned = (t: string) => BANNED.some((p) => t.includes(p));
  const removedBanned: string[] = [];
  Object.assign(briefing, scrubDeep(briefing, hasBanned, removedBanned));
  Object.assign(marketView, scrubDeep(marketView, hasBanned, removedBanned));
  stockNotes.splice(0, stockNotes.length, ...scrubDeep(stockNotes, hasBanned, removedBanned));
  yesterdayCheck.splice(0, yesterdayCheck.length, ...scrubDeep(yesterdayCheck, hasBanned, removedBanned));
  for (const r of removedBanned) unverified.add(`(삭제·표현) ${r.slice(0, 80)}`);
  const fullText = JSON.stringify({ briefing, marketView, stockNotes, yesterdayCheck });
  for (const p of BANNED) if (fullText.includes(p)) banned.add(p.trim());

  const warnings: string[] = [];
  if (fallbackNote) warnings.push(fallbackNote);
  if (/lite/.test(model)) warnings.push(`붐빔으로 경량 모델(${model})로 생성됐습니다. 품질이 아쉬우면 잠시 뒤 '다시 생성'을 눌러 보세요.`);
  if (cards.length < 6) warnings.push(`카드가 ${cards.length}장으로 목표(6장 이상)보다 적습니다.`);
  const lensCount = (l: string) => cards.filter((c) => c.lens === l).length;
  const thin = (["macro", "corporate", "theme"] as const).filter((l) => lensCount(l) === 0).map((l) => ({ macro: "매크로", corporate: "실적·기업", theme: "산업·테마" })[l]);
  if (thin.length) warnings.push(`카드가 없는 렌즈: ${thin.join(", ")}`);
  if (!briefing.executiveSummary.length || !briefing.framework.whatHappened) warnings.push("브리핑 요약이나 네 가지 질문이 비어 있습니다.");

  return {
    date,
    briefing,
    marketView,
    cards,
    stockNotes,
    yesterdayCheck,
    review: {
      unverifiedNumbers: [...unverified].slice(0, 30),
      bannedPhrases: [...banned],
      droppedCards: dropped,
      inputCounts: { macro: input.macro.length, filings: input.filings.length, news: input.news.length },
      warnings,
    },
    generatedAt: now,
    model,
  };
}

/** 생성 + 저장. 이미 게시된 날은 force 없이는 건드리지 않음 */
export async function generateAndSave(opts: { date?: string; force?: boolean } = {}) {
  const c = db();
  if (!c) throw new Error("Supabase 미설정");
  const date = opts.date ?? kstToday();
  const { data: existing } = await c.from("briefings").select("status,content").eq("briefing_date", date).maybeSingle();
  if (existing?.status === "published" && !opts.force) return { date, skipped: "이미 게시됨" as const };

  const generated = await generateDaily(date);
  // 같은 날 이미 만들어 둔 모닝 노트는 유지
  const prev = (existing?.content ?? {}) as { note?: unknown; noteReview?: unknown; podcast?: unknown };
  const content = { ...generated, ...(prev.note ? { note: prev.note, noteReview: prev.noteReview } : {}), ...(prev.podcast ? { podcast: prev.podcast } : {}) };
  const clean = content.review.unverifiedNumbers.filter((u) => !u.startsWith("(삭제")).length === 0 && content.review.bannedPhrases.length === 0 && content.review.warnings.length === 0;
  const autoPublish = process.env.AUTO_PUBLISH === "true" && clean;
  const nowIso = new Date().toISOString();
  const { error } = await c.from("briefings").upsert(
    {
      briefing_date: date,
      content,
      status: autoPublish || existing?.status === "published" ? "published" : "draft",
      model: content.model,
      revised_at: nowIso,
      ...(autoPublish ? { published_at: nowIso } : {}),
    },
    { onConflict: "briefing_date" },
  );
  if (error) throw new Error(`브리핑 저장 실패: ${error.message}`);

  await notify(
    autoPublish
      ? `[MY PB] ${date} 브리핑이 자동 게시됐습니다.`
      : `[MY PB] ${date} 브리핑 초안이 준비됐습니다.${clean ? "" : ` 확인 필요: 숫자 ${content.review.unverifiedNumbers.length}건, 표현 ${content.review.bannedPhrases.length}건.`} /admin 에서 확인 후 게시하세요.`,
  );
  return { date, status: autoPublish || existing?.status === "published" ? "published" : "draft", cards: content.cards.length, review: content.review };
}

export async function notify(text: string) {
  if (!env.telegramBot || !env.telegramChat) return;
  try {
    await fetch(`https://api.telegram.org/bot${env.telegramBot}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: env.telegramChat, text }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    /* 무시 */
  }
}

