import type { Metadata } from "next";
import { notFound } from "next/navigation";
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
  if (!stockName(ticker)) notFound();
  return <StockDetailView ticker={ticker} />;
}
