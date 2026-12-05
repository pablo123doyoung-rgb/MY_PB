import { NextResponse } from "next/server";
import { db } from "@/lib/server/db";
import type { DailyContent } from "@/lib/server/generate";
import { loadKrMarket } from "@/lib/server/kr-data";
import { buildIndicators, loadObservations } from "@/lib/server/market-data";

export const dynamic = "force-dynamic";

const KEY_FILING = /(단일판매|공급계약|잠정|실적|자기주식|유상증자|무상증자|최대주주|합병|분할|타법인주식|신규시설|배당)/;
const MACRO_IDS = ["usdkrw", "us10y", "us2s10s", "kr3y", "wti", "usdbroad"];

/** PB 모닝 리포트 한 장에 필요한 것 전부 (공개). 검증 메모는 내보내지 않음 */
export async function GET() {
  const c = db();
  if (!c) return NextResponse.json({ ok: false });
  const since5d = new Date(Date.now() - 5 * 86_400_000).toISOString();
  const [{ data: row }, kr, obs, { data: verdicts }, { data: picks }, { data: filings }] = await Promise.all([
    c.from("briefings").select("briefing_date,content,published_at").eq("status", "published").order("briefing_date", { ascending: false }).limit(1).maybeSingle(),
    loadKrMarket().catch(() => null),
    loadObservations(70).catch(() => []),
    c.from("stock_verdicts").select("ticker,action,previous,reason,detail,created_at").is("detail->>tier", null).gte("created_at", since5d).order("created_at", { ascending: false }).limit(2000),
    c
      .from("news_picks")
      .select("id,headline,comment,impact,importance,category,tickers,url,published_at")
      .gte("picked_at", new Date(Date.now() - 24 * 3600_000).toISOString())
      .order("importance", { ascending: false })
      .order("picked_at", { ascending: false })
      .limit(8),
    c.from("filings").select("source,company,ticker,title,filed_at,url,meta").gte("filed_at", new Date(Date.now() - 2 * 86_400_000).toISOString()).order("filed_at", { ascending: false }).limit(500),
  ]);

  let content: (Omit<DailyContent, "review"> & { note?: unknown }) | null = null;
  if (row?.content) {
    // 검증 메모(review·noteReview)는 공개하지 않음
    const { review: _r, noteReview: _n, ...rest } = row.content as DailyContent & { note?: unknown; noteReview?: unknown }; // eslint-disable-line @typescript-eslint/no-unused-vars
    content = rest;
  }

  const seen = new Set<string>();
  const latest = (verdicts ?? []).filter((r) => (seen.has(r.ticker) ? false : (seen.add(r.ticker), true)));
  const sectors = latest
    .filter((r) => r.ticker.startsWith("SECTOR:"))
    .map((r) => {
      const d = r.detail as Record<string, unknown>;
      return { sector: d.sector as string, position: r.action, previous: r.previous, headline: d.headline as string, leaders: (d.leaders as string[]) ?? [] };
    });
  const stocks = latest
    .filter((r) => !r.ticker.startsWith("SECTOR:"))
    .map((r) => {
      const d = r.detail as Record<string, unknown>;
      return { ticker: r.ticker, name: d.name as string, sector: d.sector as string, position: r.action, previous: r.previous, headline: r.reason, confidence: d.confidence as string };
    });
  const changes = stocks.filter((s) => s.previous && s.previous !== s.position);
  const pbDate = latest[0]?.created_at ?? null;

  const indicators = buildIndicators(obs).filter((i) => MACRO_IDS.includes(i.id));

  const official = (filings ?? [])
    .filter((f) => f.source === "dart" && KEY_FILING.test(f.title) && (f.meta as { corp_cls?: string } | null)?.corp_cls === "Y")
    .slice(0, 8)
    .map((f) => ({ title: `${f.company} · ${f.title}`, ticker: f.ticker, url: f.url, at: f.filed_at }));

  return NextResponse.json(
    {
      ok: true,
      briefingDate: row?.briefing_date ?? null,
      publishedAt: row?.published_at ?? null,
      content,
      kr: kr ? { date: kr.date, kospi: kr.kospi, kosdaq: kr.kosdaq, foreignNet: kr.foreignNet, tradingValue: kr.tradingValue, spark: kr.series.kospi.map((p) => p.v) } : null,
      indicators,
      sectors,
      counts: {
        accumulate: stocks.filter((s) => s.position === "accumulate").length,
        hold: stocks.filter((s) => s.position === "hold").length,
        reduce: stocks.filter((s) => s.position === "reduce").length,
      },
      changes,
      topAccumulate: stocks.filter((s) => s.position === "accumulate" && s.confidence === "high").slice(0, 6),
      topReduce: stocks.filter((s) => s.position === "reduce").slice(0, 6),
      pbDate,
      picks: picks ?? [],
      official,
    },
    { headers: { "Cache-Control": "public, s-maxage=120, stale-while-revalidate=600" } },
  );
}
