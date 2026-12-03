import { dataSource } from "@/lib/data-source";
import type { ChartPeriod } from "@/lib/types";

export const stockService = {
  search: (q: string, limit?: number) => dataSource.searchStocks(q, limit),
  list: (tickers?: string[]) => dataSource.getStocks(tickers),
  popular: () => dataSource.getPopularStocks(),
  detail: (ticker: string) => dataSource.getStockDetail(ticker),
  priceHistory: (ticker: string, period: ChartPeriod) => dataSource.getPriceHistory(ticker, period),
  /** 관심종목 화면용: 종목별 AI 스탠스 */
  async stances(tickers: string[]) {
    const res = await Promise.all(tickers.map((t) => dataSource.getStockDetail(t)));
    return Object.fromEntries(res.filter(Boolean).map((r) => [r!.data.summary.ticker, r!.data.aiView?.stance ?? null]));
  },
  /** 관심종목 화면용: 종목별 다가오는 이벤트 */
  async upcomingEvents(tickers: string[]) {
    const res = await Promise.all(tickers.map((t) => dataSource.getStockDetail(t)));
    return res
      .filter(Boolean)
      .flatMap((r) => r!.data.catalysts.map((c) => ({ ...c, ticker: r!.data.summary.ticker, name: r!.data.summary.name })))
      .sort((a, b) => a.date.localeCompare(b.date));
  },
};
