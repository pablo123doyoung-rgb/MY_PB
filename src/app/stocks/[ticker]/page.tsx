import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { universeByTicker } from "@/lib/kr-universe";
import { ALL_TICKERS, stockName } from "@/lib/services/registry";
import { StockDetailView } from "@/components/stock/stock-detail-view";

/** Dynamic Routing: /stocks/005930, /stocks/NVDA … */
export const dynamicParams = false;

export function generateStaticParams() {
  return ALL_TICKERS.map((ticker) => ({ ticker }));
}

export async function generateMetadata({ params }: { params: Promise<{ ticker: string }> }): Promise<Metadata> {
  const { ticker } = await params;
  const name = stockName(ticker);
  return { title: name ? `${name} (${ticker})` : ticker };
}

export default async function StockPage({ params }: { params: Promise<{ ticker: string }> }) {
  const { ticker } = await params;
  // 국내 주요 종목은 실데이터로 매일 갱신되는 종목 PB 화면으로
  if (universeByTicker.has(ticker)) redirect(`/pb/${ticker}/`);
  if (!stockName(ticker)) notFound();
  return <StockDetailView ticker={ticker} />;
}
