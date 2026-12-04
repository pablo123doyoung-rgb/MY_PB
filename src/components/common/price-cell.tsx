import { ExternalLink } from "lucide-react";
import { Change } from "@/components/common/primitives";
import { US_TICKER_TO_TV } from "@/components/common/tradingview";
import { cn, fmtPriceBare } from "@/lib/utils";
import type { StockSummary } from "@/lib/types";

/** 외부 시세 페이지 주소 (국내: 네이버 증권, 해외: TradingView) */
export function quoteUrl(ticker: string, country: "KR" | "US") {
  if (country === "KR") return `https://finance.naver.com/item/main.naver?code=${ticker}`;
  const tv = US_TICKER_TO_TV[ticker] ?? `NASDAQ:${ticker}`;
  return `https://www.tradingview.com/symbols/${tv.replace(":", "-")}/`;
}

/** 시세 칸: 보여 줄 권리가 있는 실제 시세면 숫자, 아니면 외부 시세 링크 */
export function PriceCell({ s, withChange = true, className }: { s: StockSummary; withChange?: boolean; className?: string }) {
  if (s.priceHidden) {
    return (
      <a
        href={quoteUrl(s.ticker, s.country)}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        className={cn("inline-flex items-center gap-0.5 text-xs font-medium text-fg-muted underline-offset-2 hover:text-fg hover:underline", className)}
      >
        현재가
        <ExternalLink className="size-3" aria-hidden />
        <span className="sr-only">(새 창)</span>
      </a>
    );
  }
  return (
    <span className={cn("inline-flex flex-col items-end", className)}>
      <span className="num text-sm text-fg">{fmtPriceBare(s.price, s.currency)}</span>
      {withChange && <Change pct={s.changePct} className="text-2xs" />}
    </span>
  );
}
