"use client";

import { useEffect, useState } from "react";
import { changeTone, cn } from "@/lib/utils";

interface Q {
  ticker: string;
  price: number | null;
  change: number | null;
  changePct: number | null;
  tradingValueEok: number | null;
  per: number | null;
  pbr: number | null;
  marketCapEok: number | null;
  high52: number | null;
  low52: number | null;
  currency: "KRW" | "USD";
}

/** 개인 모드: 관리자 로그인 상태에서만 KIS 실시간 시세를 보여 줌. 그 외에는 아무것도 렌더링하지 않음 */
export function PrivateQuote({ ticker, us = false }: { ticker: string; us?: boolean }) {
  const [q, setQ] = useState<Q | null>(null);
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      const r = await fetch(`/api/private/quote?${us ? "us" : "kr"}=${ticker}`, { cache: "no-store" }).catch(() => null);
      if (!alive || !r) return;
      if (r.status === 401) return; // 공개 방문자: 표시 안 함
      const j = await r.json();
      if (r.status === 503) return setNote("KIS 키를 넣으면 여기에 실시간 시세가 표시됩니다 (개인 모드).");
      setQ(j.quotes?.[0] ?? null);
      if (!j.quotes?.length && j.errors?.length) setNote(`시세 조회 실패: ${j.errors[0]}`);
    };
    load();
    const id = setInterval(load, 15_000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [ticker, us]);

  if (note) return <p className="mt-2 text-2xs text-fg-subtle">{note}</p>;
  if (!q || q.price === null) return null;
  const tone = changeTone(q.changePct ?? 0);
  const fmt = (v: number) => v.toLocaleString("ko-KR", { maximumFractionDigits: q.currency === "USD" ? 2 : 0 });
  return (
    <div className="mt-2 rounded-md border border-dashed border-line-strong px-3 py-2">
      <p className="text-2xs text-fg-subtle">개인 모드 · 실시간 (나만 보임)</p>
      <div className="mt-0.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="num text-xl font-bold text-fg">{fmt(q.price)}</span>
        <span className={cn("num text-sm font-medium", tone === "up" ? "text-up" : tone === "down" ? "text-down" : "text-fg-muted")}>
          {(q.change ?? 0) > 0 ? "+" : ""}
          {fmt(q.change ?? 0)} ({(q.changePct ?? 0) > 0 ? "+" : ""}
          {q.changePct}%)
        </span>
        {q.per !== null && <span className="num text-xs text-fg-muted">PER {q.per}</span>}
        {q.pbr !== null && <span className="num text-xs text-fg-muted">PBR {q.pbr}</span>}
        {q.marketCapEok !== null && <span className="num text-xs text-fg-muted">시총 {q.marketCapEok.toLocaleString("ko-KR")}억</span>}
        {q.tradingValueEok !== null && <span className="num text-xs text-fg-muted">거래대금 {q.tradingValueEok.toLocaleString("ko-KR")}억</span>}
        {q.high52 !== null && q.low52 !== null && (
          <span className="num text-xs text-fg-muted">
            52주 {fmt(q.low52)}~{fmt(q.high52)}
          </span>
        )}
      </div>
    </div>
  );
}
