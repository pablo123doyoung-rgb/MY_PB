import { universeByTicker } from "@/lib/kr-universe";
import { PBDetail } from "@/components/pb/pb-views";

export async function generateMetadata({ params }: { params: Promise<{ ticker: string }> }) {
  const { ticker } = await params;
  const s = universeByTicker.get(ticker);
  return { title: `${s?.name ?? ticker} PB 포지션 — MY PB` };
}

export default async function PBTickerPage({ params }: { params: Promise<{ ticker: string }> }) {
  const { ticker } = await params;
  return <PBDetail ticker={ticker} />;
}
