import type { Metadata } from "next";
import { PageHeader } from "@/components/common/primitives";
import { KrMarketMapPanel } from "@/components/market/kr-market-map";
import { CompareChart, EconomicSeriesPanel, IndicatorBoard, InvestorFlowPanel, SectorHeatmap } from "@/components/market/market-overview";

export const metadata: Metadata = { title: "마켓" };

export default function MarketPage() {
  return (
    <>
      <PageHeader
        title="금융시장 종합 현황"
        en="Market Overview"
        description="국내외 증시, 금리, 환율, 채권, 원자재, 가상자산, 변동성까지 글로벌 금융시장을 한 화면에서 확인합니다."
      />
      <div className="space-y-6">
        <KrMarketMapPanel variant="full" />
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <CompareChart />
          <InvestorFlowPanel />
        </div>
        <SectorHeatmap />
        <IndicatorBoard />
        <EconomicSeriesPanel />
      </div>
    </>
  );
}
