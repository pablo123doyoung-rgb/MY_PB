import { dataSource } from "@/lib/data-source";
import type { ChartPeriod } from "@/lib/types";

export const marketService = {
  coreIndicators: () => dataSource.getCoreIndicators(),
  indicatorGroups: () => dataSource.getIndicatorGroups(),
  indicatorHistory: (id: string, period: ChartPeriod) => dataSource.getIndicatorHistory(id, period),
  sectors: (market?: "KR" | "US") => dataSource.getSectors(market),
  investorFlows: (market: "KOSPI" | "KOSDAQ") => dataSource.getInvestorFlows(market),
  movers: (kind: "gainers" | "losers" | "value") => dataSource.getMovers(kind),
  economicSeries: () => dataSource.getEconomicSeries(),
  marketView: () => dataSource.getMarketView(),
  krMap: () => dataSource.getKrMarketMap(),
};
