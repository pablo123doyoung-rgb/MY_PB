import { NextResponse } from "next/server";
import { db } from "@/lib/server/db";
import type { DailyContent } from "@/lib/server/generate";

export const dynamic = "force-dynamic";

const KEY_FILING = /(단일판매|공급계약|잠정|실적|자기주식|유상증자|무상증자|최대주주|합병|분할|타법인주식|신규시설|배당)/;

/** 가장 최근에 게시된 브리핑 + 오늘의 공식 발표·공시 (공개). 검증 메모(review)는 내보내지 않음 */
export async function GET() {
  const c = db();
  if (!c) return NextResponse.json({ content: null, official: [] });
  const [{ data: row }, { data: filings }, { data: fed }] = await Promise.all([
    c.from("briefings").select("briefing_date,content,published_at").eq("status", "published").order("briefing_date", { ascending: false }).limit(1).maybeSingle(),
    c.from("filings").select("source,company,ticker,title,filed_at,url").gte("filed_at", new Date(Date.now() - 2 * 86_400_000).toISOString()).order("filed_at", { ascending: false }).limit(400),
    c.from("news_items").select("title,url,published_at,topic").eq("source", "fed").order("published_at", { ascending: false }).limit(5),
  ]);

  let content: Omit<DailyContent, "review"> | null = null;
  if (row?.content) {
    const { review: _review, noteReview: _nr, ...rest } = row.content as DailyContent & { noteReview?: unknown }; // eslint-disable-line @typescript-eslint/no-unused-vars
    content = rest;
  }
  const official = [
    ...(filings ?? [])
      .filter((f) => f.source === "edgar" || KEY_FILING.test(f.title))
      .slice(0, 12)
      .map((f) => ({ kind: "filing" as const, title: `${f.company} · ${f.title}`, ticker: f.ticker, url: f.url, at: f.filed_at })),
    ...(fed ?? []).map((n) => ({ kind: "fed" as const, title: n.title, ticker: null, url: n.url, at: n.published_at })),
  ];
  return NextResponse.json(
    { content, publishedAt: row?.published_at ?? null, official },
    { headers: { "Cache-Control": "public, s-maxage=120, stale-while-revalidate=600" } },
  );
}
