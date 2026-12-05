import { universeByTicker } from "@/lib/kr-universe";
import { globalByTicker } from "@/lib/global-universe";
import { PBDetail } from "@/components/pb/pb-views";

export async function generateMetadata({ params }: { params: Promise<{ ticker: string }> }) {
  const { ticker } = await params;
  const s = universeByTicker.get(ticker) ?? globalByTicker.get(ticker);
  return { title: `${s?.name ?? ticker} 투자의견 — MY PB` };
}

export default async function PBTickerPage({ params }: { params: Promise<{ ticker: string }> }) {
  const { ticker } = await params;
  return <PBDetail ticker={ticker} />;
}
