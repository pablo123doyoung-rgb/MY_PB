"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useAsync } from "@/hooks/use-async";
import { cn, fmtDateLong } from "@/lib/utils";
import type { MorningNote } from "@/components/report/note-view";
import { PodcastPlayer, type PodcastData } from "@/components/common/podcast-player";

const STANCE: Record<string, { label: string; cls: string }> = {
  very_positive: { label: "적극 우호", cls: "bg-up text-white" },
  positive: { label: "우호", cls: "bg-up-soft text-up" },
  neutral: { label: "중립", cls: "bg-surface-2 text-fg" },
  negative: { label: "경계", cls: "bg-down-soft text-down" },
  very_negative: { label: "강한 경계", cls: "bg-down text-white" },
};

/** 홈 맨 위: 오늘의 PB 모닝 노트 요약 (노트가 아직 없으면 아무것도 그리지 않음) */
export function NoteHero() {
  const { data } = useAsync(async () => {
    const r = await fetch("/api/live/today", { cache: "no-store" });
    if (!r.ok) return null;
    const j = (await r.json()) as { content?: { note?: MorningNote; podcast?: PodcastData } | null };
    return j.content?.note ? { ...j.content.note, podcast: j.content.podcast?.date === j.content.note.date ? j.content.podcast : undefined } : null;
  }, []);
  if (!data) return null;
  const st = STANCE[data.marketCall.stance] ?? STANCE.neutral;
  const CONF = { high: "확신 높음", medium: "확신 보통", low: "확신 낮음" } as const;
  return (
    <div className="space-y-3">
    {data.podcast && <PodcastPlayer p={data.podcast} />}
    <section aria-label="오늘의 PB 모닝 노트" className="overflow-hidden rounded-xl border border-line-strong">
      <div className="grid md:grid-cols-[180px_minmax(0,1fr)]">
        {/* 오늘의 시장 판단 — 아침에 가장 먼저 확인할 한 단어 */}
        <div className={cn("flex flex-row items-center justify-between gap-3 px-5 py-4 md:flex-col md:items-start md:justify-center md:py-6", st.cls)}>
          <div>
            <p className="text-[12px] font-semibold opacity-80">오늘 시장 판단</p>
            <p className="mt-0.5 text-[30px] font-extrabold leading-none tracking-tight md:text-[34px]">{st.label}</p>
          </div>
          <p className="text-[12px] font-semibold opacity-80">{CONF[data.marketCall.confidence as keyof typeof CONF] ?? ""}</p>
        </div>
        <div className="p-5 md:p-6">
          <p className="text-[12.5px] text-fg-subtle">{fmtDateLong(data.date)} PB 모닝 노트</p>
          <h2 className="mt-1.5 text-[21px] font-bold leading-snug tracking-tight text-fg md:text-[24px]">{data.title}</h2>
          <p className="mt-2 text-[15px] font-medium leading-relaxed text-fg">{data.marketCall.headline}</p>
          {(data.strategy.overweight.length > 0 || data.strategy.underweight.length > 0) && (
            <dl className="mt-3.5 space-y-1.5 text-[13.5px]">
              {(
                [
                  ["비중확대", data.strategy.overweight, "bg-up text-white", "▲"],
                  ["비중축소", data.strategy.underweight, "bg-down text-white", "▼"],
                ] as const
              ).map(([label, list, cls, icon]) =>
                list.length ? (
                  <div key={label} className="flex flex-wrap items-center gap-1.5">
                    <dt className={cn("rounded-md px-2 py-0.5 text-[12px] font-bold", cls)}>
                      <span aria-hidden className="mr-0.5 text-[9px]">{icon}</span>
                      {label}
                    </dt>
                    {list.map((x) => (
                      <dd key={x.sector}>
                        <Link href={`/pb/?sector=${encodeURIComponent(x.sector)}`} className="font-semibold text-fg hover:underline">
                          {x.sector}
                        </Link>
                      </dd>
                    ))}
                  </div>
                ) : null,
              )}
            </dl>
          )}
        </div>
      </div>
      <div className="border-t border-line p-5 md:p-6">
        <ol className="grid gap-3 md:grid-cols-3">
          {data.issues.slice(0, 3).map((i, k) => (
            <li key={i.id} className="rounded-lg bg-surface-2 p-3.5">
              <p className="num text-[12px] font-bold text-fg-subtle">
                {String(k + 1).padStart(2, "0")} · {i.category}
              </p>
              <p className="mt-1 text-[14.5px] font-semibold leading-snug text-fg">{i.title}</p>
              <p className="mt-1.5 line-clamp-3 text-[13px] leading-relaxed text-fg-muted">{i.soWhat.market}</p>
            </li>
          ))}
        </ol>
        <Link href="/report/" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-fg hover:underline">
          노트 전체 읽기 · 대응 전략과 아이디어
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    </section>
    </div>
  );
}
