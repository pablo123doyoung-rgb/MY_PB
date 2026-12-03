"use client";

import { useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CalendarDays, ChevronLeft, ChevronRight, Clock, Printer } from "lucide-react";
import type { Briefing, BriefingType } from "@/lib/types";
import { briefingService } from "@/lib/services";
import { useAsync } from "@/hooks/use-async";
import { BRIEFING_TYPE_LABEL, BRIEFING_TYPES } from "@/lib/mock/briefings";
import { DEMO_TODAY } from "@/lib/mock/clock";
import { cn, fmtDate, fmtDateLong, fmtDateTime, STANCE_LABEL } from "@/lib/utils";
import { Disclaimer, EmptyState, ErrorState, ImpactBadge, StockChip } from "@/components/common/primitives";
import { FourQuestions, StanceScale, StancePill } from "@/components/common/stance";
import { AskPBLink } from "@/components/common/actions";
import { Skeleton, SkeletonLines } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { DayFlowSection } from "@/components/flow/flow-view";

export function BriefingView() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const idParam = params.get("id");
  const date = params.get("date") ?? idParam?.slice(0, 10) ?? DEMO_TODAY;
  const typeParam = (params.get("type") ?? idParam?.slice(11) ?? "") as BriefingType | "";

  const index = useAsync(() => briefingService.list(), []);
  const dayItems = useMemo(() => index.data?.data.filter((b) => b.date === date) ?? [], [index.data, date]);
  // 같은 날 가장 늦게 발행된 브리핑을 기본으로
  const defaultType = useMemo(() => {
    const published = BRIEFING_TYPES.filter((t) => dayItems.some((d) => d.type === t));
    return published[published.length - 1] ?? "morning";
  }, [dayItems]);
  const activeType = typeParam || defaultType;
  const id = `${date}-${activeType}`;
  const detail = useAsync(() => briefingService.get(id), [id]);

  const dates = useMemo(() => Array.from(new Set(index.data?.data.map((b) => b.date) ?? [])), [index.data]);
  const setQuery = (d: string, t?: BriefingType) => {
    const p = new URLSearchParams({ date: d });
    if (t) p.set("type", t);
    router.push(`${pathname}?${p.toString()}`, { scroll: false });
  };
  const di = dates.indexOf(date);

  return (
    <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
      {/* 아카이브 */}
      <aside className="lg:sticky lg:top-28 lg:self-start" aria-label="브리핑 아카이브">
        <div className="rounded-lg border border-line bg-surface">
          <div className="border-b border-line p-3">
            <label htmlFor="briefing-date" className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-fg-muted">
              <CalendarDays className="size-3.5" /> 날짜로 조회
            </label>
            <input
              id="briefing-date"
              type="date"
              value={date}
              max={DEMO_TODAY}
              onChange={(e) => e.target.value && setQuery(e.target.value)}
              className="num h-9 w-full rounded-md border border-line-strong bg-surface px-2 text-sm text-fg focus:border-accent focus:outline-none"
            />
          </div>
          <div className="max-h-[56vh] overflow-y-auto p-1.5">
            {index.loading ? (
              <SkeletonLines lines={8} className="p-2" />
            ) : (
              <ul>
                {dates.map((d) => {
                  const items = index.data!.data.filter((b) => b.date === d);
                  const top = items.find((b) => b.type === "morning") ?? items[0];
                  return (
                    <li key={d}>
                      <button
                        onClick={() => setQuery(d)}
                        aria-current={d === date ? "date" : undefined}
                        className={cn("w-full rounded-md px-2.5 py-2 text-left", d === date ? "bg-surface-2" : "hover:bg-surface-2")}
                      >
                        <span className="flex items-center justify-between">
                          <span className={cn("num text-[13px]", d === date ? "font-semibold text-fg" : "text-fg-muted")}>{fmtDate(d, { weekday: "short" })}</span>
                          <span className="text-[10px] text-fg-subtle">{items.length}건</span>
                        </span>
                        <span className="mt-0.5 block truncate text-2xs text-fg-subtle">{top?.title.replace(/^.*· /, "")}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        {/* 날짜·시간대 내비게이션 */}
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon-sm" disabled={di < 0 || di >= dates.length - 1} onClick={() => setQuery(dates[di + 1])} aria-label="이전 거래일">
              <ChevronLeft />
            </Button>
            <p className="num min-w-[150px] text-center text-sm font-semibold text-fg">{fmtDateLong(date)}</p>
            <Button variant="ghost" size="icon-sm" disabled={di <= 0} onClick={() => setQuery(dates[di - 1])} aria-label="다음 거래일">
              <ChevronRight />
            </Button>
          </div>
          <div role="tablist" aria-label="브리핑 시간대" className="flex flex-wrap gap-1">
            {BRIEFING_TYPES.map((t) => {
              const published = dayItems.some((d) => d.type === t);
              return (
                <button
                  key={t}
                  role="tab"
                  aria-selected={activeType === t}
                  onClick={() => setQuery(date, t)}
                  className={cn(
                    "rounded-md border px-2.5 py-1.5 text-left text-xs",
                    activeType === t ? "border-fg bg-fg text-bg" : "border-line text-fg-muted hover:border-line-strong",
                    !published && "opacity-60",
                  )}
                >
                  <span className="block font-medium">{BRIEFING_TYPE_LABEL[t].en}</span>
                  <span className={cn("block text-[10px]", activeType === t ? "opacity-70" : "text-fg-subtle")}>
                    {BRIEFING_TYPE_LABEL[t].desc} · {BRIEFING_TYPE_LABEL[t].time}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {index.error || detail.error ? (
          <ErrorState error={index.error ?? detail.error} onRetry={() => (index.reload(), detail.reload())} className="rounded-lg border border-line" />
        ) : detail.loading || index.loading ? (
          <div className="space-y-4 rounded-lg border border-line p-6">
            <Skeleton className="h-8 w-3/4" />
            <SkeletonLines lines={5} />
            <Skeleton className="h-48 w-full" />
          </div>
        ) : !detail.data ? (
          <EmptyState
            className="rounded-lg border border-dashed border-line-strong"
            title={dates.includes(date) ? `${BRIEFING_TYPE_LABEL[activeType].ko}는 아직 발행되지 않았습니다` : "이 날짜의 브리핑이 없습니다"}
            description={
              dates.includes(date)
                ? `매 거래일 ${BRIEFING_TYPE_LABEL[activeType].time}에 발행됩니다. 다른 시간대의 브리핑을 확인해 보세요.`
                : "주말·휴장일에는 브리핑이 발행되지 않습니다. 왼쪽 아카이브에서 날짜를 선택하세요."
            }
            action={
              dates[0] && (
                <Button variant="outline" size="sm" onClick={() => setQuery(dates[0])}>
                  최신 브리핑 보기
                </Button>
              )
            }
          />
        ) : (
          <BriefingReport b={detail.data.data} />
        )}
      </div>
    </div>
  );
}

function BriefingReport({ b }: { b: Briefing }) {
  const toc = b.sections.map((s) => ({ id: `sec-${s.key}`, title: s.title }));
  return (
    <article className="rounded-lg border border-line bg-surface" aria-labelledby="briefing-title">
      <header className="border-b border-line px-5 py-6 md:px-8">
        <div className="flex flex-wrap items-center gap-2 text-xs text-fg-subtle">
          <span className="font-semibold text-accent">{BRIEFING_TYPE_LABEL[b.type].en}</span>
          <span>{fmtDateLong(b.date)}</span>
        </div>
        <h2 id="briefing-title" className="mt-3 max-w-[30ch] text-[26px] font-bold leading-[1.3] tracking-[-0.025em] text-fg md:text-[32px]">
          {b.title.replace(/^.*· /, "")}
        </h2>
        <p className="mt-3 max-w-[70ch] text-[15px] leading-[1.75] text-fg-muted">{b.oneLiner}</p>
        <dl className="mt-5 flex flex-wrap gap-x-6 gap-y-1.5 text-xs">
          <div className="flex gap-2">
            <dt className="text-fg-subtle">
              <Clock className="mr-1 inline size-3" />
              작성 시각
            </dt>
            <dd className="num text-fg-muted">{fmtDateTime(b.createdAt)}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="text-fg-subtle">데이터 기준</dt>
            <dd className="num text-fg-muted">{fmtDateTime(b.dataAsOf)}</dd>
          </div>
        </dl>
        <div className="mt-5 flex flex-wrap gap-2 print:hidden">
          <AskPBLink context={{ type: "briefing", id: b.id, label: `${fmtDate(b.date)} ${BRIEFING_TYPE_LABEL[b.type].ko}` }} question="이 브리핑의 핵심을 PB 관점에서 3줄로 정리해주세요." label="이 브리핑에 대해 질문" variant="primary" />
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer /> 인쇄
          </Button>
        </div>
      </header>

      <div className="grid gap-8 px-5 py-6 md:px-8 xl:grid-cols-[minmax(0,1fr)_200px]">
        <div className="min-w-0 space-y-9">
          <section aria-labelledby="exec">
            <h3 id="exec" className="text-[17px] font-bold text-fg">
              Executive Summary
            </h3>
            <ul className="mt-3 space-y-2">
              {b.executiveSummary.map((e) => (
                <li key={e} className="relative pl-4 text-[14.5px] leading-[1.7] text-fg before:absolute before:left-0 before:top-[0.75em] before:h-[2px] before:w-2 before:bg-accent">
                  {e}
                </li>
              ))}
            </ul>
          </section>

          <FourQuestions data={b.framework} compact />

          <DayFlowSection date={b.date} />

          <section aria-labelledby="issues">
            <h3 id="issues" className="text-[17px] font-bold text-fg">시장 핵심 이슈</h3>
            <ol className="mt-3 divide-y divide-line border-y border-line">
              {b.topIssues.map((it, i) => (
                <li key={it.title} className="flex gap-3 py-3">
                  <span className="num w-4 shrink-0 text-sm font-semibold text-fg-subtle">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[14px] font-medium text-fg">{it.title}</p>
                      <ImpactBadge impact={it.impact} />
                    </div>
                    <p className="mt-1 text-[13px] leading-relaxed text-fg-muted">{it.detail}</p>
                    {it.tickers && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {it.tickers.map((t) => (
                          <StockChip key={t} ticker={t} />
                        ))}
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </section>

          {b.sections.map((s) => (
            <section key={s.key} id={`sec-${s.key}`} aria-labelledby={`h-${s.key}`} className="scroll-mt-32">
              <h3 id={`h-${s.key}`} className="flex items-baseline gap-2 text-[17px] font-bold text-fg">
                {s.title}
                <span className="text-xs font-normal text-fg-subtle">{s.titleEn}</span>
              </h3>
              <div className="mt-3 max-w-[72ch] space-y-3 text-[14.5px] leading-[1.8] text-fg-muted">
                {s.paragraphs.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
                {s.bullets && (
                  <ul className="space-y-1.5">
                    {s.bullets.map((x) => (
                      <li key={x} className="relative pl-4 before:absolute before:left-0 before:top-[0.8em] before:h-px before:w-2 before:bg-fg-subtle">
                        {x}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          ))}

          <section id="sec-factors" aria-labelledby="h-factors" className="scroll-mt-32">
            <h3 id="h-factors" className="text-[17px] font-bold text-fg">상승 요인과 하락 요인</h3>
            <div className="mt-3 grid gap-px overflow-hidden rounded-md border border-line bg-line sm:grid-cols-2">
              <div className="bg-surface p-4">
                <p className="text-sm font-semibold text-up">▲ 상승 요인</p>
                <ul className="mt-2 space-y-1.5 text-[13.5px] leading-relaxed text-fg-muted">{b.upFactors.map((u) => <li key={u}>{u}</li>)}</ul>
              </div>
              <div className="bg-surface p-4">
                <p className="text-sm font-semibold text-down">▼ 하락 요인</p>
                <ul className="mt-2 space-y-1.5 text-[13.5px] leading-relaxed text-fg-muted">{b.downFactors.map((u) => <li key={u}>{u}</li>)}</ul>
              </div>
            </div>
          </section>

          <section id="sec-ai" aria-labelledby="h-ai" className="scroll-mt-32 rounded-lg bg-surface-2 p-5">
            <h3 id="h-ai" className="text-[17px] font-bold text-fg">AI PB의 종합 투자 관점</h3>
            <div className="mt-4 max-w-md">
              <StanceScale stance={b.aiView.stance} />
            </div>
            <p className="mt-4 max-w-[72ch] text-[14.5px] leading-[1.8] text-fg">{b.aiView.comment}</p>
            <Disclaimer className="mt-4" />
          </section>
        </div>

        <nav className="hidden xl:block" aria-label="브리핑 목차">
          <div className="sticky top-32 space-y-1 border-l border-line pl-3 text-xs">
            <p className="mb-2 font-semibold text-fg">목차</p>
            {[{ id: "sec-flow", title: "이날의 생각 흐름" }, ...toc, { id: "sec-factors", title: "상승·하락 요인" }, { id: "sec-ai", title: "AI 종합 관점" }].map((t) => (
              <a key={t.id} href={`#${t.id}`} className="block py-0.5 text-fg-subtle hover:text-fg">
                {t.title}
              </a>
            ))}
            <p className="pt-3 text-fg-subtle">
              AI 스탠스 <StancePill stance={b.aiView.stance} className="mt-1" />
            </p>
            <span className="sr-only">{STANCE_LABEL[b.aiView.stance]}</span>
          </div>
        </nav>
      </div>
    </article>
  );
}
