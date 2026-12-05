import { KR_SECTORS, type UniverseStock } from "@/lib/kr-universe";
import { db } from "./db";
import { notify } from "./generate";
import { loadFinancials, loadKrMarket, loadUniverse, type FinSummary } from "./kr-data";
import { claudeBatch, claudeConfigured, usageCost } from "./claude";
import { llmJson } from "./llm";
import { KEY_FILING } from "./morning-note";
import { savePbLatest, type PbLatest } from "./pb-latest";
import { buildMacroFacts, loadObservations } from "./market-data";

/**
 * 매일 아침: 섹터별로 묶어 종목마다 PB 포지션(비중 확대 관점 / 보유·관망 / 비중 축소 관점)과 근거를 만든다.
 * 재료: DART 분기 재무, 최근 공시, AI가 고른 뉴스·PB 코멘트, 국내 지수·수급, 매크로 지표 (모두 공개 데이터).
 * 개인 모드 시세(KIS)는 공개 판단에 섞지 않는다.
 */

export type Position = "accumulate" | "hold" | "reduce";
export const POSITION_LABEL: Record<Position, string> = { accumulate: "비중확대", hold: "중립", reduce: "비중축소" };

export interface StockPB {
  date: string;
  ticker: string;
  name: string;
  sector: string;
  position: Position;
  headline: string;
  reasons: { kind: string; text: string }[];
  risks: string[];
  checkpoints: string[];
  invalidation: string;
  confidence: "high" | "medium" | "low";
  fin: FinSummary | null;
  model: string;
}

export interface SectorPB {
  date: string;
  sector: string;
  position: Position;
  headline: string;
  comment: string;
  drivers: string[];
  risks: string[];
  leaders: string[];
  model: string;
}

type Raw = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const strs = (v: unknown, n: number) => (Array.isArray(v) ? v.map(str).filter(Boolean).slice(0, n) : []);
const pos = (v: unknown): Position => (v === "accumulate" || v === "reduce" ? v : "hold");
export const BANNED = ["매수 관점", "매도 관점", "매수 권", "매도 권", "무조건", "수익 보장", "보장합니다", "사세요", "파세요", "매수하세요", "매도하세요", "지금 사", "지금 팔", "목표주가"];

const SYSTEM = `당신은 개인투자자를 위한 PB "MY PB"의 섹터 담당 애널리스트입니다.
한 섹터의 종목들을 같은 기준으로 비교해, 오늘 아침 기준 PB 포지션과 근거를 씁니다.

[포지션]
- accumulate(비중 확대 관점): 실적·수주 흐름이 좋아지고, 매크로·업황 바람도 우호적이며, 뚜렷한 악재가 없을 때
- hold(보유·관망): 좋고 나쁜 신호가 섞였거나, 확인할 이벤트를 기다려야 할 때 (근거가 약하면 기본값)
- reduce(비중 축소 관점): 실적 악화가 숫자로 확인되거나, 증자·규제·소송 같은 구조적 악재가 생겼을 때
- 한 섹터 안에서도 종목별로 다르게 판단합니다. 같은 섹터라는 이유로 모두 같은 포지션을 주지 않습니다.

[근거 쓰는 법]
- reasons는 2~4개. kind는 실적 / 공시 / 뉴스 / 매크로 / 수급 중 하나. 실적 근거에는 입력의 재무 숫자(%)를 인용하고, 금액은 1조원(=10,000억원) 이상이면 "195.3조원"처럼 조 단위 소수 첫째 자리로, 그 미만은 "8,450억원"처럼 씁니다. 숫자를 너무 많이 나열하지 말고 판단에 중요한 2~3개만 고릅니다.
- 입력에 없는 숫자(주가, 목표가, PER 등)는 쓰지 않습니다. 재무가 없으면 실적 근거를 쓰지 않습니다.
- 뉴스는 이미 요약된 PB 코멘트이므로 사실을 과장하지 않습니다.
- 국내기사제목은 최근 3일 국내 경제·증권 매체 기사 제목입니다. 제목을 그대로 옮기지 말고, 제목에서 확실한 사실만 '~라는 보도'처럼 자기 말로 씁니다. 언론사 이름은 쓰지 않습니다. 시황 나열형 기사(오늘의 특징주 등)는 근거로 쓰지 않습니다.
- [오늘 모닝 노트]가 있으면 하우스 뷰로 존중합니다. 노트가 이 섹터·종목에 준 방향과 다르게 판단하려면 그 이유를 reasons에 분명히 씁니다. 노트의 이슈가 이 종목에 닿으면 kind "매크로" 또는 "뉴스"로 연결해서 씁니다.
- risks 1~2개, checkpoints 1~2개(다음에 확인할 지표·이벤트), invalidation 한 문장(이 판단이 틀리는 조건).
- headline은 30자 안팎 한 줄 결론. 매수·매도 지시, 단정, 수익 보장 표현 금지. 조건형으로 씁니다.
- confidence: 근거가 숫자와 사건으로 받쳐지면 high, 일부만이면 medium, 재료가 거의 없으면 low.

[섹터]
- sector.position은 섹터 전체에 대한 관점, headline 한 줄, comment 2~3문장(업황·매크로·돈의 흐름), drivers 2~3개, risks 1~2개, leaders(이 섹터에서 지금 가장 주목할 종목 코드 1~3개).

[출력: JSON 하나]
{ "sector": { "position": "accumulate|hold|reduce", "headline": "", "comment": "", "drivers": [""], "risks": [""], "leaders": ["종목코드"] },
  "stocks": [ { "ticker": "", "position": "accumulate|hold|reduce", "headline": "", "reasons": [{ "kind": "실적|공시|뉴스|매크로|수급", "text": "" }], "risks": [""], "checkpoints": [""], "invalidation": "", "confidence": "high|medium|low" } ] }`;

function numbersIn(text: string) {
  return (text.match(/[-+]?\d[\d,]*(?:\.\d+)?/g) ?? []).map((t) => Math.abs(Number(t.replace(/,/g, "")))).filter(Number.isFinite);
}
export function checker(input: string) {
  const pool = numbersIn(input);
  return (text: string) => {
    // "1조 2,345억" / "100조" 처럼 조 단위로 쓴 금액은 억원으로 바꿔서 확인 (입력 재무는 억원)
    let t = text.replace(/(\d[\d,]*(?:\.\d+)?)\s*조\s*(\d[\d,]*)\s*억/g, (_, a: string, b: string) => {
      const eok = Number(a.replace(/,/g, "")) * 10_000 + Number(b.replace(/,/g, ""));
      return `${eok}억`;
    });
    const joBad = [...t.matchAll(/(\d[\d,]*(?:\.\d+)?)\s*조/g)].some((m) => {
      const eok = Number(m[1].replace(/,/g, "")) * 10_000;
      return !pool.some((p) => Math.abs(p - eok) <= Math.max(5_000, eok * 0.05)); // 반올림한 조 단위는 넉넉히
    });
    if (joBad) return true;
    t = t.replace(/(\d[\d,]*(?:\.\d+)?)\s*조/g, "");
    return (t.match(/[-+]?\d[\d,]*(?:\.\d+)?/g) ?? []).some((raw) => {
      const x = Math.abs(Number(raw.replace(/,/g, "")));
      if (!Number.isFinite(x)) return false;
      if (Number.isInteger(x) && !raw.includes(".") && (x <= 31 || (x >= 1990 && x <= 2100))) return false;
      const tol = Math.max(0.11, x * 0.006);
      return !pool.some((p) => Math.abs(p - x) <= tol);
    });
  };
}

export function kstToday() {
  return new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
}

async function sectorInputs(stocks: UniverseStock[], fins: Map<string, FinSummary>) {
  const c = db()!;
  const tickers = stocks.map((s) => s.ticker);
  const [{ data: filings }, { data: picks }, { data: krNews }] = await Promise.all([
    c.from("filings").select("ticker,title,filed_at").in("ticker", tickers).gte("filed_at", new Date(Date.now() - 14 * 86_400_000).toISOString()).order("filed_at", { ascending: false }).limit(200),
    c.from("news_picks").select("headline,comment,tickers,impact,picked_at").gte("picked_at", new Date(Date.now() - 3 * 86_400_000).toISOString()).order("picked_at", { ascending: false }).limit(150),
    c.from("news_items").select("title,published_at,meta").eq("source", "kr_rss").gte("published_at", new Date(Date.now() - 3 * 86_400_000).toISOString()).order("published_at", { ascending: false }).limit(2000),
  ]);
  // 종목명이 제목에 들어간 국내 기사 (짧은 이름은 앞뒤가 글자가 아닐 때만)
  const mentions = (name: string) => {
    const esc = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = name.length <= 3 ? new RegExp(`(^|[^가-힣A-Za-z0-9])${esc}([^가-힣A-Za-z0-9]|$)`) : new RegExp(esc);
    return (krNews ?? []).filter((n) => re.test(n.title)).slice(0, 5).map((n) => `${String(n.published_at).slice(5, 10)} ${n.title}`);
  };
  const names = stocks.map((s) => s.name);
  const relevant = (picks ?? []).filter((p) => (p.tickers as string[]).some((t) => tickers.includes(t)) || names.some((n) => p.headline.includes(n)));
  return stocks.map((s) => ({
    ticker: s.ticker,
    name: s.name,
    fin: fins.get(s.ticker) ?? null,
    filings: (filings ?? []).filter((f) => f.ticker === s.ticker).slice(0, 6).map((f) => `${String(f.filed_at).slice(0, 10)} ${f.title}`),
    news: relevant.filter((p) => (p.tickers as string[]).includes(s.ticker) || p.headline.includes(s.name)).slice(0, 4).map((p) => `${p.headline} — ${p.comment}`),
    headlines: mentions(s.name),
  }));
}

export async function runStockPB(
  opts: {
    sectors?: string[];
    skipDone?: boolean;
    budgetMs?: number;
    concurrency?: number;
    /** true면 재료 변화와 상관없이 모든 섹터를 다시 판단 */
    all?: boolean;
    /** Batch API(50% 할인)로 돌린다 — 아침 GitHub 작업용 */
    batch?: boolean;
    batchWaitMs?: number;
    /** 어떤 섹터를 다시 볼지만 계산하고 AI는 부르지 않음 */
    dryRun?: boolean;
  } = {},
) {
  const startedAt = Date.now();
  const c = db();
  if (!c) throw new Error("Supabase 미설정");
  const date = kstToday();
  const universe = await loadUniverse();
  const fins = await loadFinancials(universe.map((s) => s.ticker));
  const market = await loadKrMarket();
  const macro = buildMacroFacts(await loadObservations(60)).filter((f) => ["obs:usdkrw", "obs:us10y", "obs:kr3y", "obs:wti", "obs:us2s10s", "obs:bokrate", "obs:fedfunds"].includes(String(f.id)));
  // 오늘 모닝 노트 (하우스 뷰) — 있으면 섹터 판단에 연결
  const { data: noteRow } = await c.from("briefings").select("content").eq("briefing_date", date).maybeSingle();
  const note = (noteRow?.content as { note?: import("./morning-note").MorningNote } | undefined)?.note ?? null;
  const noteFor = (sector: string, tickers: string[]) => {
    if (!note) return "없음";
    const hit = (t: string) => t.includes(sector) || sector.split("·").some((w) => w.length > 1 && t.includes(w));
    const issues = note.issues
      .filter((i) => i.soWhat.sectors.some((x) => hit(x.name)) || i.soWhat.stocks.some((x) => tickers.includes(x.ticker)))
      .map((i) => ({
        이슈: i.title,
        섹터영향: i.soWhat.sectors.filter((x) => hit(x.name)),
        종목영향: i.soWhat.stocks.filter((x) => tickers.includes(x.ticker)),
        시장의미: i.soWhat.market,
      }));
    return JSON.stringify({
      시장결론: note.marketCall.headline,
      비중확대: note.strategy.overweight.filter((x) => hit(x.sector)),
      비중축소: note.strategy.underweight.filter((x) => hit(x.sector)),
      관련이슈: issues,
      아이디어: note.ideas.filter((x) => tickers.includes(x.ticker)).map((x) => ({ 종목: x.name, 논리: x.thesis, 조건: x.condition })),
    });
  };
  const { data: sectorPicks } = await c.from("news_picks").select("headline,comment,category").gte("picked_at", new Date(Date.now() - 2 * 86_400_000).toISOString()).order("picked_at", { ascending: false }).limit(40);

  // 직전 포지션 (변화 표시용)
  const { data: prevRows } = await c.from("stock_verdicts").select("ticker,action,created_at").lt("created_at", `${date}T00:00:00+09:00`).gte("created_at", new Date(Date.now() - 10 * 86_400_000).toISOString()).order("created_at", { ascending: false }).limit(2000);
  const prevOf = new Map<string, string>();
  for (const r of prevRows ?? []) if (!prevOf.has(r.ticker)) prevOf.set(r.ticker, r.action);

  const results = {
    mode: "sync",
    sectors: 0,
    stocks: 0,
    failed: [] as string[],
    skipped: [] as string[],
    model: "",
    picked: {} as Record<string, string>,
    kept: [] as string[],
    costUsd: 0,
  };
  let sectors = (opts.sectors?.length ? opts.sectors : KR_SECTORS).filter((s) => universe.some((u) => u.sector === s));
  if (!opts.sectors?.length && !opts.all) {
    // 비용 절약: 새 재료가 있는 섹터만 다시 판단하고, 나머지는 직전 판단을 그대로 둔다
    const picks = await pickChanged(sectors, universe, note);
    results.picked = Object.fromEntries(picks);
    results.kept = sectors.filter((s) => !picks.has(s));
    sectors = sectors.filter((s) => picks.has(s));
  }
  if (opts.skipDone) {
    // 오늘 이미 판단한 섹터는 건너뜀 (GitHub 작업과 Vercel 예비 작업이 겹쳐도 중복 호출 없음)
    const { data: done } = await c.from("stock_verdicts").select("ticker").like("ticker", "SECTOR:%").gte("created_at", `${date}T00:00:00+09:00`);
    const doneSet = new Set((done ?? []).map((r) => r.ticker.slice(7)));
    sectors = sectors.filter((s) => !doneSet.has(s));
  }
  if (opts.dryRun || sectors.length === 0) return results;

  const pbModel = process.env.STOCK_PB_MODEL?.trim() || "claude-sonnet-5-5";

  const buildUser = async (sector: string) => {
    const stocks = universe.filter((u) => u.sector === sector);
    const items = await sectorInputs(stocks, fins);
    return `기준일: ${date}
[섹터] ${sector}

[국내 시장 — 한국은행 일별]
${JSON.stringify(market ? { date: market.date, kospi: market.kospi, kosdaq: market.kosdaq, foreignNet억원: market.foreignNet } : "없음")}

[매크로]
${JSON.stringify(macro)}

[오늘 모닝 노트 — 이 섹터 관련 하우스 뷰]
${noteFor(sector, stocks.map((x) => x.ticker))}

[시장 전체 주요 뉴스 PB 코멘트 — 최근 이틀]
${(sectorPicks ?? []).slice(0, 20).map((p) => `- ${p.headline} — ${p.comment}`).join("\n")}

[종목별 재료] (재무 금액 단위: 억원, YoY는 전년 같은 분기 대비 %)
${JSON.stringify(items.map(({ ticker, name, fin, filings, news, headlines }) => ({ ticker, name, 재무: fin, 최근공시: filings, 관련뉴스: news, 국내기사제목: headlines })))}`;
  };

  const save = async (sector: string, user: string, raw: Raw, model: string) => {
    const stocks = universe.filter((u) => u.sector === sector);
    results.model = model;
    const bad = checker(user);
    const now = new Date().toISOString();

    const rows: Record<string, unknown>[] = [];
    for (const st of Array.isArray(raw.stocks) ? raw.stocks : []) {
      const meta = stocks.find((s) => s.ticker === str(st.ticker));
      if (!meta) continue;
      const reasons = (Array.isArray(st.reasons) ? st.reasons : [])
        .map((r: Raw) => ({ kind: str(r.kind) || "근거", text: str(r.text) }))
        .filter((r: { text: string }) => r.text && !bad(r.text))
        .slice(0, 4);
      // 입력에 없는 숫자가 든 한 줄 요약은 근거 첫 줄로 대신
      const headline = str(st.headline) && !bad(str(st.headline)) ? str(st.headline) : (reasons[0]?.text ?? "");
      const all = [headline, ...reasons.map((r: { text: string }) => r.text), ...strs(st.risks, 2), str(st.invalidation)].join(" ");
      if (!headline || reasons.length === 0 || BANNED.some((b) => all.includes(b))) continue;
      const p: StockPB = {
        date,
        ticker: meta.ticker,
        name: meta.name,
        sector,
        position: pos(st.position),
        headline,
        reasons,
        risks: strs(st.risks, 2).filter((x) => !bad(x)),
        checkpoints: strs(st.checkpoints, 2).filter((x) => !bad(x)),
        invalidation: bad(str(st.invalidation)) ? "" : str(st.invalidation),
        confidence: st.confidence === "high" || st.confidence === "low" ? st.confidence : "medium",
        fin: fins.get(meta.ticker) ?? null,
        model,
      };
      rows.push({ ticker: p.ticker, action: p.position, previous: prevOf.get(p.ticker) ?? null, reason: p.headline, invalidation: p.invalidation || null, detail: p, created_at: now });
    }

    const sec = (raw.sector ?? {}) as Raw;
    if (str(sec.headline) && !bad(str(sec.headline))) {
      const sentences = str(sec.comment).split(/(?<=[.다요])\s+/).filter((x) => x && !bad(x));
      const sp: SectorPB = {
        date,
        sector,
        position: pos(sec.position),
        headline: str(sec.headline),
        comment: sentences.join(" "),
        drivers: strs(sec.drivers, 3).filter((x) => !bad(x)),
        risks: strs(sec.risks, 2).filter((x) => !bad(x)),
        leaders: strs(sec.leaders, 3).filter((t) => stocks.some((s) => s.ticker === t)),
        model,
      };
      if (!BANNED.some((b) => `${sp.headline} ${sp.comment}`.includes(b))) {
        rows.push({ ticker: `SECTOR:${sector}`, action: sp.position, previous: prevOf.get(`SECTOR:${sector}`) ?? null, reason: sp.headline, invalidation: null, detail: sp, created_at: now });
        results.sectors++;
      }
    }

    // 같은 날 다시 돌리면 덮어쓰기
    const tickers = rows.map((r) => r.ticker as string);
    if (tickers.length) {
      await c.from("stock_verdicts").delete().in("ticker", tickers).gte("created_at", `${date}T00:00:00+09:00`);
      const { error } = await c.from("stock_verdicts").insert(rows);
      if (error) throw new Error(error.message);
      await savePbLatest(
        rows.map((r) => {
          const d = r.detail as StockPB & SectorPB;
          const isSec = (r.ticker as string).startsWith("SECTOR:");
          return {
            ticker: r.ticker as string,
            name: isSec ? sector : d.name,
            sector,
            market: isSec ? "SECTOR" : "KR",
            position: r.action as PbLatest["position"],
            previous: (r.previous as string | null) ?? null,
            headline: r.reason as string,
            confidence: d.confidence,
            date,
            tier: "core",
          } satisfies PbLatest;
        }),
      ).catch(() => 0);
    }
    results.stocks += rows.filter((r) => !(r.ticker as string).startsWith("SECTOR:")).length;
  };

  let rest = [...sectors];

  // 1) 배치(50% 할인): 아침 작업은 급하지 않으니 할인 요금으로
  if (opts.batch && claudeConfigured() && pbModel.startsWith("claude")) {
    results.mode = "batch";
    try {
      const users = new Map<string, string>();
      for (const s of rest) users.set(s, await buildUser(s));
      const ids = rest.map((s, i) => [`s${i}`, s] as const);
      const out = await claudeBatch<Raw>(
        ids.map(([id, s]) => ({ id, system: SYSTEM, user: users.get(s)!, model: pbModel, maxTokens: 24_000 })),
        { maxWaitMs: opts.batchWaitMs ?? 40 * 60_000, log: (m) => console.log(m) },
      );
      results.mode = `batch(${out.status})`;
      const left: string[] = [];
      for (const [id, s] of ids) {
        const r = out.results.get(id);
        results.costUsd += usageCost(pbModel, r?.usage, true);
        if (r?.data) {
          try {
            await save(s, users.get(s)!, r.data, pbModel);
          } catch (e) {
            results.failed.push(`${s}: ${(e as Error).message.slice(0, 120)}`);
          }
        } else left.push(s);
      }
      rest = left;
    } catch (e) {
      results.failed.push(`배치: ${(e as Error).message.slice(0, 160)}`);
    }
  }

  // 2) 남은 섹터(배치 미완료·실패, 또는 일반 실행)는 바로 호출
  const queue = [...rest];
  const worker = async () => {
    for (let sector = queue.shift(); sector; sector = queue.shift()) {
      if (opts.budgetMs && Date.now() - startedAt > opts.budgetMs) {
        results.skipped.push(sector);
        continue;
      }
      try {
        const user = await buildUser(sector);
        const { data: raw, model } = await llmJson<Raw>("fast", SYSTEM, user, { maxTokens: 24_000, model: pbModel });
        await save(sector, user, raw, model);
      } catch (e) {
        results.failed.push(`${sector}: ${(e as Error).message.slice(0, 120)}`);
      }
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, opts.concurrency ?? 3) }, worker));
  results.costUsd = Math.round(results.costUsd * 100) / 100;
  if (results.failed.length) await notify(`[MY PB] 종목 PB 생성 일부 실패 (${results.failed.length}개): ${results.failed.slice(0, 3).join(" / ")}`);
  return results;
}

/**
 * 다시 판단할 섹터 고르기 — 이유를 함께 돌려준다.
 *  · 오늘 모닝 노트가 이 섹터·종목을 직접 다룸
 *  · 최근 이틀 안에 주요 공시(실적·계약·증자·자사주 등)
 *  · 최근 하루 안에 AI가 고른 주요 기사에 종목이 등장, 또는 국내 기사 제목에 2건 이상 등장
 *  · 마지막 판단이 3일 넘게 지남
 */
async function pickChanged(sectors: string[], universe: UniverseStock[], note: import("./morning-note").MorningNote | null) {
  const c = db()!;
  const h = (n: number) => new Date(Date.now() - n * 3600_000).toISOString();
  const [{ data: filings }, { data: picks }, { data: kr }, { data: recent }] = await Promise.all([
    c.from("filings").select("ticker,title").gte("filed_at", h(40)).limit(3000),
    c.from("news_picks").select("headline,tickers").gte("picked_at", h(26)).limit(300),
    c.from("news_items").select("title").eq("source", "kr_rss").gte("published_at", h(26)).limit(3000),
    c.from("stock_verdicts").select("ticker,detail,created_at").like("ticker", "SECTOR:%").gte("created_at", h(72)).order("created_at", { ascending: false }).limit(500),
  ]);
  const fresh = new Set((recent ?? []).map((r) => r.ticker.slice(7)));
  // 크레딧 부족 등으로 Gemini가 대신 쓴 섹터는 Claude로 다시 쓴다
  const latestModel = new Map<string, string>();
  for (const r of recent ?? []) if (!latestModel.has(r.ticker.slice(7))) latestModel.set(r.ticker.slice(7), String((r.detail as { model?: string } | null)?.model ?? ""));
  const out = new Map<string, string>();
  for (const sector of sectors) {
    const stocks = universe.filter((u) => u.sector === sector);
    const tickers = stocks.map((s) => s.ticker);
    const reasons: string[] = [];
    if (note) {
      const hit = (t: string) => t.includes(sector) || sector.split("·").some((w) => w.length > 1 && t.includes(w));
      const byNote =
        note.issues.some((i) => i.soWhat.sectors.some((x) => hit(x.name)) || i.soWhat.stocks.some((x) => tickers.includes(x.ticker))) ||
        note.strategy.overweight.some((x) => hit(x.sector)) ||
        note.strategy.underweight.some((x) => hit(x.sector)) ||
        note.ideas.some((x) => tickers.includes(x.ticker));
      if (byNote) reasons.push("모닝 노트");
    }
    const keyFilings = (filings ?? []).filter((f) => tickers.includes(f.ticker) && KEY_FILING.test(f.title));
    if (keyFilings.length) reasons.push(`공시 ${keyFilings.length}`);
    const pickHits = (picks ?? []).filter((p) => (p.tickers as string[]).some((t) => tickers.includes(t)) || stocks.some((s) => p.headline.includes(s.name)));
    if (pickHits.length) reasons.push(`주요기사 ${pickHits.length}`);
    const krHits = (kr ?? []).filter((n) =>
      stocks.some((s) => {
        const esc = s.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        return (s.name.length <= 3 ? new RegExp(`(^|[^가-힣A-Za-z0-9])${esc}([^가-힣A-Za-z0-9]|$)`) : new RegExp(esc)).test(n.title);
      }),
    ).length;
    if (krHits >= 2) reasons.push(`국내기사 ${krHits}`);
    if (!fresh.has(sector)) reasons.push("3일 경과");
    else if (!latestModel.get(sector)?.startsWith("claude")) reasons.push("대체 모델 작성분 교체");
    if (reasons.length) out.set(sector, reasons.join(", "));
  }
  return out;
}
