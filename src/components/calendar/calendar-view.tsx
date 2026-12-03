"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Country, EconEvent, EventCategory, Importance as Imp } from "@/lib/types";
import { calendarService } from "@/lib/services";
import { useAsync } from "@/hooks/use-async";
import { DEMO_NOW, DEMO_TODAY } from "@/lib/mock/clock";
import { addDays, cn, dayOfWeek, fmtDateLong, fmtTime } from "@/lib/utils";
import { EmptyState, ErrorState, Importance, MetaLine, StockChip } from "@/components/common/primitives";
import { Segmented } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { SkeletonLines } from "@/components/ui/skeleton";

type View = "day" | "week" | "month";

const COUNTRY: Partial<Record<Country, string>> = { KR: "한국", US: "미국", CN: "중국", EU: "유로존", JP: "일본" };
const CAT: Record<EventCategory, string> = {
  central_bank: "통화정책",
  inflation: "물가",
  growth: "성장·경기",
  employment: "고용",
  earnings: "기업 실적",
  dividend: "배당",
  ipo: "IPO",
  policy: "정책·휴장",
  industry: "산업 이벤트",
};
const WD = ["일", "월", "화", "수", "목", "금", "토"];

function range(view: View, anchor: string): [string, string] {
  if (view === "day") return [anchor, anchor];
  if (view === "week") {
    const start = addDays(anchor, -((dayOfWeek(anchor) + 6) % 7)); // 월요일 시작
    return [start, addDays(start, 6)];
  }
  const first = `${anchor.slice(0, 7)}-01`;
  const d = new Date(`${first}T12:00:00+09:00`);
  d.setMonth(d.getMonth() + 1);
  d.setDate(0);
  return [first, `${anchor.slice(0, 7)}-${String(d.getDate()).padStart(2, "0")}`];
}

function shift(view: View, anchor: string, dir: 1 | -1) {
  if (view === "day") {
    let d = addDays(anchor, dir);
    return d;
  }
  if (view === "week") return addDays(anchor, 7 * dir);
  const d = new Date(`${anchor.slice(0, 7)}-01T12:00:00+09:00`);
  d.setMonth(d.getMonth() + dir);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}

function EventTable({ events, showDate }: { events: EconEvent[]; showDate?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-[13px]">
        <thead>
          <tr className="border-b border-line-strong text-left text-2xs text-fg-subtle">
            <th className="w-16 py-2 pl-4 font-medium">시각</th>
            <th className="w-14 py-2 font-medium">국가</th>
            <th className="py-2 font-medium">일정</th>
            <th className="w-24 py-2 font-medium">중요도</th>
            <th className="w-20 py-2 text-right font-medium">이전</th>
            <th className="w-20 py-2 text-right font-medium">예상</th>
            <th className="w-20 py-2 pr-4 text-right font-medium">실제</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {events.map((e) => (
            <tr key={e.id} className={cn("align-top", e.importance === "high" && "bg-surface-2/60")}>
              <td className="num py-2.5 pl-4 text-fg-muted">
                {showDate && <span className="block text-2xs text-fg-subtle">{e.datetime.slice(5, 10).replace("-", ".")}</span>}
                {fmtTime(e.datetime)}
              </td>
              <td className="py-2.5 text-xs text-fg-muted">{COUNTRY[e.country] ?? e.country}</td>
              <td className="py-2.5 pr-3">
                <p className="font-medium text-fg">{e.title}</p>
                <p className="mt-0.5 text-2xs text-fg-subtle">{CAT[e.category]}</p>
                {e.impactNote && <p className="mt-1 text-xs leading-relaxed text-fg-muted">{e.impactNote}</p>}
                {e.tickers && (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {e.tickers.map((t) => (
                      <StockChip key={t} ticker={t} />
                    ))}
                  </div>
                )}
              </td>
              <td className="py-2.5">
                <Importance level={e.importance} />
              </td>
              <td className="num py-2.5 text-right text-fg-muted">{e.previous ?? "-"}</td>
              <td className="num py-2.5 text-right text-fg-muted">{e.forecast ?? "-"}</td>
              <td className="num py-2.5 pr-4 text-right font-semibold text-fg">{e.actual ?? <span className="font-normal text-fg-subtle">{e.datetime < DEMO_NOW ? "데이터 없음" : "발표 전"}</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function CalendarView() {
  const [view, setView] = useState<View>("week");
  const [anchor, setAnchor] = useState(DEMO_TODAY);
  const [countries, setCountries] = useState<Country[]>([]);
  const [cats, setCats] = useState<EventCategory[]>([]);
  const [minImp, setMinImp] = useState<Imp | "">("");
  const [from, to] = range(view, anchor);

  const { data, loading, error, reload } = useAsync(
    () => calendarService.events({ from, to, countries, categories: cats, minImportance: minImp || undefined }),
    [from, to, countries.join(), cats.join(), minImp],
  );
  const events = data?.data ?? [];
  const byDay = useMemo(() => {
    const m = new Map<string, EconEvent[]>();
    events.forEach((e) => m.set(e.datetime.slice(0, 10), [...(m.get(e.datetime.slice(0, 10)) ?? []), e]));
    return m;
  }, [events]);

  const toggle = <T,>(arr: T[], v: T, set: (x: T[]) => void) => set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const title = view === "day" ? fmtDateLong(anchor) : view === "week" ? `${from.slice(5).replace("-", ".")} ~ ${to.slice(5).replace("-", ".")}` : `${anchor.slice(0, 4)}년 ${Number(anchor.slice(5, 7))}월`;

  // 월간 그리드
  const monthCells = useMemo(() => {
    if (view !== "month") return [];
    const lead = (dayOfWeek(from) + 6) % 7;
    const cells: (string | null)[] = Array(lead).fill(null);
    for (let d = from; d <= to; d = addDays(d, 1)) cells.push(d);
    while (cells.length % 7) cells.push(null);
    return cells;
  }, [view, from, to]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4">
        <div className="flex flex-wrap items-center gap-3">
          <Segmented label="보기" value={view} onChange={setView} options={[{ value: "day", label: "일간" }, { value: "week", label: "주간" }, { value: "month", label: "월간" }]} />
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon-sm" onClick={() => setAnchor(shift(view, anchor, -1))} aria-label="이전">
              <ChevronLeft />
            </Button>
            <p className="num min-w-[150px] text-center text-sm font-semibold text-fg" aria-live="polite">
              {title}
            </p>
            <Button variant="ghost" size="icon-sm" onClick={() => setAnchor(shift(view, anchor, 1))} aria-label="다음">
              <ChevronRight />
            </Button>
          </div>
          <Button variant="outline" size="sm" onClick={() => setAnchor(DEMO_TODAY)}>
            오늘
          </Button>
          <input type="date" value={anchor} onChange={(e) => e.target.value && setAnchor(e.target.value)} aria-label="날짜 선택" className="num h-8 rounded-md border border-line bg-surface px-2 text-xs" />
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label="국가 필터">
            <span className="mr-1 text-fg-subtle">국가</span>
            {(Object.keys(COUNTRY) as Country[]).map((c) => (
              <button key={c} onClick={() => toggle(countries, c, setCountries)} aria-pressed={countries.includes(c)} className={cn("rounded-sm border px-2 py-0.5", countries.includes(c) ? "border-fg bg-fg text-bg" : "border-line text-fg-muted")}>
                {COUNTRY[c]}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label="이벤트 유형 필터">
            <span className="mr-1 text-fg-subtle">유형</span>
            {(Object.keys(CAT) as EventCategory[]).map((c) => (
              <button key={c} onClick={() => toggle(cats, c, setCats)} aria-pressed={cats.includes(c)} className={cn("rounded-sm border px-2 py-0.5", cats.includes(c) ? "border-fg bg-fg text-bg" : "border-line text-fg-muted")}>
                {CAT[c]}
              </button>
            ))}
          </div>
          <Segmented label="중요도" size="xs" value={minImp} onChange={setMinImp} options={[{ value: "", label: "전체" }, { value: "medium", label: "보통 이상" }, { value: "high", label: "높음만" }]} />
        </div>
      </div>

      <div className="rounded-lg border border-line bg-surface">
        {error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : loading ? (
          <SkeletonLines lines={10} className="p-4" />
        ) : view === "month" ? (
          <div>
            <div className="grid grid-cols-7 border-b border-line text-center text-2xs text-fg-subtle">
              {["월", "화", "수", "목", "금", "토", "일"].map((d) => (
                <div key={d} className="py-2">
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-px bg-line">
              {monthCells.map((d, i) => {
                const evs = d ? byDay.get(d) ?? [] : [];
                return (
                  <button
                    key={i}
                    disabled={!d}
                    onClick={() => d && (setAnchor(d), setView("day"))}
                    className={cn("min-h-[92px] bg-surface p-1.5 text-left align-top disabled:bg-surface-2 sm:min-h-[112px]", d === DEMO_TODAY && "ring-2 ring-inset ring-accent", d && "hover:bg-surface-2")}
                    aria-label={d ? `${d} 일정 ${evs.length}건` : undefined}
                  >
                    {d && (
                      <>
                        <span className={cn("num text-xs", [0, 6].includes(dayOfWeek(d)) ? "text-fg-subtle" : "text-fg")}>{Number(d.slice(8))}</span>
                        <ul className="mt-1 space-y-0.5">
                          {evs.slice(0, 3).map((e) => (
                            <li key={e.id} className={cn("truncate rounded-[2px] px-1 text-[10.5px] leading-[1.6]", e.importance === "high" ? "bg-fg text-bg" : "bg-surface-3 text-fg-muted")}>
                              <span className="hidden sm:inline">{e.title}</span>
                              <span className="sm:hidden">•</span>
                            </li>
                          ))}
                          {evs.length > 3 && <li className="text-[10px] text-fg-subtle">+{evs.length - 3}</li>}
                        </ul>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ) : events.length === 0 ? (
          <EmptyState title="해당 기간에 일정이 없습니다" description={`${title} · 필터를 조정하거나 다른 기간을 선택해 보세요.`} />
        ) : view === "day" ? (
          <EventTable events={events} />
        ) : (
          <div className="divide-y divide-line">
            {Array.from(byDay.entries()).map(([d, evs]) => (
              <section key={d} aria-label={fmtDateLong(d)}>
                <h3 className={cn("flex items-center gap-2 bg-surface-2 px-4 py-2 text-xs font-semibold", d === DEMO_TODAY ? "text-accent" : "text-fg")}>
                  {fmtDateLong(d)} {d === DEMO_TODAY && <span className="rounded-sm bg-accent px-1 text-[10px] text-accent-fg">오늘</span>}
                  <span className="ml-auto font-normal text-fg-subtle">{WD[dayOfWeek(d)]}요일 · {evs.length}건</span>
                </h3>
                <EventTable events={evs} />
              </section>
            ))}
          </div>
        )}
      </div>
      {data && <MetaLine meta={data.meta} />}
      <p className="text-2xs text-fg-subtle">모든 시각은 한국시간(KST) 기준입니다. 일정·수치는 시연용 예시이며 실제 발표 일정과 다를 수 있습니다.</p>
    </div>
  );
}
