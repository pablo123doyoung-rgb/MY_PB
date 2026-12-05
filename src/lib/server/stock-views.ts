import { KR_SECTORS, universeByTicker } from "@/lib/kr-universe";
import { US_ETFS, US_STOCKS, type GlobalItem } from "@/lib/global-universe";
import { claudeBatch, claudeConfigured, usageCost } from "./claude";
import { db } from "./db";
import { notify } from "./generate";
import { loadFinancials, type FinSummary } from "./kr-data";
import { llmJson } from "./llm";
import { buildMacroFacts, loadObservations } from "./market-data";
import { KEY_FILING, type MorningNote } from "./morning-note";
import { loadPbLatest, savePbLatest, type PbLatest } from "./pb-latest";
import { BANNED, checker, kstToday, POSITION_LABEL, type Position } from "./stock-pb";

/**
 * 핵심 126종목 밖의 종목·ETF 투자의견 (코스피 전 종목, 나스닥100, 국내·미국 ETF).
 * 종목 하나씩 짧게 판단하고, 저렴한 모델 + Batch API(50% 할인)로 돌린다.
 * 새 재료(공시·기사·노트 언급)가 있거나 7일이 지난 종목만 다시 쓴다.
 */

type Raw = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const strs = (v: unknown, n: number) => (Array.isArray(v) ? v.map(str).filter(Boolean).slice(0, n) : []);
const pos = (v: unknown): Position => (v === "accumulate" || v === "reduce" ? v : "hold");

interface Item {
  ticker: string;
  name: string;
  sector: string;
  market: "KOSPI" | "NASDAQ" | "ETF" | "US_ETF";
  desc?: string;
  usFin?: Record<string, unknown> | null;
}

const SYSTEM = `당신은 개인투자자를 위한 무료 PB 서비스 "MY PB"의 애널리스트입니다.
종목(또는 ETF) 하나에 대해 오늘 아침 기준 투자의견과 근거를 짧고 정확하게 씁니다.

[투자의견]
- accumulate(비중확대): 실적·업황·매크로가 우호적이고 뚜렷한 악재가 없을 때
- hold(중립): 신호가 섞였거나 재료가 부족할 때 (근거가 약하면 기본값)
- reduce(비중축소): 실적 악화가 숫자로 확인되거나 증자·규제·소송 같은 구조적 악재가 있을 때
- ETF는 따라가는 자산·섹터에 대한 하우스 뷰(아래 [오늘의 하우스 뷰])를 기준으로 판단합니다. 레버리지·인버스 ETF는 단기 매매용이라는 점을 risks에 적습니다.

[쓰는 법]
- reasons 2~3개. kind는 실적 / 공시 / 뉴스 / 매크로 / 수급 / 구성 중 하나.
- 입력에 없는 숫자(주가, 목표가, PER, 수익률 등)는 절대 쓰지 않습니다. 재무가 없으면 실적 근거를 쓰지 않습니다.
- 국내 금액은 1조원 이상이면 "12.3조원", 그 미만은 "8,450억원". 미국 재무는 입력에 적힌 표기($35.1B 등)를 그대로 씁니다.
- 기사 제목은 그대로 옮기지 말고 확실한 사실만 '~라는 보도'처럼 씁니다. 언론사 이름은 쓰지 않습니다.
- headline은 30자 안팎 한 줄 결론. 매수·매도 지시, 단정, 수익 보장 표현 금지. "매수/매도"라는 단어 대신 "비중확대/비중축소"를 씁니다.
- risks 1~2개, checkpoints 1~2개(다음에 확인할 지표·이벤트), invalidation 한 문장(이 의견이 틀리는 조건).
- confidence: 숫자와 사건으로 받쳐지면 high, 일부만이면 medium, 재료가 거의 없으면 low.
- "입력", "자료가 없어", "데이터가 주어지지" 같은 작성 과정 이야기는 쓰지 않습니다. 재료가 부족하면 confidence를 low로 두고, risks에는 투자 관점의 위험만 씁니다.

[출력: JSON 하나]
{ "position": "accumulate|hold|reduce", "headline": "", "reasons": [{ "kind": "", "text": "" }], "risks": [""], "checkpoints": [""], "invalidation": "", "confidence": "high|medium|low" }`;

const usd = (m: unknown) => {
  const v = typeof m === "number" ? m : null;
  if (v === null) return null;
  return Math.abs(v) >= 1000 ? `$${(v / 1000).toFixed(1)}B` : `$${v.toFixed(0)}M`;
};
const pctTxt = (v: unknown) => (typeof v === "number" ? `${v > 0 ? "+" : ""}${v}%` : null);

/** 화면용 미국 재무 요약 (FinSummary 모양, 금액 단위: 백만 달러) */
export function usFinSummary(m: Record<string, unknown> | null | undefined): (FinSummary & { currency: "USD" }) | null {
  if (!m) return null;
  const n = (k: string) => (typeof m[k] === "number" ? (m[k] as number) : null);
  return {
    currency: "USD",
    period: String(m.period ?? ""),
    basis: "SEC 공시",
    revenueQ: n("revenueQ"),
    revenueYoY: n("revenueYoY"),
    opQ: n("opQ"),
    opYoY: n("opYoY"),
    opMargin: n("opMargin"),
    netQ: n("netQ"),
    revenueCum: null,
    opCum: null,
    opCumYoY: null,
    debtRatio: null,
    equity: null,
  };
}

async function pageAll<T>(fn: (from: number, to: number) => PromiseLike<{ data: T[] | null }>, max = 8000) {
  const out: T[] = [];
  for (let from = 0; from < max; from += 1000) {
    const { data } = await fn(from, from + 999);
    out.push(...(data ?? []));
    if ((data ?? []).length < 1000) break;
  }
  return out;
}

async function loadItems(): Promise<Item[]> {
  const c = db()!;
  const today = kstToday();
  const since = new Date(Date.now() - 14 * 86_400_000).toISOString().slice(0, 10);
  const listing = await pageAll<{ series_id: string; meta: Raw; observed_on: string }>((a, b) =>
    c.from("observations").select("series_id,meta,observed_on").eq("source", "kr_listing").gte("observed_on", since).order("observed_on", { ascending: false }).range(a, b),
  );
  const etf = await pageAll<{ series_id: string; meta: Raw; observed_on: string }>((a, b) =>
    c.from("observations").select("series_id,meta,observed_on").eq("source", "kr_etf").gte("observed_on", since).order("observed_on", { ascending: false }).range(a, b),
  );
  // 미국 분기 실적은 분기마다 바뀌므로 한 번 받아 두면 120일 동안 사용 (SEC 차단으로 못 받는 날 대비)
  const secSince = new Date(Date.now() - 120 * 86_400_000).toISOString().slice(0, 10);
  const sec = await pageAll<{ series_id: string; meta: Raw }>((a, b) =>
    c.from("observations").select("series_id,meta").eq("source", "sec_fin").gte("observed_on", secSince).order("observed_on", { ascending: false }).range(a, b),
  );
  const seen = new Set<string>();
  const items: Item[] = [];
  for (const r of listing) {
    if (seen.has(r.series_id)) continue;
    seen.add(r.series_id);
    const m = r.meta;
    if (m.core || m.common || universeByTicker.has(r.series_id)) continue; // 핵심 종목·우선주 제외
    items.push({ ticker: r.series_id, name: m.name, sector: m.sector, market: "KOSPI" });
  }
  // 국내 ETF는 순자산 상위 150개만 의견 (나머지는 검색·연결 섹터 의견만)
  const etfLatest = new Map<string, Raw>();
  for (const r of etf) if (!etfLatest.has(r.series_id)) etfLatest.set(r.series_id, r.meta);
  [...etfLatest.entries()]
    .sort((a, b) => (Number(b[1].aumEok) || 0) - (Number(a[1].aumEok) || 0))
    .slice(0, 150)
    .forEach(([t, m]) => items.push({ ticker: t, name: m.name, sector: m.sector, market: "ETF", desc: m.index ? `기초지수: ${m.index}` : undefined }));
  const secMap = new Map<string, Raw>();
  for (const r of sec) if (!secMap.has(r.series_id)) secMap.set(r.series_id, r.meta);
  for (const s of US_STOCKS) items.push({ ticker: s.ticker, name: `${s.name}(${s.nameEn})`, sector: s.sector, market: "NASDAQ", usFin: secMap.get(s.ticker) ?? null });
  for (const s of US_ETFS) items.push({ ticker: s.ticker, name: `${s.name}(${s.nameEn})`, sector: s.sector, market: "US_ETF", desc: s.desc });
  void today;
  return items;
}

/** 하우스 뷰(모든 요청이 똑같이 쓰는 부분) — 시스템 프롬프트 뒤에 붙여 캐시 */
async function houseView() {
  const c = db()!;
  const date = kstToday();
  const { data: noteRow } = await c.from("briefings").select("content").eq("briefing_date", date).maybeSingle();
  const note = (noteRow?.content as { note?: MorningNote } | undefined)?.note ?? null;
  const sectors = await loadPbLatest((x) => x.market === "SECTOR");
  const macro = buildMacroFacts(await loadObservations(60)).filter((f) =>
    ["obs:usdkrw", "obs:us10y", "obs:kr3y", "obs:wti", "obs:us2s10s", "obs:bokrate", "obs:fedfunds", "obs:kospi", "obs:us10yreal"].includes(String(f.id)),
  );
  const text = `[오늘의 하우스 뷰 — ${date}]
${note ? `시장 판단: ${note.marketCall.stance} · ${note.marketCall.headline}
비중확대 섹터: ${note.strategy.overweight.map((x) => `${x.sector}(${x.why})`).join(" / ") || "없음"}
비중축소 섹터: ${note.strategy.underweight.map((x) => `${x.sector}(${x.why})`).join(" / ") || "없음"}
오늘의 핵심 이슈: ${note.issues.map((i) => `${i.title} → ${i.soWhat.market}`).join(" / ")}` : "오늘 노트 없음"}
국내 섹터 투자의견: ${sectors.map((s) => `${s.sector}=${POSITION_LABEL[s.position]}(${s.headline})`).join(" / ")}

[매크로]
${JSON.stringify(macro)}`;
  return { text, note, sectors };
}

export async function runStockViews(
  opts: { markets?: Item["market"][]; all?: boolean; dryRun?: boolean; batch?: boolean; batchWaitMs?: number; limit?: number; tickers?: string[] } = {},
) {
  const c = db();
  if (!c) throw new Error("Supabase 미설정");
  const date = kstToday();
  const results = { mode: "sync", picked: 0, saved: 0, failed: [] as string[], costUsd: 0, byMarket: {} as Record<string, number>, model: "" };
  let items = await loadItems();
  if (opts.markets?.length) items = items.filter((i) => opts.markets!.includes(i.market));
  if (opts.tickers?.length) items = items.filter((i) => opts.tickers!.includes(i.ticker));

  const house = await houseView();
  const latest = new Map((await loadPbLatest((x) => x.tier === "lite")).map((x) => [x.ticker, x]));

  // 재료
  const h = (n: number) => new Date(Date.now() - n * 3600_000).toISOString();
  const [filings, krNews, enNews] = await Promise.all([
    pageAll<{ ticker: string; title: string; filed_at: string }>((a, b) => c.from("filings").select("ticker,title,filed_at").not("ticker", "is", null).gte("filed_at", new Date(Date.now() - 14 * 86_400_000).toISOString()).order("filed_at", { ascending: false }).range(a, b), 6000),
    pageAll<{ title: string; published_at: string }>((a, b) => c.from("news_items").select("title,published_at").eq("source", "kr_rss").gte("published_at", h(72)).order("published_at", { ascending: false }).range(a, b), 4000),
    pageAll<{ title: string; published_at: string }>((a, b) => c.from("news_items").select("title,published_at").neq("source", "kr_rss").gte("published_at", h(72)).order("published_at", { ascending: false }).range(a, b), 4000),
  ]);
  const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const nameRe = (name: string) => (name.length <= 3 ? new RegExp(`(^|[^가-힣A-Za-z0-9])${esc(name)}([^가-힣A-Za-z0-9]|$)`) : new RegExp(esc(name)));
  const koName = (it: Item) => it.name.replace(/\(.*\)$/, "");
  const enName = (it: Item) => it.name.match(/\((.*)\)$/)?.[1]?.replace(/,? Inc\.?|Corporation|Holdings?|Group|plc|Platforms|Technologies/gi, "").trim() ?? "";
  const headlinesOf = (it: Item, sinceH: number) => {
    const cut = h(sinceH);
    const ko = nameRe(koName(it));
    const list = krNews.filter((n) => n.published_at >= cut && ko.test(n.title)).map((n) => n.title);
    if (it.market === "NASDAQ" || it.market === "US_ETF") {
      const en = enName(it);
      const enRe = en.length >= 3 ? new RegExp(`\\b(${esc(en)}|${esc(it.ticker)})\\b`, "i") : new RegExp(`\\b${esc(it.ticker)}\\b`);
      list.push(...enNews.filter((n) => n.published_at >= cut && enRe.test(n.title)).map((n) => n.title));
    }
    return list;
  };
  const noteMentions = (it: Item) =>
    Boolean(house.note?.issues.some((i) => i.soWhat.stocks.some((s) => s.ticker === it.ticker) || `${i.title} ${i.whatHappened}`.includes(koName(it))));
  const sectorChangedToday = (it: Item) => house.sectors.some((s) => s.date === date && s.previous && s.previous !== s.position && (it.sector.includes(s.sector) || s.sector.includes(it.sector)));

  // 다시 쓸 대상 고르기
  const pick = items.filter((it) => {
    if (opts.all || opts.tickers?.length) return true;
    const last = latest.get(it.ticker);
    if (!last) return true;
    const ageDays = (Date.parse(date) - Date.parse(last.date)) / 86_400_000;
    if (ageDays >= 7) return true;
    if (last.date === date) return false;
    if (it.market === "KOSPI" && filings.some((f) => f.ticker === it.ticker && f.filed_at >= h(40) && KEY_FILING.test(f.title))) return true;
    if (headlinesOf(it, 26).length) return true;
    if (noteMentions(it)) return true;
    if ((it.market === "ETF" || it.market === "US_ETF") && sectorChangedToday(it)) return true;
    return false;
  });
  const chosen = opts.limit ? pick.slice(0, opts.limit) : pick;
  results.picked = chosen.length;
  for (const it of chosen) results.byMarket[it.market] = (results.byMarket[it.market] ?? 0) + 1;
  if (opts.dryRun || !chosen.length) return results;

  const fins = await loadFinancials(chosen.filter((i) => i.market === "KOSPI").map((i) => i.ticker));
  const model = process.env.VIEWS_MODEL?.trim() || "claude-haiku-5-5";
  const system = `${SYSTEM}\n\n${house.text}`;
  const coreSector = (s: string) => KR_SECTORS.find((k) => s.includes(k) || k.includes(s));

  const buildUser = (it: Item) => {
    const fin = it.market === "KOSPI" ? fins.get(it.ticker) ?? null : null;
    const us = it.usFin
      ? { 기간: it.usFin.period, 분기매출: usd(it.usFin.revenueQ), 매출YoY: pctTxt(it.usFin.revenueYoY), 분기영업이익: usd(it.usFin.opQ), 영업이익YoY: pctTxt(it.usFin.opYoY), 영업이익률: pctTxt(it.usFin.opMargin), 분기순이익: usd(it.usFin.netQ) }
      : null;
    const sv = house.sectors.find((s) => s.sector === coreSector(it.sector));
    return `기준일: ${date}
[대상] ${it.name} (${it.ticker}) · 시장 ${it.market === "KOSPI" ? "코스피" : it.market === "NASDAQ" ? "나스닥" : it.market === "ETF" ? "국내 ETF" : "미국 ETF"} · 분류 ${it.sector}${it.desc ? ` · ${it.desc}` : ""}
${sv ? `[연결되는 국내 섹터 의견] ${sv.sector}: ${POSITION_LABEL[sv.position]} — ${sv.headline}` : ""}
[재무] ${fin ? `${JSON.stringify(fin)} (금액 억원, YoY %)` : us ? JSON.stringify(us) : "없음"}
[최근 공시] ${JSON.stringify(filings.filter((f) => f.ticker === it.ticker).slice(0, 5).map((f) => `${String(f.filed_at).slice(0, 10)} ${f.title}`))}
[최근 기사 제목] ${JSON.stringify(headlinesOf(it, 72).slice(0, 6))}`;
  };

  const save = async (it: Item, user: string, raw: Raw, usedModel: string) => {
    const bad = checker(`${house.text}\n${user}`);
    const reasons = (Array.isArray(raw.reasons) ? raw.reasons : [])
      .map((r: Raw) => ({ kind: str(r.kind) || "근거", text: str(r.text) }))
      .filter((r: { text: string }) => r.text && !bad(r.text))
      .slice(0, 3);
    const headline = str(raw.headline) && !bad(str(raw.headline)) ? str(raw.headline) : (reasons[0]?.text ?? "");
    const all = [headline, ...reasons.map((r: { text: string }) => r.text), ...strs(raw.risks, 2), str(raw.invalidation)].join(" ");
    if (!headline || !reasons.length || BANNED.some((b) => all.includes(b))) throw new Error("검증 탈락");
    const prev = latest.get(it.ticker)?.position ?? null;
    const detail = {
      date,
      ticker: it.ticker,
      name: koName(it),
      sector: it.sector,
      market: it.market,
      tier: "lite",
      position: pos(raw.position),
      headline,
      reasons,
      risks: strs(raw.risks, 2).filter((x) => !bad(x)),
      checkpoints: strs(raw.checkpoints, 2).filter((x) => !bad(x)),
      invalidation: bad(str(raw.invalidation)) ? "" : str(raw.invalidation),
      confidence: raw.confidence === "high" || raw.confidence === "low" ? raw.confidence : "medium",
      fin: it.market === "KOSPI" ? (fins.get(it.ticker) ?? null) : usFinSummary(it.usFin),
      desc: it.desc ?? null,
      model: usedModel,
    };
    await c.from("stock_verdicts").delete().eq("ticker", it.ticker).gte("created_at", `${date}T00:00:00+09:00`);
    const { error } = await c.from("stock_verdicts").insert({ ticker: it.ticker, action: detail.position, previous: prev, reason: headline, invalidation: detail.invalidation || null, detail, created_at: new Date().toISOString() });
    if (error) throw new Error(error.message);
    results.saved++;
    return { ticker: it.ticker, name: koName(it), sector: it.sector, market: it.market, position: detail.position, previous: prev, headline, confidence: detail.confidence, date, tier: "lite" } satisfies PbLatest;
  };

  const snapshots: PbLatest[] = [];
  let rest = chosen;
  if (opts.batch !== false && claudeConfigured() && model.startsWith("claude")) {
    results.mode = "batch";
    try {
      const users = new Map(chosen.map((it) => [it.ticker, buildUser(it)]));
      const ids = chosen.map((it, i) => [`v${i}`, it] as const);
      const out = await claudeBatch<Raw>(
        ids.map(([id, it]) => ({ id, system, user: users.get(it.ticker)!, model, maxTokens: 3_000 })),
        { maxWaitMs: opts.batchWaitMs ?? 45 * 60_000, log: (m) => console.log(m) },
      );
      results.mode = `batch(${out.status})`;
      results.model = model;
      const left: Item[] = [];
      for (const [id, it] of ids) {
        const r = out.results.get(id);
        results.costUsd += usageCost(model, r?.usage, true);
        if (!r?.data) {
          left.push(it);
          continue;
        }
        try {
          snapshots.push(await save(it, users.get(it.ticker)!, r.data, model));
        } catch (e) {
          results.failed.push(`${it.ticker}: ${(e as Error).message.slice(0, 60)}`);
        }
      }
      // 배치에서 못 끝낸 것은 다음 실행에서 다시 (바로 호출하면 비용이 두 배)
      if (left.length) results.failed.push(`배치 미완료 ${left.length}건 — 다음 실행에서 다시`);
      rest = [];
    } catch (e) {
      results.failed.push(`배치: ${(e as Error).message.slice(0, 160)}`);
    }
  }
  // 배치를 못 쓸 때만 바로 호출 (소량)
  for (const it of rest.slice(0, 60)) {
    try {
      const user = buildUser(it);
      const { data, model: m } = await llmJson<Raw>("fast", system, user, { maxTokens: 3_000, model });
      results.model = m;
      snapshots.push(await save(it, user, data, m));
    } catch (e) {
      results.failed.push(`${it.ticker}: ${(e as Error).message.slice(0, 60)}`);
    }
  }
  await savePbLatest(snapshots);
  results.costUsd = Math.round(results.costUsd * 100) / 100;
  if (results.failed.length > 20) await notify(`[MY PB] 종목·ETF 의견 생성 실패 ${results.failed.length}건: ${results.failed.slice(0, 3).join(" / ")}`);
  return { ...results, failed: results.failed.slice(0, 30) };
}
