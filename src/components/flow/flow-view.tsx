"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { ThoughtCard, ThoughtLens, ThoughtTopic } from "@/lib/types";
import { flowService } from "@/lib/services";
import { useAsync } from "@/hooks/use-async";
import { DEMO_TODAY } from "@/lib/mock/clock";
import { LENS_LABEL } from "@/lib/mock/thought-flow";
import { cn, fmtDate, fmtDateLong } from "@/lib/utils";
import { EmptyState, ErrorState, MetaLine, Panel } from "@/components/common/primitives";
import { Segmented } from "@/components/ui/tabs";
import { Skeleton, SkeletonLines } from "@/components/ui/skeleton";
import { DURABILITY, DurabilityTag, StorylineCard, ThoughtCardView } from "./thought-card";

const LENSES: ThoughtLens[] = ["macro", "corporate", "theme"];

/** 데일리 브리핑 영역의 하위 탭 */
export function BriefingTabs() {
  const pathname = usePathname();
  const onFlow = pathname.includes("/flow");
  const tab = (href: string, label: string, on: boolean) => (
    <Link
      href={href}
      aria-current={on ? "page" : undefined}
      className={cn("-mb-px border-b-2 px-1 pb-2.5 text-sm font-medium", on ? "border-fg text-fg" : "border-transparent text-fg-subtle hover:text-fg")}
    >
      {label}
    </Link>
  );
  return (
    <nav aria-label="브리핑 보기" className="mb-6 flex gap-5 border-b border-line">
      {tab("/briefing/", "시간대별 브리핑", !onFlow)}
      {tab("/briefing/flow/", "생각의 흐름", onFlow)}
    </nav>
  );
}

/* ───────── 홈 화면 패널 ───────── */

export function ThoughtFlowHome() {
  const [mLens, setMLens] = useState<ThoughtLens>("macro");
  const cards = useAsync(() => flowService.cards({ date: DEMO_TODAY }), []);
  const lines = useAsync(() => flowService.storylines(), []);
  return (
    <Panel
      title="간밤의 생각 흐름"
      en="사실 → 생각 → 질문"
      actions={
        <Link href="/briefing/flow/" className="text-xs font-medium text-accent hover:underline">
          지난 흐름까지 보기
        </Link>
      }
      flush
    >
      {cards.error ? (
        <ErrorState error={cards.error} onRetry={cards.reload} />
      ) : cards.loading || !cards.data ? (
        <div className="grid gap-px bg-line md:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-3 bg-surface p-4">
              <Skeleton className="h-3 w-20" />
              <SkeletonLines lines={5} />
            </div>
          ))}
        </div>
      ) : cards.data.data.length === 0 ? (
        <EmptyState title="오늘의 생각 흐름이 아직 작성되지 않았습니다" description="매일 오전 7시 30분 모닝 브리핑과 함께 발행됩니다." />
      ) : (
        <>
        <div className="border-b border-line px-3 py-2 md:hidden">
          <Segmented
            label="관점 선택"
            value={mLens}
            onChange={setMLens}
            className="w-full [&>button]:flex-1"
            options={LENSES.map((l) => ({ value: l, label: `${LENS_LABEL[l].ko} ${cards.data!.data.filter((t) => t.lens === l).length}` }))}
          />
        </div>
        <div className="grid gap-px bg-line md:grid-cols-3">
          {LENSES.map((lens) => {
            const list = cards.data!.data.filter((t) => t.lens === lens);
            return (
              <section key={lens} aria-label={LENS_LABEL[lens].ko} className={cn("flex-col bg-surface md:flex", lens === mLens ? "flex" : "hidden")}>
                <header className="hidden border-b border-line px-3.5 pb-2 pt-3 md:block">
                  <p className="text-[13px] font-semibold text-fg">{LENS_LABEL[lens].ko}</p>
                  <p className="text-2xs text-fg-subtle">{LENS_LABEL[lens].desc}</p>
                </header>
                {list.length === 0 ? (
                  <p className="p-3.5 text-xs text-fg-subtle">오늘은 눈에 띄는 신호가 없습니다.</p>
                ) : (
                  <div className="divide-y divide-line">
                    {list.map((t) => (
                      <ThoughtCardView key={t.id} card={t} compact />
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
        </>
      )}
      {lines.data && (
        <div className="border-t border-line px-4 py-3">
          <p className="mb-2 text-xs font-semibold text-fg">이어지는 이야기</p>
          <ul className="grid gap-2 md:grid-cols-3">
            {lines.data.data.map((s) => (
              <li key={s.id}>
                <Link href={`/briefing/flow/?story=${s.id}`} className="block rounded-md border border-line px-3 py-2 hover:border-line-strong hover:bg-surface-2">
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-medium text-fg">{s.title}</span>
                    <span className={cn("text-2xs", s.status === "heating" ? "text-up" : s.status === "cooling" ? "text-down" : "text-warn")}>
                      {s.status === "heating" ? "달아오르는 중" : s.status === "cooling" ? "식어가는 중" : "해석 엇갈림"}
                    </span>
                  </span>
                  <span className="mt-0.5 block truncate text-2xs text-fg-subtle">{s.coreQuestion}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      {cards.data && <MetaLine meta={cards.data.meta} className="border-t border-line px-4 py-2" />}
    </Panel>
  );
}

/* ───────── 생각의 흐름 페이지 ───────── */

export function FlowView() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const story = params.get("story") ?? "";
  const dateParam = params.get("date") ?? "";

  const [lens, setLens] = useState<ThoughtLens | "all">("all");
  const [topic, setTopic] = useState<ThoughtTopic | "">("");
  const [dur, setDur] = useState<"" | "noise" | "watch" | "trend">("");

  const all = useAsync(() => flowService.cards(), []);
  const lines = useAsync(() => flowService.storylines(), []);
  const dates = useMemo(() => Array.from(new Set(all.data?.data.map((t) => t.date) ?? [])).sort().reverse(), [all.data]);

  const setQuery = (next: { date?: string; story?: string }) => {
    const p = new URLSearchParams();
    if (next.date) p.set("date", next.date);
    if (next.story) p.set("story", next.story);
    const q = p.toString();
    router.push(q ? `${pathname}?${q}` : pathname, { scroll: false });
  };

  const filtered = (all.data?.data ?? []).filter(
    (t) =>
      (!dateParam || t.date === dateParam) &&
      (!story || t.storylineId === story) &&
      (lens === "all" || t.lens === lens) &&
      (!topic || t.topics.includes(topic)) &&
      (!dur || t.durability === dur),
  );
  const byDate = useMemo(() => {
    const m = new Map<string, ThoughtCard[]>();
    filtered.forEach((t) => m.set(t.date, [...(m.get(t.date) ?? []), t]));
    return Array.from(m.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filtered]);
  const topics = useMemo(() => Array.from(new Set((all.data?.data ?? []).flatMap((t) => t.topics))), [all.data]);
  const activeStory = lines.data?.data.find((s) => s.id === story);

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0 space-y-4">
        <div className="space-y-3 rounded-lg border border-line bg-surface p-4">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="날짜">
            <span className="mr-1 text-xs text-fg-subtle">날짜</span>
            <button onClick={() => setQuery({ story })} aria-pressed={!dateParam} className={cn("rounded-sm px-2 py-1 text-xs", !dateParam ? "bg-fg text-bg" : "text-fg-muted hover:bg-surface-2")}>
              전체
            </button>
            {dates.map((d) => (
              <button key={d} onClick={() => setQuery({ date: d, story })} aria-pressed={dateParam === d} className={cn("num rounded-sm px-2 py-1 text-xs", dateParam === d ? "bg-fg text-bg" : "text-fg-muted hover:bg-surface-2")}>
                {fmtDate(d, { year: undefined, weekday: "short" })}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Segmented
              label="관점"
              value={lens}
              onChange={setLens}
              options={[{ value: "all", label: "전체" }, ...LENSES.map((l) => ({ value: l, label: LENS_LABEL[l].ko }))]}
            />
            <Segmented
              label="신호의 지속성"
              size="xs"
              value={dur}
              onChange={setDur}
              options={[{ value: "", label: "모든 신호" }, ...(["trend", "watch", "noise"] as const).map((d) => ({ value: d, label: DURABILITY[d].label }))]}
            />
          </div>
          <div className="flex flex-wrap gap-1" role="group" aria-label="주제">
            <button onClick={() => setTopic("")} aria-pressed={!topic} className={cn("rounded-sm border px-2 py-0.5 text-xs", !topic ? "border-fg text-fg" : "border-line text-fg-subtle")}>
              모든 주제
            </button>
            {topics.map((x) => (
              <button key={x} onClick={() => setTopic(topic === x ? "" : x)} aria-pressed={topic === x} className={cn("rounded-sm border px-2 py-0.5 text-xs", topic === x ? "border-fg text-fg" : "border-line text-fg-subtle hover:text-fg")}>
                #{x}
              </button>
            ))}
          </div>
          {activeStory && (
            <p className="flex items-center gap-2 rounded-md bg-accent-soft px-3 py-2 text-xs text-accent">
              ‘{activeStory.title}’ 이야기의 카드만 보는 중
              <button onClick={() => setQuery({ date: dateParam })} className="ml-auto font-medium underline">
                해제
              </button>
            </p>
          )}
        </div>

        {all.error ? (
          <ErrorState error={all.error} onRetry={all.reload} className="rounded-lg border border-line" />
        ) : all.loading ? (
          <div className="grid gap-3 md:grid-cols-2">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-56" />
            ))}
          </div>
        ) : byDate.length === 0 ? (
          <EmptyState
            className="rounded-lg border border-dashed border-line-strong"
            title="조건에 맞는 생각의 흐름이 없습니다"
            description="관점·주제·지속성 필터를 줄여 보세요."
            action={
              <button onClick={() => (setLens("all"), setTopic(""), setDur(""), setQuery({}))} className="text-xs text-accent hover:underline">
                필터 초기화
              </button>
            }
          />
        ) : (
          byDate.map(([date, list]) => (
            <section key={date} aria-label={fmtDateLong(date)}>
              <h2 className="mb-2.5 flex items-baseline gap-2 text-[15px] font-bold text-fg">
                {fmtDateLong(date)}
                {date === DEMO_TODAY && <span className="rounded-sm bg-accent px-1 text-[10px] font-medium text-accent-fg">오늘</span>}
                <span className="text-xs font-normal text-fg-subtle">{list.length}개</span>
                <Link href={`/briefing/?date=${date}&type=morning`} className="ml-auto text-xs font-normal text-accent hover:underline">
                  이날 모닝 브리핑
                </Link>
              </h2>
              <div className="grid gap-3 md:grid-cols-2">
                {list
                  .sort((a, b) => LENSES.indexOf(a.lens) - LENSES.indexOf(b.lens))
                  .map((t) => (
                    <ThoughtCardView key={t.id} card={t} />
                  ))}
              </div>
            </section>
          ))
        )}
        {all.data && <MetaLine meta={all.data.meta} />}
      </div>

      <aside className="space-y-4" aria-label="이어지는 이야기">
        <div>
          <h2 className="text-[15px] font-bold text-fg">이어지는 이야기</h2>
          <p className="mt-0.5 text-xs leading-relaxed text-fg-subtle">하루짜리 뉴스를 며칠에 걸친 이야기로 묶어, 지금 해석이 어디까지 왔는지 보여줍니다.</p>
        </div>
        {lines.loading || !lines.data ? (
          <SkeletonLines lines={10} />
        ) : (
          lines.data.data.map((s) => (
            <StorylineCard
              key={s.id}
              s={s}
              cards={(all.data?.data ?? []).filter((t) => t.storylineId === s.id)}
              active={story === s.id}
              onSelect={() => setQuery({ date: dateParam, story: story === s.id ? undefined : s.id })}
            />
          ))
        )}
        <div className="rounded-lg bg-surface-2 p-4 text-xs leading-relaxed text-fg-muted">
          <p className="font-semibold text-fg">신호의 지속성은 이렇게 구분합니다</p>
          <ul className="mt-2 space-y-1.5">
            {(["trend", "watch", "noise"] as const).map((d) => (
              <li key={d} className="flex items-start gap-2">
                <DurabilityTag d={d} className="shrink-0" />
                <span>{DURABILITY[d].hint}</span>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}

/** 브리핑 본문 안의 '이날의 생각 흐름' */
export function DayFlowSection({ date }: { date: string }) {
  const { data, loading } = useAsync(() => flowService.cards({ date }), [date]);
  if (loading || !data || data.data.length === 0) return null;
  return (
    <section aria-labelledby="day-flow" className="scroll-mt-32" id="sec-flow">
      <h3 id="day-flow" className="flex items-baseline gap-2 text-[17px] font-bold text-fg">
        이날의 생각 흐름
        <span className="text-xs font-normal text-fg-subtle">Thought Flow</span>
        <Link href={`/briefing/flow/?date=${date}`} className="ml-auto text-xs font-normal text-accent hover:underline">
          카드로 크게 보기
        </Link>
      </h3>
      <ul className="mt-3 divide-y divide-line border-y border-line">
        {data.data.map((t) => (
          <li key={t.id} className="grid gap-x-4 gap-y-1 py-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div>
              <p className="flex items-center gap-2 text-2xs text-fg-subtle">
                <span className="font-medium text-accent">{LENS_LABEL[t.lens].ko}</span>
                <DurabilityTag d={t.durability} />
              </p>
              <p className="mt-1 text-[13.5px] font-medium leading-snug text-fg">{t.signal}</p>
            </div>
            <div className="text-[13px] leading-relaxed text-fg-muted">
              {t.chain.map((c, i) => (
                <p key={i}>→ {c}</p>
              ))}
              {t.question && <p className="mt-1 font-semibold text-fg">{t.question}</p>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
