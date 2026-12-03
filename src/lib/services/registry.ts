import { STOCKS } from "@/lib/mock/stocks";

/**
 * 종목 마스터(심볼 → 이름) 동기 조회.
 * 실서비스에서는 빌드 시 생성되는 정적 종목 마스터 파일(KRX/미국 상장 목록)로 교체합니다.
 */
const NAME_MAP = new Map(STOCKS.map((s) => [s.ticker, s.name]));

export function stockName(ticker: string) {
  return NAME_MAP.get(ticker);
}

export function hasStockPage(ticker: string) {
  return NAME_MAP.has(ticker);
}

export const ALL_TICKERS = STOCKS.map((s) => s.ticker);
