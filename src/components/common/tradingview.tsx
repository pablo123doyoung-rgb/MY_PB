"use client";

import { useEffect, useRef } from "react";
import { useTheme } from "next-themes";

/**
 * TradingView 무료 위젯 (실시간 해외 시세).
 * 시세 데이터 권리는 TradingView 쪽에서 해결된 것을 화면에 그대로 띄우는 방식이며,
 * 위젯 안의 TradingView 표시·링크는 이용 조건이라 지우지 않습니다.
 * 무료 위젯에서는 한국거래소(KRX) 지수·종목이 표시되지 않습니다.
 */

export const US_TICKER_TO_TV: Record<string, string> = {
  NVDA: "NASDAQ:NVDA",
  AAPL: "NASDAQ:AAPL",
  MSFT: "NASDAQ:MSFT",
  TSLA: "NASDAQ:TSLA",
  AMD: "NASDAQ:AMD",
  GOOGL: "NASDAQ:GOOGL",
  AMZN: "NASDAQ:AMZN",
  AVGO: "NASDAQ:AVGO",
};

/** 무료 위젯에서 값이 표시되는 것으로 확인된 심볼 */
export const LIVE_TAPE = [
  { proName: "FOREXCOM:SPXUSD", title: "S&P 500" },
  { proName: "FOREXCOM:NSXUSD", title: "나스닥 100" },
  { proName: "FOREXCOM:DJI", title: "다우" },
  { proName: "NASDAQ:SOXX", title: "반도체 ETF(SOXX)" },
  { proName: "AMEX:EWY", title: "한국 ETF(EWY)" },
  { proName: "FX_IDC:USDKRW", title: "원·달러" },
  { proName: "TVC:USOIL", title: "WTI" },
  { proName: "TVC:GOLD", title: "금" },
  { proName: "BITSTAMP:BTCUSD", title: "비트코인" },
  { proName: "NASDAQ:NVDA", title: "엔비디아" },
  { proName: "NASDAQ:MU", title: "마이크론" },
  { proName: "NYSE:TSM", title: "TSMC" },
];

export function TradingViewWidget({ kind, config, height, className }: { kind: string; config: Record<string, unknown>; height: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const { resolvedTheme } = useTheme();
  const theme = resolvedTheme === "dark" ? "dark" : "light";
  const configKey = JSON.stringify(config);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.innerHTML = '<div class="tradingview-widget-container__widget"></div>';
    const s = document.createElement("script");
    s.type = "text/javascript";
    s.src = `https://s3.tradingview.com/external-embedding/embed-widget-${kind}.js`;
    s.async = true;
    s.innerHTML = JSON.stringify({ ...JSON.parse(configKey), colorTheme: theme, isTransparent: true, locale: "kr" });
    el.appendChild(s);
    return () => {
      el.innerHTML = "";
    };
  }, [kind, configKey, theme]);

  return <div ref={ref} className={`tradingview-widget-container ${className ?? ""}`} style={{ minHeight: height }} />;
}

/** 홈: 실시간 해외 시세 띠 */
export function LiveTape() {
  return (
    <section aria-label="실시간 해외 시세" className="overflow-hidden rounded-lg border border-line bg-surface">
      <div className="flex items-center justify-between border-b border-line px-3.5 py-1.5">
        <p className="text-xs font-semibold text-fg">실시간 해외 시세</p>
        <p className="text-2xs text-fg-subtle">미국 지수·선물·환율·원자재 · 국내 지수는 위 전일 종가</p>
      </div>
      <TradingViewWidget kind="ticker-tape" height={46} config={{ symbols: LIVE_TAPE, showSymbolLogo: false, displayMode: "adaptive" }} />
    </section>
  );
}

/** 미국 종목 상세: 실시간 차트 */
export function LiveSymbolChart({ ticker }: { ticker: string }) {
  const sym = US_TICKER_TO_TV[ticker];
  if (!sym) return null;
  return (
    <TradingViewWidget
      kind="symbol-overview"
      height={360}
      config={{ symbols: [[sym, `${sym}|1D`]], chartOnly: false, width: "100%", height: 360, showVolume: false, scalePosition: "right", scaleMode: "Normal", chartType: "area", dateRanges: ["1d|1", "1m|30", "3m|60", "12m|1D", "60m|1W"], lineWidth: 2 }}
    />
  );
}
