"use client";

import { useEffect, useRef } from "react";

/** 시험용: TradingView 무료 위젯에서 어떤 지수가 표시되는지 확인 (검색엔진 비노출) */
const SYMBOLS = [
  { proName: "FOREXCOM:SPXUSD", title: "S&P 500" },
  { proName: "FOREXCOM:NSXUSD", title: "나스닥 100" },
  { proName: "FOREXCOM:DJI", title: "다우" },
  { proName: "NASDAQ:SOX", title: "필라델피아 반도체 (NASDAQ:SOX)" },
  { proName: "NASDAQ:SOXX", title: "반도체 ETF (SOXX)" },
  { proName: "AMEX:EWY", title: "한국 ETF (EWY, 미국 상장)" },
  { proName: "FX_IDC:USDKRW", title: "원·달러" },
  { proName: "TVC:DXY", title: "달러인덱스" },
  { proName: "TVC:USOIL", title: "WTI" },
  { proName: "TVC:GOLD", title: "금" },
  { proName: "CBOE:VIX", title: "VIX" },
  { proName: "TVC:US10Y", title: "미 10년물" },
  { proName: "BITSTAMP:BTCUSD", title: "비트코인" },
  { proName: "OTC:SSNLF", title: "삼성전자 (미국 OTC)" },
  { proName: "NASDAQ:MU", title: "마이크론" },
  { proName: "NYSE:TSM", title: "TSMC ADR" },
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
    s.innerHTML = JSON.stringify({ width: "100%", height: 760, symbolsGroups: [{ name: "시험", symbols: SYMBOLS.map((x) => ({ name: x.proName, displayName: x.title })) }], colorTheme: "light", isTransparent: false, locale: "kr" });
    ref.current.appendChild(s);
  }, []);
  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <h1 className="text-lg font-bold">TradingView 위젯 시험</h1>
      <div ref={ref} className="tradingview-widget-container" />
    </div>
  );
}
