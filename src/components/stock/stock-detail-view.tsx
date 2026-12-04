"use client";

import Link from "next/link";
import { LiveSymbolChart } from "@/components/common/tradingview";
import { universeByTicker } from "@/lib/kr-universe";
import { PriceCell } from "@/components/common/price-cell";
import { ChevronRight } from "lucide-react";
import { stockService } from "@/lib/services";
import { useAsync } from "@/hooks/use-async";
import { cn, fmtMarketCap, fmtNum, fmtPriceBare, fmtTradingValue, fmtVolume } from "@/lib/utils";
import { Change, ErrorState, MetaLine, NoData, Panel } from "@/components/common/primitives";
import { StancePill } from "@/components/common/stance";
import { AskPBLink, WatchButton } from "@/components/common/actions";
import { StockPriceChart } from "@/components/common/charts";
import { NewsList } from "@/components/common/news-list";
import { Badge } from "@/components/ui/badge";
import { Skeleton, SkeletonLines } from "@/components/ui/skeleton";
import { ChartCheck, VerdictSection } from "./verdict";
import { AIInvestmentView, BullBearSection, CatalystSection, ConsensusSection, FinalComment, FundamentalSection, ValuationSection } from "./stock-sections";

const SECTIONS = [
  { id: "verdict", label: "PB 판단" },
  { id: "chart", label: "차트" },
  { id: "ai-view", label: "상세 분석" },
  { id: "profile", label: "기업 개요" },
  { id: "news", label: "이슈·뉴스" },
  { id: "fundamental", label: "재무" },
  { id: "valuation", label: "밸류에이션" },
  { id: "consensus", label: "컨센서스" },
  { id: "bullbear", label: "Bull·Bear" },
  { id: "catalysts", label: "이벤트" },
  { id: "final", label: "종합 코멘트" },
];

export function StockDetailView({ ticker }: { ticker: string }) {
  const { data, loading, error, reload } = useAsync(() => stockService.detail(ticker), [ticker]);

  if (error) return <ErrorState error={error} onRetry={reload} className="rounded-lg border border-line" />;
  if (loading)
    return (
      <div className="space-y-5">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-12 w-72" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-64 w-full" />
        <SkeletonLines lines={6} />
      </div>
    );
  if (!data) return <NoData label="종목 정보를 찾을 수 없습니다" reason="티커를 확인하거나 상단 검색창에서 다시 검색해 보세요." />;

  const d = data.data;
  const s = d.summary;
  const prevClose = s.price - s.change;
  const stats = [
    { l: "시가총액", v: fmtMarketCap(s.marketCap, s.currency) },
    { l: "거래량", v: fmtVolume(s.volume) },
    { l: "거래대금", v: fmtTradingValue(s.tradingValue, s.currency) },
    { l: "PB 판단", v: d.verdict?.strategy ?? "-" },
    { l: "종목 성격", v: d.verdict?.profile ?? "-" },
    { l: "PER", v: d.valuation?.per ? `${fmtNum(d.valuation.per, 1)}배` : "-" },
    { l: "PBR", v: d.valuation?.pbr ? `${fmtNum(d.valuation.pbr, 2)}배` : "-" },
    { l: "배당수익률", v: d.valuation?.dividendYield ? `${fmtNum(d.valuation.dividendYield, 2)}%` : "-" },
  ];

  return (
    <div className="space-y-6">
      {/* 헤더 */}
      <div>
        <nav aria-label="경로" className="mb-3 flex items-center gap-1 text-xs text-fg-subtle">
          <Link href="/stocks/" className="hover:text-fg">
            종목 분석
          </Link>
          <ChevronRight className="size-3" />
          <span>{s.name}</span>
        </nav>
        {universeByTicker.has(s.ticker) && (
          <Link
            href={`/pb/${s.ticker}/`}
            className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-line-strong bg-surface-2 px-4 py-3 hover:border-fg-subtle"
          >
            <span className="text-sm text-fg">
              <span className="font-semibold">오늘 아침 PB 판단 보기</span>
              <span className="ml-2 text-fg-muted">실제 공시·실적·뉴스로 매일 갱신됩니다. 이 화면의 시세·지표는 예시입니다.</span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-fg-muted" aria-hidden />
          </Link>
        )}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[28px] font-bold leading-tight tracking-[-0.025em] text-fg">{s.name}</h1>
              <span className="num text-sm text-fg-subtle">{s.ticker}</span>
              <Badge tone={s.country === "KR" ? "neutral" : "accent"}>{s.market}</Badge>
              <Badge tone="outline">{s.sector}</Badge>
              {d.aiView && <StancePill stance={d.aiView.stance} className="ml-1" />}
            </div>
            <p className="text-xs text-fg-subtle">{s.nameEn}</p>
            {s.priceHidden ? (
              <p className="mt-3 text-sm text-fg-muted">
                <PriceCell s={s} className="text-sm" /> {s.country === "US" ? "· 아래 실시간 차트에서도 볼 수 있어요" : ""}
              </p>
            ) : (
              <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <p className={cn("num text-[34px] font-semibold leading-none", s.change > 0 ? "text-up" : s.change < 0 ? "text-down" : "text-fg")}>
                  {fmtPriceBare(s.price, s.currency)}
                  <span className="ml-1 text-base font-normal text-fg-subtle">{s.currency === "KRW" ? "원" : "USD"}</span>
                </p>
                <Change value={s.change} pct={s.changePct} decimals={s.currency === "KRW" ? 0 : 2} className="text-base" />
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <WatchButton ticker={s.ticker} name={s.name} />
            <AskPBLink context={{ type: "stock", id: s.ticker, label: s.name }} variant="primary" label={`${s.name} 질문하기`} />
          </div>
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-4 xl:grid-cols-8">
          {stats.map((st) => (
            <div key={st.l} className="bg-surface px-3 py-2.5">
              <dt className="text-2xs text-fg-subtle">{st.l}</dt>
              <dd className="num mt-0.5 truncate text-[13.5px] font-medium text-fg">{st.v}</dd>
            </div>
          ))}
        </dl>
        <MetaLine meta={data.meta} className="mt-2" />
      </div>

      {/* 섹션 내비게이션 */}
      <nav aria-label="종목 분석 섹션" className="sticky top-[88px] z-30 -mx-4 border-b border-line bg-bg/95 px-4 backdrop-blur lg:-mx-6 lg:px-6">
        <ul className="flex gap-5 overflow-x-auto scrollbar-none">
          {SECTIONS.map((x) => (
            <li key={x.id}>
              <a href={`#${x.id}`} className="block whitespace-nowrap py-2.5 text-[13px] font-medium text-fg-muted hover:text-fg">
                {x.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <VerdictSection v={d.verdict} name={s.name} ticker={s.ticker} price={s.price} currency={s.currency} />

      <div id="chart" className="grid scroll-mt-36 gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        {s.country === "US" ? (
          <Panel title="실시간 차트" en="Live · TradingView">
            <LiveSymbolChart ticker={s.ticker} />
          </Panel>
        ) : (
          <Panel title="주가 차트" en="Price · 예시">
            <StockPriceChart ticker={s.ticker} currency={s.currency} prevClose={prevClose} />
          </Panel>
        )}
        <ChartCheck ticker={s.ticker} price={s.price} currency={s.currency} />
      </div>

      <AIInvestmentView v={d.aiView} name={s.name} />

      <div id="profile" className="scroll-mt-36">
        <Panel title="기업 개요" en="Company profile">
          <p className="text-[13.5px] leading-[1.75] text-fg-muted">{d.profile.description}</p>
          {d.profile.businesses.length > 0 ? (
            <div className="mt-4">
              <p className="mb-2 text-xs font-semibold text-fg">주요 사업 (매출 비중)</p>
              <ul className="space-y-2">
                {d.profile.businesses.map((b) => (
                  <li key={b.name}>
                    <div className="flex items-baseline justify-between text-[13px]">
                      <span className="text-fg">
                        {b.name} {b.note && <span className="text-2xs text-fg-subtle">{b.note}</span>}
                      </span>
                      {b.share !== undefined && <span className="num text-fg-muted">{b.share}%</span>}
                    </div>
                    {b.share !== undefined && (
                      <div className="mt-1 h-1.5 rounded-sm bg-surface-3">
                        <div className="h-full rounded-sm bg-chart-1" style={{ width: `${Math.min(b.share, 100)}%`, background: "var(--chart-1)" }} />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
              <dl className="mt-4 grid grid-cols-2 gap-2 text-xs">
                {d.profile.founded && (
                  <div>
                    <dt className="text-fg-subtle">설립</dt>
                    <dd className="text-fg-muted">{d.profile.founded}</dd>
                  </div>
                )}
                {d.profile.headquarters && (
                  <div>
                    <dt className="text-fg-subtle">본사</dt>
                    <dd className="text-fg-muted">{d.profile.headquarters}</dd>
                  </div>
                )}
                {d.profile.employees && (
                  <div>
                    <dt className="text-fg-subtle">임직원</dt>
                    <dd className="num text-fg-muted">약 {fmtNum(d.profile.employees)}명</dd>
                  </div>
                )}
                {d.profile.fiscalYearEnd && (
                  <div>
                    <dt className="text-fg-subtle">결산월</dt>
                    <dd className="text-fg-muted">{d.profile.fiscalYearEnd}</dd>
                  </div>
                )}
              </dl>
            </div>
          ) : (
            <p className="mt-4 rounded-md bg-surface-2 p-3 text-xs text-fg-subtle">사업부문 데이터 없음 — 공시 데이터 연동 후 제공됩니다.</p>
          )}
        </Panel>
      </div>

      <Panel id="news" title="주요 이슈 및 뉴스 분석" en="News & Issues" className="scroll-mt-36">
        <NewsList query={{ ticker: s.ticker }} showTickers={false} allowTimeline emptyText={`${s.name} 관련 뉴스가 없습니다`} />
      </Panel>

      <FundamentalSection f={d.financials} />
      <ValuationSection v={d.valuation} name={s.name} />
      <ConsensusSection c={d.consensus} price={s.price} currency={s.currency} />
      <BullBearSection bb={d.bullBear} />
      <CatalystSection events={d.catalysts} />
      <FinalComment d={d} />
    </div>
  );
}
