"use client";

import Link from "next/link";
import type { KrMarketMap, KrRankItem } from "@/lib/types";
import { marketService } from "@/lib/services";
import { hasStockPage } from "@/lib/services/registry";
import { useAsync } from "@/hooks/use-async";
import { cn, fmtKrwEok, fmtNum, fmtTime } from "@/lib/utils";
import { Change, ErrorState, Panel } from "@/components/common/primitives";
import { ShareButton } from "@/components/common/share";
import { Skeleton, SkeletonLines } from "@/components/ui/skeleton";

const REGIME_TONE = { strong: "text-up", weak: "text-down", rotation: "text-warn" } as const;
const REGIME_SHORT = { strong: "강세장", weak: "약세장", rotation: "쏠림 장세" } as const;

function StockName({ ticker, name }: { ticker: string; name: string }) {
  return hasStockPage(ticker) ? (
    <Link href={`/stocks/${ticker}/`} className="truncate font-medium text-fg hover:text-accent">
      {name}
    </Link>
  ) : (
    <span className="truncate font-medium text-fg">{name}</span>
  );
}

function RankList({ items, highlight, showValue, limit = 5 }: { items: KrRankItem[]; highlight?: string[]; showValue?: boolean; limit?: number }) {
  return (
    <ol className="space-y-1.5">
      {items.slice(0, limit).map((it, i) => {
        const hot = highlight && it.themes.some((t) => highlight.some((h) => h.includes(t) || t.includes(h.split("·")[0])));
        return (
          <li key={it.ticker} className={cn("grid grid-cols-[1rem_minmax(0,1fr)_auto] items-baseline gap-2 text-[13px]", hot && "rounded-sm bg-accent-soft/70 -mx-1 px-1")}>
            <span className="num text-2xs text-fg-subtle">{i + 1}</span>
            <span className="flex min-w-0 items-baseline gap-1.5">
              <StockName ticker={it.ticker} name={it.name} />
              <span className="shrink-0 text-[10.5px] text-fg-subtle">{it.themes[0]}</span>
            </span>
            <span className="text-right">
              {showValue ? (
                <span className="num text-xs text-fg-muted">{fmtKrwEok(it.tradingValue).replace("원", "")}</span>
              ) : (
                <Change pct={it.changePct} showArrow={false} className="text-xs" />
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Breadth({ m }: { m: KrMarketMap }) {
  const up = m.breadth.kospi.up + m.breadth.kosdaq.up;
  const down = m.breadth.kospi.down + m.breadth.kosdaq.down;
  const flat = m.breadth.kospi.flat + m.breadth.kosdaq.flat;
  const total = up + down + flat;
  return (
    <div>
      <div className="flex h-2 overflow-hidden rounded-full" role="img" aria-label={`상승 ${up}, 보합 ${flat}, 하락 ${down}`}>
        <span className="bg-up" style={{ width: `${(up / total) * 100}%` }} />
        <span className="bg-line-strong" style={{ width: `${(flat / total) * 100}%` }} />
        <span className="bg-down" style={{ width: `${(down / total) * 100}%` }} />
      </div>
      <p className="num mt-1.5 flex justify-between text-2xs text-fg-subtle">
        <span>
          상승 <b className="font-semibold text-up">{fmtNum(up)}</b>
        </span>
        <span>보합 {fmtNum(flat)}</span>
        <span>
          하락 <b className="font-semibold text-down">{fmtNum(down)}</b>
        </span>
      </p>
    </div>
  );
}

const STEPS = [
  { t: "조회 상위", q: "사람들이 지금 뭘 보고 있나?" },
  { t: "등락률 상·하위", q: "오늘 센 건 뭐고, 약한 건 뭔가?" },
  { t: "테마별 자금", q: "돈은 어느 테마로 들어오나?" },
  { t: "거래대금 1등", q: "그 테마의 대장은 누구인가?" },
];

/**
 * 국장 지도 — 조회 상위 → 등락률 → 테마 → 거래대금 1등 순서로 시장을 읽고
 * 강세/약세, 주도 섹터, 주도주를 판정한다.
 */
export function KrMarketMapPanel({ variant = "home" }: { variant?: "home" | "full" }) {
  const { data, loading, error, reload } = useAsync(() => marketService.krMap(), []);

  if (error) return <ErrorState error={error} onRetry={reload} className="rounded-lg border border-line" />;
  if (loading || !data)
    return (
      <div className="space-y-4 rounded-lg border border-line p-5">
        <Skeleton className="h-8 w-56" />
        <div className="grid gap-4 md:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <SkeletonLines key={i} lines={6} />
          ))}
        </div>
      </div>
    );

  const m = data.data;
  const v = m.verdict;
  const maxTheme = Math.max(...m.themes.map((t) => t.tradingValue));
  const shareText = `[MY PB 국장 지도 ${m.date.slice(5).replace("-", "/")}] ${v.label}\n주도 섹터: ${v.leadingSectors.join(", ")}\n주도주: ${v.leadingStock.name}\n${v.reason}`;

  return (
    <Panel
      id="kr-map"
      title="오늘의 국장 지도"
      en="주도 섹터 · 주도주"
      actions={
        <>
          <span className="num text-2xs text-fg-subtle">{fmtTime(m.asOf)} 장중</span>
          <ShareButton text={shareText} path="/market/#kr-map" size="xs" />
        </>
      }
      flush
    >
      {/* 판정 */}
      <div className="grid gap-5 border-b border-line p-4 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] md:p-5">
        <div>
          <p className={cn("text-[22px] font-bold leading-tight tracking-[-0.025em]", REGIME_TONE[v.regime])}>{REGIME_SHORT[v.regime]}</p>
          <p className="mt-1 text-[15px] font-semibold text-fg">{v.label.split("—")[1]?.trim() ?? v.label}</p>
          <p className="mt-2 text-[13px] leading-relaxed text-fg-muted">{v.reason}</p>
          <div className="mt-3 max-w-md">
            <Breadth m={m} />
          </div>
          <p className="num mt-2 text-2xs text-fg-subtle">
            코스피 <Change pct={m.index.kospi.changePct} showArrow={false} className="text-2xs" /> · 코스닥{" "}
            <Change pct={m.index.kosdaq.changePct} showArrow={false} className="text-2xs" /> · 거래대금 {fmtNum(m.totalValue, 1)}조 · 상한가 {m.breadth.limitUp}
          </p>
        </div>
        <div className="grid content-start gap-3 rounded-md bg-surface-2 p-4">
          <div>
            <p className="text-2xs font-medium text-fg-subtle">주도 섹터</p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {v.leadingSectors.map((s) => (
                <span key={s} className="rounded-sm bg-fg px-2 py-0.5 text-[13px] font-semibold text-bg">
                  {s}
                </span>
              ))}
            </div>
          </div>
          <div>
            <p className="text-2xs font-medium text-fg-subtle">주도주</p>
            <p className="mt-0.5 text-[17px] font-bold text-fg">
              <StockName ticker={v.leadingStock.ticker} name={v.leadingStock.name} />
            </p>
            <p className="text-xs leading-relaxed text-fg-muted">{v.leadingStock.reason}</p>
          </div>
        </div>
      </div>

      {/* 4단계 */}
      <ol className="flex snap-x snap-mandatory gap-px overflow-x-auto bg-line scrollbar-none md:grid md:grid-cols-4 md:overflow-visible" aria-label="시장을 읽는 4단계">
        {STEPS.map((s, i) => (
          <li key={s.t} className="flex w-[82%] shrink-0 snap-start flex-col bg-surface p-4 md:w-auto">
            <p className="flex items-baseline gap-2">
              <span className="num flex size-5 items-center justify-center rounded-full bg-fg text-[11px] font-bold text-bg">{i + 1}</span>
              <span className="text-[13.5px] font-semibold text-fg">{s.t}</span>
            </p>
            <p className="mt-0.5 pl-7 text-2xs text-fg-subtle">{s.q}</p>
            <div className="mt-3 flex-1">
              {i === 0 && <RankList items={m.mostViewed} />}
              {i === 1 && (
                <div className="space-y-3">
                  <RankList items={m.gainers} limit={4} highlight={v.leadingSectors} />
                  <div className="border-t border-dashed border-line pt-2">
                    <RankList items={m.losers} limit={3} />
                  </div>
                </div>
              )}
              {i === 2 && (
                <ul className="space-y-2">
                  {m.themes.map((t) => (
                    <li key={t.id}>
                      <div className="flex items-baseline justify-between text-[12.5px]">
                        <span className={cn("font-medium", v.leadingSectors.includes(t.name) ? "text-fg" : "text-fg-muted")}>{t.name}</span>
                        <Change pct={t.changePct} showArrow={false} className="text-xs" />
                      </div>
                      <div className="mt-0.5 flex items-center gap-2">
                        <span className="h-1.5 flex-1 rounded-full bg-surface-3">
                          <span className={cn("block h-full rounded-full", t.changePct >= 0 ? "bg-up" : "bg-down")} style={{ width: `${(t.tradingValue / maxTheme) * 100}%` }} />
                        </span>
                        <span className="num w-12 text-right text-[10.5px] text-fg-subtle">{fmtNum(t.tradingValue / 10000, 1)}조</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {i === 3 && <RankList items={m.topValue} showValue highlight={v.leadingSectors} />}
            </div>
            <p className="mt-3 border-l-2 border-accent pl-2.5 text-[12.5px] leading-relaxed text-fg">{v.steps[i]}</p>
          </li>
        ))}
      </ol>

      {variant === "full" && (
        <div className="border-t border-line">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-[13px]">
              <thead className="text-left text-2xs text-fg-subtle">
                <tr className="border-b border-line">
                  <th className="px-4 py-2 font-medium">테마</th>
                  <th className="py-2 text-right font-medium">평균 등락</th>
                  <th className="py-2 text-right font-medium">거래대금</th>
                  <th className="py-2 text-center font-medium">상승 종목</th>
                  <th className="px-3 py-2 font-medium">대장 (거래대금 1·2위)</th>
                  <th className="px-4 py-2 font-medium">왜 움직였나</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {m.themes.map((t) => (
                  <tr key={t.id} className="align-top">
                    <td className="px-4 py-2.5 font-medium text-fg">
                      {t.name}
                      {t.streak && <span className="ml-1.5 text-2xs font-normal text-up">{t.streak}일 연속</span>}
                    </td>
                    <td className="py-2.5 text-right">
                      <Change pct={t.changePct} />
                    </td>
                    <td className="num py-2.5 text-right text-fg-muted">{fmtNum(t.tradingValue / 10000, 2)}조</td>
                    <td className="num py-2.5 text-center text-fg-muted">
                      {t.breadth.up}/{t.breadth.total}
                    </td>
                    <td className="px-3 py-2.5">
                      {t.leaders.map((l) => (
                        <p key={l.ticker} className="flex gap-1.5 text-xs">
                          <StockName ticker={l.ticker} name={l.name} />
                          <Change pct={l.changePct} showArrow={false} className="text-2xs" />
                        </p>
                      ))}
                    </td>
                    <td className="max-w-[320px] px-4 py-2.5 text-xs leading-relaxed text-fg-muted">{t.why}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <details className="group border-t border-line px-4 py-3 text-xs text-fg-muted md:px-5">
        <summary className="cursor-pointer list-none font-medium text-fg-subtle hover:text-fg">
          <span className="group-open:hidden">MY PB의 판정 기준 보기</span>
          <span className="hidden group-open:inline">판정 기준 접기</span>
        </summary>
        <ul className="mt-2 grid gap-1.5 leading-relaxed md:grid-cols-3">
          <li>
            <b className="text-fg">강세장</b> 지수 상승 + 상승 종목 비율 55% 이상. <b className="text-fg">약세장</b> 지수 하락 + 상승 비율 40% 이하. 그 사이, 또는 지수와 종목 수가 엇갈리면 <b className="text-fg">쏠림 장세</b>.
          </li>
          <li>
            <b className="text-fg">주도 섹터</b> 테마 거래대금 상위 3위 안 + 평균 등락률 +2% 이상 + 테마 내 상승 종목 70% 이상. 거래대금이 작은 급등은 ‘순환매’로 분류.
          </li>
          <li>
            <b className="text-fg">주도주</b> 주도 섹터 안에서 거래대금 1위이면서 상승 중인 종목. 2위까지 함께 표시해 대장 교체를 추적.
          </li>
        </ul>
        {variant === "home" && (
          <Link href="/market/#kr-map" className="mt-2 inline-block font-medium text-accent hover:underline">
            테마별 상세 보기
          </Link>
        )}
      </details>
    </Panel>
  );
}
