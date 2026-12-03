"use client";

import Link from "next/link";
import { ArrowRight, Clock } from "lucide-react";
import { briefingService, calendarService } from "@/lib/services";
import { useAsync } from "@/hooks/use-async";
import { DEMO_TODAY } from "@/lib/mock/clock";
import { addDays, cn, fmtDateLong, fmtTime } from "@/lib/utils";
import { ErrorState, Importance } from "@/components/common/primitives";
import { StancePill } from "@/components/common/stance";
import { ShareButton } from "@/components/common/share";
import { SkeletonLines, Skeleton } from "@/components/ui/skeleton";

/**
 * 홈의 모닝 브리핑 — "5분 안에 읽는다"가 기준.
 * 헤드라인 → 핵심 3~5줄 → 4가지 질문 → 오늘 일정·리스크. 상세는 브리핑 전문으로.
 */
export function MorningBriefing() {
  const { data, loading, error, reload } = useAsync(() => briefingService.latest("morning"), []);
  const events = useAsync(() => calendarService.events({ from: DEMO_TODAY, to: addDays(DEMO_TODAY, 1), minImportance: "medium" }), []);

  if (error) return <ErrorState error={error} onRetry={reload} className="rounded-lg border border-line" />;
  if (loading || !data)
    return (
      <div className="space-y-4 rounded-lg border border-line p-5">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-9 w-4/5" />
        <SkeletonLines lines={5} />
      </div>
    );

  const b = data.data;
  const fw = [
    { k: "What happened", v: b.framework.whatHappened },
    { k: "Why", v: b.framework.why },
    { k: "So what", v: b.framework.soWhat },
    { k: "What's next", v: b.framework.whatsNext },
  ];

  return (
    <article className="overflow-hidden rounded-lg border border-line bg-surface" aria-labelledby="mb-title">
      <header className="px-5 pb-5 pt-5 md:px-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-subtle">
          <span className="font-semibold text-accent">오늘의 모닝 브리핑</span>
          <span>{fmtDateLong(b.date)}</span>
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3" /> <span className="num">{fmtTime(b.createdAt)}</span> 발행
          </span>
          <StancePill stance={b.aiView.stance} className="ml-auto" />
        </div>
        <h2 id="mb-title" className="mt-3 text-[25px] font-bold leading-[1.28] tracking-[-0.03em] text-fg md:text-[30px]">
          {b.title}
        </h2>
        <p className="mt-3 max-w-[62ch] text-[15px] leading-[1.75] text-fg-muted">{b.oneLiner}</p>
      </header>

      <section aria-label="핵심 정리" className="border-t border-line bg-surface-2/60 px-5 py-4 md:px-6">
        <p className="mb-2 text-xs font-semibold text-fg">3분 요약</p>
        <ul className="space-y-1.5">
          {b.executiveSummary.map((e) => (
            <li key={e} className="relative pl-4 text-[14px] leading-[1.65] text-fg before:absolute before:left-0 before:top-[0.72em] before:h-[2px] before:w-2 before:bg-accent">
              {e}
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="네 가지 질문" className="grid border-t border-line md:grid-cols-2">
        {fw.map((f, i) => (
          <div key={f.k} className={cn("px-5 py-4 md:px-6", i > 0 && "border-t border-line md:border-t-0", i % 2 === 1 && "md:border-l", i > 1 && "md:border-t")}>
            <p className="text-[12.5px] font-semibold text-fg">{f.k}</p>
            <p className="mt-1 text-[13.5px] leading-[1.7] text-fg-muted">{f.v}</p>
          </div>
        ))}
      </section>

      <div className="grid gap-5 border-t border-line px-5 py-4 md:grid-cols-2 md:px-6">
        <section aria-labelledby="mb-sched">
          <h3 id="mb-sched" className="text-[13px] font-semibold text-fg">
            오늘·내일 일정
          </h3>
          <ul className="mt-2 space-y-1.5">
            {events.loading ? (
              <SkeletonLines lines={3} />
            ) : (
              events.data?.data.slice(0, 5).map((e) => (
                <li key={e.id} className="grid grid-cols-[4.5rem_1fr] gap-2 text-[12.5px]">
                  <span className="num text-fg-subtle">
                    {e.datetime.slice(5, 10).replace("-", "/")} {fmtTime(e.datetime)}
                  </span>
                  <span className="text-fg-muted">
                    {e.title}
                    <Importance level={e.importance} className="ml-1.5 align-middle [&>span:last-child]:sr-only" />
                  </span>
                </li>
              ))
            )}
          </ul>
        </section>
        <section aria-labelledby="mb-risk">
          <h3 id="mb-risk" className="text-[13px] font-semibold text-fg">
            오늘의 리스크
          </h3>
          <ul className="mt-2 space-y-1.5">
            {b.risks.map((r) => (
              <li key={r} className="border-l-2 border-warn pl-2.5 text-[12.5px] leading-relaxed text-fg-muted">
                {r}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <footer className="flex items-center gap-2 border-t border-line px-3 py-2 md:px-4">
        <ShareButton text={`[MY PB 모닝 브리핑 ${b.date.slice(5).replace("-", "/")}] ${b.title}\n\n${b.executiveSummary.slice(0, 3).map((e) => `- ${e}`).join("\n")}`} path={`/briefing/?id=${b.id}`} />
        <Link href={`/briefing/?id=${b.id}`} className="ml-auto inline-flex h-8 items-center gap-1 rounded-md px-3 text-[13px] font-semibold text-accent hover:bg-accent-soft">
          브리핑 전문 <ArrowRight className="size-3.5" />
        </Link>
      </footer>
    </article>
  );
}
