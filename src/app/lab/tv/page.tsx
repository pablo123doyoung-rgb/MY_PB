"use client";

import { useEffect, useRef } from "react";

/** 시험용: TradingView 무료 위젯에서 어떤 지수가 표시되는지 확인 (검색엔진 비노출) */
const SYMBOLS = [
  { proName: "KRX:KOSPI", title: "코스피 (KRX)" },
  { proName: "KRX:KOSDAQ", title: "코스닥 (KRX)" },
  { proName: "TVC:KOSPI", title: "코스피 (TVC)" },
  { proName: "FOREXCOM:SPXUSD", title: "S&P 500" },
  { proName: "FOREXCOM:NSXUSD", title: "나스닥 100" },
  { proName: "TVC:SOX", title: "필라델피아 반도체" },
  { proName: "KRX:005930", title: "삼성전자" },
  { proName: "NASDAQ:NVDA", title: "엔비디아" },
];

export default function TvLab() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    ref.current.innerHTML = '<div class="tradingview-widget-container__widget"></div>';
    const s = document.createElement("script");
    s.type = "text/javascript";
    s.src = "https://s3.tradingview.com/external-embedding/embed-widget-market-quotes.js";
    s.async = true;
    s.innerHTML = JSON.stringify({ width: "100%", height: 520, symbolsGroups: [{ name: "시험", symbols: SYMBOLS.map((x) => ({ name: x.proName, displayName: x.title })) }], colorTheme: "light", isTransparent: false, locale: "kr" });
    ref.current.appendChild(s);
  }, []);
  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <h1 className="text-lg font-bold">TradingView 위젯 시험</h1>
      <div ref={ref} className="tradingview-widget-container" />
    </div>
  );
}
