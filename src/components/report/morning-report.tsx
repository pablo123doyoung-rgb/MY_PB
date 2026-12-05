"use client";

import Link from "next/link";
import { ArrowRight, ExternalLink } from "lucide-react";
import { useAsync } from "@/hooks/use-async";
import { changeTone, cn, fmtDateLong } from "@/lib/utils";
import {
  Change,
  EmptyState,
  ErrorState,
  ImpactBadge,
  Sparkline,
} from "@/components/common/primitives";
import { SkeletonLines } from "@/components/ui/skeleton";
import { PositionBadge, type Position } from "@/components/pb/pb-views";
import { NoteView, type MorningNote } from "./note-view";
import { PodcastPlayer, type PodcastData } from "@/components/common/podcast-player";
import type {
  Impact,
  Indicator,
  MarketView,
  Briefing,
  Stance,
} from "@/lib/types";

interface Idx {
  value: number;
  chg1d: number | null;
  chg5d: number | null;
  chg20d: number | null;
}
interface StockLite {
  ticker: string;
  name: string;
  sector: string;
  position: Position;
  previous: Position | null;
  headline: string;
}
interface Report {
  ok: boolean;
  briefingDate: string | null;
  content: {
    briefing: Briefing;
    marketView: MarketView;
    yesterdayCheck: { question: string; answer: string }[];
  } | null;
  kr: {
    date: string;
    kospi: Idx;
    kosdaq: Idx | null;
    foreignNet: { last: number; sum5d: number; streak: number } | null;
    tradingValue: { last: number } | null;
    spark: number[];
  } | null;
  indicators: Indicator[];
  sectors: {
    sector: string;
    position: Position;
    previous: Position | null;
    headline: string;
    leaders: string[];
  }[];
  counts: Record<Position, number>;
  changes: StockLite[];
  topAccumulate: StockLite[];
  topReduce: StockLite[];
  pbDate: string | null;
  picks: {
    id: string;
    headline: string;
    comment: string;
    impact: Impact;
    tickers: string[] | null;
    url: string | null;
  }[];
  official: {
    title: string;
    ticker: string | null;
    url: string | null;
    at: string;
  }[];
}

const STANCE_LABEL: Record<Stance, string> = {
  very_positive: "적극 우호",
  positive: "우호",
  neutral: "중립",
  negative: "경계",
  very_negative: "강한 경계",
};
const eok = (v: number) =>
  `${v > 0 ? "+" : ""}${Math.round(v).toLocaleString("ko-KR")}억`;

function Section({
  n,
  title,
  children,
  aside,
}: {
  n: number;
  title: string;
  children: React.ReactNode;
  aside?: React.ReactNode;
}) {
  return (
    <section className="border-t border-line pt-6">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-[17px] font-bold text-fg">
          {n > 0 && <span className="mr-2 num text-fg-subtle">{n}</span>}
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function IndexRow({ name, idx }: { name: string; idx: Idx }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5">
      <span className="text-sm text-fg-muted">{name}</span>
      <span className="flex items-baseline gap-3">
        <span className="num text-[17px] font-semibold text-fg">
          {idx.value.toLocaleString("ko-KR", { maximumFractionDigits: 2 })}
        </span>
        {idx.chg1d !== null && <Change pct={idx.chg1d} className="text-sm" />}
        <span className="hidden num text-2xs text-fg-subtle sm:inline">
          5일{" "}
          {idx.chg5d !== null
            ? `${idx.chg5d > 0 ? "+" : ""}${idx.chg5d}%`
            : "–"}{" "}
          · 20일{" "}
          {idx.chg20d !== null
            ? `${idx.chg20d > 0 ? "+" : ""}${idx.chg20d}%`
            : "–"}
        </span>
      </span>
    </div>
  );
}

function StockLine({ s }: { s: StockLite }) {
  return (
    <Link
      href={`/pb/${s.ticker}/`}
      className="group flex items-start gap-3 rounded-md px-2 py-2 hover:bg-surface-2"
    >
      <PositionBadge p={s.position} className="mt-0.5" />
      <span className="min-w-0 flex-1">
        <span className="text-sm font-semibold text-fg">{s.name}</span>
        <span className="ml-1.5 text-2xs text-fg-subtle">{s.sector}</span>
        <span className="mt-0.5 block text-[13px] leading-relaxed text-fg-muted">
          {s.headline}
        </span>
      </span>
      <ArrowRight
        className="mt-1 size-3.5 shrink-0 text-fg-subtle opacity-0 group-hover:opacity-100"
        aria-hidden
      />
    </Link>
  );
}

export function MorningReport() {
  const { data, loading, error, reload } = useAsync<Report>(async () => {
    const r = await fetch("/api/live/report", { cache: "no-store" });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json();
  }, []);

  if (loading)
    return <SkeletonLines lines={14} className="mx-auto max-w-[720px]" />;
  if (error || !data) return <ErrorState error={error} onRetry={reload} />;
  if (!data.ok)
    return (
      <EmptyState
        title="리포트를 만들 데이터가 아직 없어요"
        description="데이터 수집이 끝나면 매일 아침 여기에 리포트가 올라옵니다."
      />
    );

  const b = data.content?.briefing;
  const mv = data.content?.marketView;
  let n = 0;

  const note = (data.content as { note?: MorningNote } | null)?.note;
  const podcast = (data.content as { podcast?: PodcastData } | null)?.podcast;
  if (note) {
    return (
      <article className="mx-auto max-w-[760px] pb-16">
        <header className="pb-6">
          <p className="text-sm text-fg-subtle">
            {fmtDateLong(note.date)} · 장 시작 전 PB 모닝 노트
          </p>
          <h1 className="mt-2 text-[27px] font-bold leading-snug tracking-tight text-fg sm:text-[32px]">
            {note.title}
          </h1>
          {note.oneLiner && (
            <p className="mt-3 text-[16.5px] leading-relaxed text-fg-muted">
              {note.oneLiner}
            </p>
          )}
          {podcast?.date === note.date && (
            <div className="mt-5">
              <PodcastPlayer p={podcast} />
            </div>
          )}
        </header>
        <NoteView
          note={note}
          marketBlock={
            <div className="space-y-8">
              {(data.kr || data.indicators.length > 0) && (
                <Section
                  n={0}
                  title="어제 시장 마감"
                  aside={
                    data.kr && (
                      <span className="text-2xs text-fg-subtle">
                        {data.kr.date} 종가
                      </span>
                    )
                  }
                >
                  {data.kr && (
                    <div className="grid gap-x-8 sm:grid-cols-[1fr_auto]">
                      <div className="divide-y divide-line">
                        <IndexRow name="코스피" idx={data.kr.kospi} />
                        {data.kr.kosdaq && (
                          <IndexRow name="코스닥" idx={data.kr.kosdaq} />
                        )}
                        {data.kr.foreignNet && (
                          <div className="flex items-baseline justify-between gap-3 py-1.5">
                            <span className="text-sm text-fg-muted">
                              외국인 (코스피)
                            </span>
                            <span className="flex items-baseline gap-3">
                              <span
                                className={cn(
                                  "num text-[15px] font-semibold",
                                  data.kr.foreignNet.last >= 0
                                    ? "text-up"
                                    : "text-down",
                                )}
                              >
                                {eok(data.kr.foreignNet.last)}
                              </span>
                              <span className="num text-2xs text-fg-subtle">
                                5일 {eok(data.kr.foreignNet.sum5d)} ·{" "}
                                {Math.abs(data.kr.foreignNet.streak)}일 연속{" "}
                                {data.kr.foreignNet.streak >= 0
                                  ? "순매수"
                                  : "순매도"}
                              </span>
                            </span>
                          </div>
                        )}
                        {data.kr.tradingValue && (
                          <div className="flex items-baseline justify-between gap-3 py-1.5">
                            <span className="text-sm text-fg-muted">
                              거래대금 (코스피)
                            </span>
                            <span className="num text-[15px] font-semibold text-fg">
                              {(data.kr.tradingValue.last / 10000).toFixed(1)}조
                            </span>
                          </div>
                        )}
                      </div>
                      {data.kr.spark.length > 5 && (
                        <div className="hidden flex-col items-end justify-center sm:flex">
                          <Sparkline
                            data={data.kr.spark}
                            tone={changeTone(data.kr.kospi.chg20d ?? 0)}
                            width={150}
                            height={56}
                          />
                          <span className="mt-1 text-2xs text-fg-subtle">
                            코스피 최근 30거래일
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                  {data.indicators.length > 0 && (
                    <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3">
                      {data.indicators.map((i) => (
                        <div
                          key={i.id}
                          className="flex items-baseline justify-between gap-2 border-b border-line pb-1.5"
                        >
                          <span className="truncate text-xs text-fg-muted">
                            {i.name}
                          </span>
                          <span className="flex items-baseline gap-1.5">
                            <span className="num text-sm font-medium text-fg">
                              {i.value.toLocaleString("ko-KR", {
                                maximumFractionDigits: i.decimals,
                              })}
                              {i.unit === "%" ? "%" : ""}
                            </span>
                            <Change
                              value={
                                i.changeUnit === "bp" ? i.change : undefined
                              }
                              pct={
                                i.changeUnit === "bp" ? undefined : i.changePct
                              }
                              unit={i.changeUnit === "bp" ? "bp" : undefined}
                              showArrow={false}
                              className="text-2xs"
                            />
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </Section>
              )}
            </div>
          }
          extra={
            <div className="space-y-8">
              {data.sectors.length > 0 && (
                <Section
                  n={0}
                  title="섹터별 투자의견"
                  aside={
                    <span className="flex gap-3">
                      <Link
                        href="/map/"
                        className="text-xs font-medium text-fg-muted hover:text-fg"
                      >
                        섹터 맵으로 보기
                      </Link>
                      <Link
                        href="/pb/"
                        className="text-xs font-medium text-fg-muted hover:text-fg"
                      >
                        투자의견 전체
                      </Link>
                    </span>
                  }
                >
                  <p className="mb-3 text-[13px] text-fg-subtle">
                    오늘 판단한 종목{" "}
                    {data.counts.accumulate +
                      data.counts.hold +
                      data.counts.reduce}
                    개 중 비중확대 {data.counts.accumulate} · 중립{" "}
                    {data.counts.hold} · 비중축소 {data.counts.reduce}
                  </p>
                  <div className="divide-y divide-line rounded-lg border border-line">
                    {data.sectors.map((s) => (
                      <Link
                        key={s.sector}
                        href={`/pb/?sector=${encodeURIComponent(s.sector)}`}
                        className="flex items-start gap-3 px-3.5 py-2.5 hover:bg-surface-2"
                      >
                        <span className="w-[88px] shrink-0 pt-0.5 text-sm font-semibold text-fg">
                          {s.sector}
                        </span>
                        <PositionBadge p={s.position} className="mt-0.5" />
                        <span className="min-w-0 flex-1 text-[13px] leading-relaxed text-fg-muted">
                          {s.headline}
                        </span>
                      </Link>
                    ))}
                  </div>
                </Section>
              )}
              {(data.changes.length > 0 ||
                data.topAccumulate.length > 0 ||
                data.topReduce.length > 0) && (
                <Section n={0} title="종목 투자의견 — 바뀐 것과 눈여겨볼 것">
                  {data.changes.length > 0 && (
                    <>
                      <h3 className="mb-1 text-xs font-semibold text-fg-subtle">
                        직전과 의견이 바뀐 종목
                      </h3>
                      <div className="mb-4">
                        {data.changes.slice(0, 8).map((s) => (
                          <StockLine key={s.ticker} s={s} />
                        ))}
                      </div>
                    </>
                  )}
                  {data.topAccumulate.length > 0 && (
                    <>
                      <h3 className="mb-1 text-xs font-semibold text-fg-subtle">
                        근거가 충분한 비중확대
                      </h3>
                      <div className="mb-4">
                        {data.topAccumulate.map((s) => (
                          <StockLine key={s.ticker} s={s} />
                        ))}
                      </div>
                    </>
                  )}
                  {data.topReduce.length > 0 && (
                    <>
                      <h3 className="mb-1 text-xs font-semibold text-fg-subtle">
                        조심해서 볼 종목
                      </h3>
                      <div>
                        {data.topReduce.map((s) => (
                          <StockLine key={s.ticker} s={s} />
                        ))}
                      </div>
                    </>
                  )}
                </Section>
              )}
              {data.picks.length > 0 && (
                <Section n={0} title="주요 뉴스와 PB 코멘트">
                  <div className="space-y-4">
                    {data.picks.slice(0, 6).map((p) => (
                      <div key={p.id}>
                        <div className="flex items-start gap-2">
                          <ImpactBadge impact={p.impact} className="mt-0.5" />
                          <h3 className="text-[15px] font-semibold leading-snug text-fg">
                            {p.url ? (
                              <a
                                href={p.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="hover:underline"
                              >
                                {p.headline}
                              </a>
                            ) : (
                              p.headline
                            )}
                          </h3>
                        </div>
                        <p className="mt-1 text-sm leading-relaxed text-fg-muted">
                          {p.comment}
                        </p>
                      </div>
                    ))}
                  </div>
                </Section>
              )}
              {data.official.length > 0 && (
                <Section n={0} title="눈여겨볼 공시 (코스피)">
                  <ul className="space-y-1.5">
                    {data.official.map((f, i) => (
                      <li key={i} className="text-sm leading-relaxed">
                        {f.url ? (
                          <a
                            href={f.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-start gap-1 text-fg-muted hover:text-fg"
                          >
                            {f.title}
                            <ExternalLink
                              className="mt-1 size-3 shrink-0"
                              aria-hidden
                            />
                          </a>
                        ) : (
                          <span className="text-fg-muted">{f.title}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </Section>
              )}
            </div>
          }
        />
        <p className="mt-10 border-t border-line pt-5 text-2xs leading-relaxed text-fg-subtle">
          이 노트는 공개된 지표·공시·뉴스를 바탕으로 AI가 작성한 참고
          자료입니다. 개인의 투자 성향·자금 사정을 고려한 권유가 아니며 수익을
          보장하지 않습니다. 투자 판단과 책임은 본인에게 있습니다.
        </p>
      </article>
    );
  }

  return (
    <article className="mx-auto max-w-[720px] pb-16">
      {/* 레터 머리 */}
      <header className="pb-6">
        <p className="text-sm text-fg-subtle">
          {data.briefingDate
            ? fmtDateLong(data.briefingDate)
            : fmtDateLong(new Date().toISOString())}{" "}
          · 장 시작 전
        </p>
        <h1 className="mt-2 text-[26px] font-bold leading-snug tracking-tight text-fg sm:text-[30px]">
          {b?.title ?? "오늘의 모닝 리포트"}
        </h1>
        {b?.oneLiner && (
          <p className="mt-3 text-[16px] leading-relaxed text-fg-muted">
            {b.oneLiner}
          </p>
        )}
        {mv && (
          <div className="mt-5 rounded-lg bg-surface-2 px-4 py-3.5">
            <p className="text-2xs font-semibold text-fg-subtle">
              오늘 PB 시각 · {STANCE_LABEL[mv.stance]}
            </p>
            <p className="mt-1 text-[15px] font-semibold leading-relaxed text-fg">
              {mv.headline}
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-fg-muted">
              {mv.comment}
            </p>
          </div>
        )}
      </header>

      <div className="space-y-8">
        {/* 1. 어제 시장 */}
        {(data.kr || data.indicators.length > 0) && (
          <Section
            n={++n}
            title="어제 시장 마감"
            aside={
              data.kr && (
                <span className="text-2xs text-fg-subtle">
                  {data.kr.date} 종가
                </span>
              )
            }
          >
            {data.kr && (
              <div className="grid gap-x-8 sm:grid-cols-[1fr_auto]">
                <div className="divide-y divide-line">
                  <IndexRow name="코스피" idx={data.kr.kospi} />
                  {data.kr.kosdaq && (
                    <IndexRow name="코스닥" idx={data.kr.kosdaq} />
                  )}
                  {data.kr.foreignNet && (
                    <div className="flex items-baseline justify-between gap-3 py-1.5">
                      <span className="text-sm text-fg-muted">
                        외국인 (코스피)
                      </span>
                      <span className="flex items-baseline gap-3">
                        <span
                          className={cn(
                            "num text-[15px] font-semibold",
                            data.kr.foreignNet.last >= 0
                              ? "text-up"
                              : "text-down",
                          )}
                        >
                          {eok(data.kr.foreignNet.last)}
                        </span>
                        <span className="num text-2xs text-fg-subtle">
                          5일 {eok(data.kr.foreignNet.sum5d)} ·{" "}
                          {Math.abs(data.kr.foreignNet.streak)}일 연속{" "}
                          {data.kr.foreignNet.streak >= 0 ? "순매수" : "순매도"}
                        </span>
                      </span>
                    </div>
                  )}
                  {data.kr.tradingValue && (
                    <div className="flex items-baseline justify-between gap-3 py-1.5">
                      <span className="text-sm text-fg-muted">
                        거래대금 (코스피)
                      </span>
                      <span className="num text-[15px] font-semibold text-fg">
                        {(data.kr.tradingValue.last / 10000).toFixed(1)}조
                      </span>
                    </div>
                  )}
                </div>
                {data.kr.spark.length > 5 && (
                  <div className="hidden flex-col items-end justify-center sm:flex">
                    <Sparkline
                      data={data.kr.spark}
                      tone={changeTone(data.kr.kospi.chg20d ?? 0)}
                      width={150}
                      height={56}
                    />
                    <span className="mt-1 text-2xs text-fg-subtle">
                      코스피 최근 30거래일
                    </span>
                  </div>
                )}
              </div>
            )}
            {data.indicators.length > 0 && (
              <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3">
                {data.indicators.map((i) => (
                  <div
                    key={i.id}
                    className="flex items-baseline justify-between gap-2 border-b border-line pb-1.5"
                  >
                    <span className="truncate text-xs text-fg-muted">
                      {i.name}
                    </span>
                    <span className="flex items-baseline gap-1.5">
                      <span className="num text-sm font-medium text-fg">
                        {i.value.toLocaleString("ko-KR", {
                          maximumFractionDigits: i.decimals,
                        })}
                        {i.unit === "%" ? "%" : ""}
                      </span>
                      <Change
                        value={i.changeUnit === "bp" ? i.change : undefined}
                        pct={i.changeUnit === "bp" ? undefined : i.changePct}
                        unit={i.changeUnit === "bp" ? "bp" : undefined}
                        showArrow={false}
                        className="text-2xs"
                      />
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Section>
        )}

        {/* 2. 밤사이 핵심 */}
        {b && (
          <Section n={++n} title="밤사이 꼭 알아야 할 것">
            {b.executiveSummary?.length > 0 && (
              <ul className="space-y-2">
                {b.executiveSummary.map((s, i) => (
                  <li
                    key={i}
                    className="flex gap-2.5 text-[15px] leading-relaxed text-fg"
                  >
                    <span
                      className="mt-2.5 size-1.5 shrink-0 rounded-full bg-fg"
                      aria-hidden
                    />
                    {s}
                  </li>
                ))}
              </ul>
            )}
            {b.topIssues?.length > 0 && (
              <div className="mt-5 space-y-4">
                {b.topIssues.slice(0, 4).map((t, i) => (
                  <div key={i}>
                    <div className="flex items-start gap-2">
                      <ImpactBadge impact={t.impact} className="mt-0.5" />
                      <h3 className="text-[15px] font-semibold leading-snug text-fg">
                        {t.title}
                      </h3>
                    </div>
                    <p className="mt-1 text-sm leading-relaxed text-fg-muted">
                      {t.detail}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Section>
        )}

        {/* 3. 섹터 뷰 */}
        {data.sectors.length > 0 && (
          <Section
            n={++n}
            title="섹터별 투자의견"
            aside={
              <span className="flex gap-3">
                <Link
                  href="/map/"
                  className="text-xs font-medium text-fg-muted hover:text-fg"
                >
                  섹터 맵으로 보기
                </Link>
                <Link
                  href="/pb/"
                  className="text-xs font-medium text-fg-muted hover:text-fg"
                >
                  투자의견 전체
                </Link>
              </span>
            }
          >
            <p className="mb-3 text-[13px] text-fg-subtle">
              오늘 판단한 종목{" "}
              {data.counts.accumulate + data.counts.hold + data.counts.reduce}개
              중 비중확대 {data.counts.accumulate} · 중립{" "}
              {data.counts.hold} · 비중축소 {data.counts.reduce}
            </p>
            <div className="divide-y divide-line rounded-lg border border-line">
              {data.sectors.map((s) => (
                <Link
                  key={s.sector}
                  href={`/pb/?sector=${encodeURIComponent(s.sector)}`}
                  className="flex items-start gap-3 px-3.5 py-2.5 hover:bg-surface-2"
                >
                  <span className="w-[88px] shrink-0 pt-0.5 text-sm font-semibold text-fg">
                    {s.sector}
                  </span>
                  <PositionBadge p={s.position} className="mt-0.5" />
                  <span className="min-w-0 flex-1 text-[13px] leading-relaxed text-fg-muted">
                    {s.headline}
                  </span>
                </Link>
              ))}
            </div>
          </Section>
        )}

        {/* 4. 포지션 변화 */}
        {(data.changes.length > 0 ||
          data.topAccumulate.length > 0 ||
          data.topReduce.length > 0) && (
          <Section n={++n} title="종목 투자의견 — 바뀐 것과 눈여겨볼 것">
            {data.changes.length > 0 && (
              <>
                <h3 className="mb-1 text-xs font-semibold text-fg-subtle">
                  직전과 의견이 바뀐 종목
                </h3>
                <div className="mb-4">
                  {data.changes.slice(0, 8).map((s) => (
                    <StockLine key={s.ticker} s={s} />
                  ))}
                </div>
              </>
            )}
            {data.topAccumulate.length > 0 && (
              <>
                <h3 className="mb-1 text-xs font-semibold text-fg-subtle">
                  근거가 충분한 비중확대
                </h3>
                <div className="mb-4">
                  {data.topAccumulate.map((s) => (
                    <StockLine key={s.ticker} s={s} />
                  ))}
                </div>
              </>
            )}
            {data.topReduce.length > 0 && (
              <>
                <h3 className="mb-1 text-xs font-semibold text-fg-subtle">
                  조심해서 볼 종목
                </h3>
                <div>
                  {data.topReduce.map((s) => (
                    <StockLine key={s.ticker} s={s} />
                  ))}
                </div>
              </>
            )}
          </Section>
        )}

        {/* 5. 뉴스 */}
        {data.picks.length > 0 && (
          <Section n={++n} title="주요 뉴스와 PB 코멘트">
            <div className="space-y-4">
              {data.picks.slice(0, 6).map((p) => (
                <div key={p.id}>
                  <div className="flex items-start gap-2">
                    <ImpactBadge impact={p.impact} className="mt-0.5" />
                    <h3 className="text-[15px] font-semibold leading-snug text-fg">
                      {p.url ? (
                        <a
                          href={p.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:underline"
                        >
                          {p.headline}
                        </a>
                      ) : (
                        p.headline
                      )}
                    </h3>
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-fg-muted">
                    {p.comment}
                  </p>
                </div>
              ))}
            </div>
          </Section>
        )}

        {/* 6. 오늘 체크 */}
        {b && (b.risks?.length > 0 || b.framework?.whatsNext) && (
          <Section n={++n} title="오늘 장에서 확인할 것">
            {b.framework?.whatsNext && (
              <p className="text-[15px] leading-relaxed text-fg">
                {b.framework.whatsNext}
              </p>
            )}
            {mv?.shortTermOutlook && (
              <p className="mt-2 text-sm leading-relaxed text-fg-muted">
                {mv.shortTermOutlook}
              </p>
            )}
            {b.risks?.length > 0 && (
              <ul className="mt-3 space-y-1.5">
                {b.risks.map((r, i) => (
                  <li
                    key={i}
                    className="flex gap-2 text-sm leading-relaxed text-fg-muted"
                  >
                    <span className="shrink-0 font-semibold text-fg">
                      리스크
                    </span>
                    {r}
                  </li>
                ))}
              </ul>
            )}
          </Section>
        )}

        {/* 7. 공시 */}
        {data.official.length > 0 && (
          <Section n={++n} title="눈여겨볼 공시 (코스피)">
            <ul className="space-y-1.5">
              {data.official.map((f, i) => (
                <li key={i} className="text-sm leading-relaxed">
                  {f.url ? (
                    <a
                      href={f.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-start gap-1 text-fg-muted hover:text-fg"
                    >
                      {f.title}
                      <ExternalLink
                        className="mt-1 size-3 shrink-0"
                        aria-hidden
                      />
                    </a>
                  ) : (
                    <span className="text-fg-muted">{f.title}</span>
                  )}
                </li>
              ))}
            </ul>
          </Section>
        )}

        {!b && data.sectors.length === 0 && (
          <EmptyState
            title="오늘 리포트가 아직 준비 중이에요"
            description="매일 아침 6시 무렵 데이터 수집과 판단이 끝나면 채워집니다."
          />
        )}

        <p className="border-t border-line pt-5 text-2xs leading-relaxed text-fg-subtle">
          이 리포트는 공개된 지표·공시·뉴스를 바탕으로 AI가 작성한 참고
          자료이며, 특정 종목의 매수·매도를 권유하지 않습니다. 투자 판단과
          책임은 본인에게 있습니다.
        </p>
      </div>
    </article>
  );
}
