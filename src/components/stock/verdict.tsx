"use client";

import { useMemo } from "react";
import type { Currency, PBAction, PBVerdict } from "@/lib/types";
import { stockService } from "@/lib/services";
import { useAsync } from "@/hooks/use-async";
import { cn, fmtDateTime, fmtPct, fmtPriceBare } from "@/lib/utils";
import { NoData, Panel } from "@/components/common/primitives";
import { ShareButton } from "@/components/common/share";
import { Skeleton } from "@/components/ui/skeleton";

const ACTIONS: { a: PBAction; label: string }[] = [
  { a: "sell", label: "매도 검토" },
  { a: "reduce", label: "비중 축소" },
  { a: "hold", label: "보유·관망" },
  { a: "accumulate", label: "조정 시 매수" },
  { a: "buy", label: "신규 매수" },
];

function ActionScale({ action }: { action: PBAction }) {
  const idx = ACTIONS.findIndex((x) => x.a === action);
  return (
    <div role="img" aria-label={`PB 판단: ${ACTIONS[idx].label}`}>
      <div className="grid grid-cols-5 gap-[3px]">
        {ACTIONS.map((x, i) => (
          <span key={x.a} className={cn("h-2 rounded-[1px]", i === idx ? "bg-fg" : "bg-surface-3", i === 0 && "rounded-l-sm", i === 4 && "rounded-r-sm")} />
        ))}
      </div>
      <div className="mt-1.5 grid grid-cols-5 gap-[3px] text-center text-[10.5px]">
        {ACTIONS.map((x, i) => (
          <span key={x.a} className={i === idx ? "font-semibold text-fg" : "text-fg-subtle"}>
            {x.label}
          </span>
        ))}
      </div>
    </div>
  );
}

function ScenarioBar({ s, price, currency }: { s: PBVerdict["scenarios"]; price: number; currency: Currency }) {
  const lo = Math.min(s.bear.price, price) * 0.95;
  const hi = Math.max(s.bull.price, price) * 1.03;
  const pos = (v: number) => ((v - lo) / (hi - lo)) * 100;
  const rows = [
    { k: "Bear", ...s.bear },
    { k: "Base", ...s.base },
    { k: "Bull", ...s.bull },
  ];
  return (
    <div>
      <div className="relative mx-1 mb-8 mt-8 h-1.5 rounded-full bg-surface-3">
        <span className="absolute inset-y-0 rounded-full bg-line-strong" style={{ left: `${pos(s.bear.price)}%`, right: `${100 - pos(s.bull.price)}%` }} />
        {rows.map((r) => (
          <span key={r.k} className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ left: `${pos(r.price)}%` }}>
            <span className={cn("block size-3 rounded-full border-2 border-surface", r.k === "Base" ? "bg-fg" : "bg-fg-subtle")} />
            <span className="num absolute left-1/2 top-4 -translate-x-1/2 whitespace-nowrap text-[10.5px] text-fg-muted">{r.k}</span>
          </span>
        ))}
        <span className="absolute -top-7 -translate-x-1/2 text-center" style={{ left: `${pos(price)}%` }}>
          <span className="num block whitespace-nowrap text-[10.5px] font-semibold text-accent">현재 {fmtPriceBare(price, currency)}</span>
          <span className="mx-auto block h-4 w-px bg-accent" />
        </span>
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        {rows.map((r) => {
          const up = ((r.price - price) / price) * 100;
          return (
            <div key={r.k} className={cn("rounded-md border p-3", r.k === "Base" ? "border-fg" : "border-line")}>
              <p className="flex items-baseline justify-between text-xs">
                <span className="font-semibold text-fg">{r.k}</span>
                <span className={cn("num font-medium", up >= 0 ? "text-up" : "text-down")}>{fmtPct(up, 1)}</span>
              </p>
              <p className="num mt-0.5 text-[17px] font-semibold text-fg">{fmtPriceBare(r.price, currency)}</p>
              <p className="mt-0.5 text-[12px] leading-snug text-fg-muted">{r.note}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** PB 판단 — 결론을 맨 앞에 */
export function VerdictSection({ v, name, ticker, price, currency }: { v: PBVerdict | null; name: string; ticker: string; price: number; currency: Currency }) {
  if (!v)
    return (
      <Panel id="verdict" title="PB 판단" className="scroll-mt-36">
        <NoData label="아직 판단할 데이터가 부족합니다" reason={`${name}은 재무·공시 데이터가 연동되면 매수·보유·매도 관점의 판단을 제공합니다.`} />
      </Panel>
    );
  const share = `[MY PB 종목 판단] ${name} — ${v.strategy}\n${v.oneLine}\n\n투자 포인트\n${v.thesis.slice(0, 3).map((t) => `- ${t}`).join("\n")}\n\n판단이 바뀌는 조건: ${v.invalidation}`;
  return (
    <section id="verdict" aria-labelledby="verdict-h" className="scroll-mt-36 overflow-hidden rounded-lg border border-fg/80 bg-surface">
      <div className="grid gap-6 p-5 md:grid-cols-[300px_minmax(0,1fr)] md:p-6">
        <div>
          <div className="flex items-center justify-between">
            <h2 id="verdict-h" className="text-xs font-semibold text-accent">
              PB 판단
            </h2>
            <span className="rounded-sm bg-surface-2 px-1.5 py-0.5 text-2xs text-fg-muted">{v.profile}</span>
          </div>
          <p className="mt-2 text-[30px] font-bold leading-none tracking-[-0.03em] text-fg">{v.strategy}</p>
          <div className="mt-4">
            <ActionScale action={v.action} />
          </div>
          <p className="num mt-3 text-2xs text-fg-subtle">{fmtDateTime(v.asOf)} 기준</p>
        </div>
        <div className="min-w-0">
          <p className="text-[18px] font-semibold leading-[1.55] tracking-[-0.015em] text-fg md:text-[20px]">{v.oneLine}</p>
          <p className="mt-4 text-xs font-semibold text-fg">투자 포인트</p>
          <ul className="mt-1.5 space-y-1.5">
            {v.thesis.map((t) => (
              <li key={t} className="relative pl-4 text-[13.5px] leading-relaxed text-fg-muted before:absolute before:left-0 before:top-[0.7em] before:h-[2px] before:w-2 before:bg-accent">
                {t}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="border-t border-line p-5 md:p-6">
        <p className="text-[13px] font-semibold text-fg">투자논리를 깨뜨릴 수 있는 위험 — 큰 순서대로</p>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[560px] text-[13px]">
            <thead>
              <tr className="border-b border-line-strong text-left text-2xs text-fg-subtle">
                <th className="py-1.5 pr-3 font-medium">위험</th>
                <th className="py-1.5 pr-3 font-medium">미리 볼 신호</th>
                <th className="py-1.5 font-medium">이렇게 되면 논리가 깨진다</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {v.risks.map((r, i) => (
                <tr key={r.risk} className="align-top">
                  <td className="py-2 pr-3 font-medium text-fg">
                    <span className="num mr-1.5 text-fg-subtle">{i + 1}</span>
                    {r.risk}
                  </td>
                  <td className="py-2 pr-3 text-fg-muted">{r.signal}</td>
                  <td className="py-2 text-fg-muted">{r.breaks}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid gap-6 border-t border-line p-5 md:grid-cols-2 md:p-6">
        <div>
          <p className="text-[13px] font-semibold text-fg">12개월 시나리오</p>
          <ScenarioBar s={v.scenarios} price={price} currency={currency} />
          <p className="mt-3 text-[12.5px] leading-relaxed text-fg-muted">
            <b className="font-semibold text-fg">얼마나 선반영됐나</b> {v.pricedIn}
          </p>
        </div>
        <div className="space-y-4">
          <div>
            <p className="text-[13px] font-semibold text-fg">앞으로 확인할 KPI</p>
            <ol className="mt-2 grid gap-1 text-[13px] text-fg-muted sm:grid-cols-2">
              {v.kpis.map((k, i) => (
                <li key={k}>
                  <span className="num mr-1.5 text-fg-subtle">{i + 1}</span>
                  {k}
                </li>
              ))}
            </ol>
          </div>
          <div className="rounded-md border-l-2 border-warn bg-warn-soft/50 p-3">
            <p className="text-xs font-semibold text-fg">이 판단이 바뀌는 조건</p>
            <p className="mt-1 text-[13px] leading-relaxed text-fg-muted">{v.invalidation}</p>
          </div>
        </div>
      </div>

      <div className="border-t border-line p-5 md:p-6">
        <p className="text-[13px] font-semibold text-fg">같은 데이터, 두 개의 시각</p>
        <div className="mt-2 grid gap-px overflow-hidden rounded-md border border-line bg-line md:grid-cols-2">
          <div className={cn("bg-surface p-4", v.debate.winner === "bull" && "bg-up-soft/40")}>
            <p className="text-xs font-semibold text-up">낙관론</p>
            <p className="mt-1 text-[13.5px] leading-relaxed text-fg">{v.debate.bull}</p>
          </div>
          <div className={cn("bg-surface p-4", v.debate.winner === "bear" && "bg-down-soft/40")}>
            <p className="text-xs font-semibold text-down">비관론</p>
            <p className="mt-1 text-[13.5px] leading-relaxed text-fg">{v.debate.bear}</p>
          </div>
        </div>
        <p className="mt-3 text-[13.5px] leading-relaxed text-fg-muted">
          <b className="font-semibold text-fg">
            지금 더 강한 쪽: {v.debate.winner === "bull" ? "낙관론" : v.debate.winner === "bear" ? "비관론" : "팽팽함"}
          </b>{" "}
          — {v.debate.why}
        </p>
      </div>

      <footer className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-2.5">
        <p className="flex-1 text-2xs leading-relaxed text-fg-subtle">개인의 투자 성향·자금 상황을 고려한 권유가 아니라, 현재 가격에서 기대수익 대비 위험을 정리한 PB 의견입니다.</p>
        <ShareButton text={share} path={`/stocks/${ticker}/`} />
      </footer>
    </section>
  );
}

/* ───────── 차트 체크 (자동 계산) ───────── */

function ma(vals: number[], n: number) {
  if (vals.length < n) return null;
  const s = vals.slice(-n);
  return s.reduce((a, b) => a + b, 0) / n;
}

export function ChartCheck({ ticker, price, currency }: { ticker: string; price: number; currency: Currency }) {
  const { data, loading } = useAsync(() => stockService.priceHistory(ticker, "1Y"), [ticker]);
  const c = useMemo(() => {
    const vals = data?.data.map((p) => p.v) ?? [];
    if (vals.length < 60) return null;
    const m20 = ma(vals, 20)!;
    const m50 = ma(vals, 50)!;
    const m200 = ma(vals, 200);
    const hi = Math.max(...vals);
    const lo = Math.min(...vals);
    const posInRange = ((price - lo) / (hi - lo)) * 100;
    const above = (m: number | null) => (m === null ? null : price >= m);
    let trend: string;
    let tone: "up" | "down" | "flat";
    if (m200 && price > m50 && m50 > m200) [trend, tone] = ["상승 추세", "up"];
    else if (m200 && price < m50 && m50 < m200) [trend, tone] = ["하락 추세", "down"];
    else [trend, tone] = ["방향 탐색 (추세 전환 구간)", "flat"];
    const ret1y = ((price - vals[0]) / vals[0]) * 100;
    return { m20, m50, m200, hi, lo, posInRange, above, trend, tone, ret1y };
  }, [data, price]);

  return (
    <Panel id="chartcheck" title="차트 체크" en="이동평균 · 52주 위치" className="scroll-mt-36">
      {loading || !c ? (
        <Skeleton className="h-40 w-full" />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <p className={cn("text-[19px] font-bold", c.tone === "up" ? "text-up" : c.tone === "down" ? "text-down" : "text-fg")}>{c.trend}</p>
            <p className="text-xs text-fg-subtle">
              1년 수익률 <span className={cn("num font-medium", c.ret1y >= 0 ? "text-up" : "text-down")}>{fmtPct(c.ret1y, 1)}</span>
            </p>
          </div>

          <div>
            <div className="relative h-2 rounded-full bg-surface-3">
              <span className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-accent" style={{ left: `${Math.min(Math.max(c.posInRange, 0), 100)}%` }} />
            </div>
            <p className="num mt-1.5 flex justify-between text-2xs text-fg-subtle">
              <span>52주 최저 {fmtPriceBare(c.lo, currency)}</span>
              <span className="font-medium text-accent">현재 위치 {c.posInRange.toFixed(0)}%</span>
              <span>52주 최고 {fmtPriceBare(c.hi, currency)}</span>
            </p>
          </div>

          <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-md border border-line bg-line text-center">
            {[
              ["20일선", c.m20],
              ["50일선", c.m50],
              ["200일선", c.m200],
            ].map(([l, v]) => {
              const above = v !== null && price >= (v as number);
              return (
                <div key={l as string} className="bg-surface px-2 py-2.5">
                  <dt className="text-2xs text-fg-subtle">{l}</dt>
                  <dd className="num text-[14px] font-semibold text-fg">{v === null ? "-" : fmtPriceBare(v as number, currency)}</dd>
                  <dd className={cn("text-[10.5px]", above ? "text-up" : "text-down")}>{v === null ? "" : above ? "위" : "아래"}</dd>
                </div>
              );
            })}
          </dl>

          <p className="rounded-md bg-surface-2 p-3 text-[13px] leading-relaxed text-fg-muted">
            <b className="font-semibold text-fg">재검토 기준</b>{" "}
            {c.m200 && price >= c.m200
              ? `200일선(${fmtPriceBare(c.m200, currency)})을 종가 기준으로 이탈하면 장기 추세가 꺾인 것으로 보고 시나리오를 다시 점검합니다.`
              : `200일선(${c.m200 ? fmtPriceBare(c.m200, currency) : "-"})을 회복하기 전까지는 반등을 추세 전환으로 보지 않습니다.`}{" "}
            {c.posInRange > 85 ? "52주 고점 근처라 좋은 뉴스의 상당 부분이 이미 가격에 들어와 있을 수 있습니다." : c.posInRange < 20 ? "52주 저점 근처라 나쁜 뉴스가 상당 부분 반영돼 있을 수 있습니다." : ""}
          </p>
          <p className="text-2xs text-fg-subtle">일봉 종가로 자동 계산합니다. 매물대 계산은 하지 않습니다.</p>
        </div>
      )}
    </Panel>
  );
}
