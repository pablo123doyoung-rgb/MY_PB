"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useAsync } from "@/hooks/use-async";
import { cn, fmtDateLong } from "@/lib/utils";
import type { MorningNote } from "@/components/report/note-view";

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
    const j = (await r.json()) as { content?: { note?: MorningNote } | null };
    return j.content?.note ?? null;
  }, []);
  if (!data) return null;
  const st = STANCE[data.marketCall.stance] ?? STANCE.neutral;
  return (
    <section aria-label="오늘의 PB 모닝 노트" className="rounded-xl border border-line-strong p-5 md:p-6">
      <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-fg-subtle">
        <span className={cn("rounded-md px-2 py-0.5 text-[12.5px] font-bold", st.cls)}>오늘 시장 {st.label}</span>
        <span>{fmtDateLong(data.date)} PB 모닝 노트</span>
      </div>
      <h2 className="mt-2.5 text-[21px] font-bold leading-snug tracking-tight text-fg md:text-[24px]">{data.title}</h2>
      <p className="mt-2 text-[15px] leading-relaxed text-fg-muted">{data.marketCall.headline}</p>
      <ol className="mt-4 grid gap-3 md:grid-cols-3">
        {data.issues.slice(0, 3).map((i, k) => (
          <li key={i.id} className="rounded-lg bg-surface-2 p-3.5">
            <p className="num text-[12px] font-bold text-fg-subtle">{String(k + 1).padStart(2, "0")} · {i.category}</p>
            <p className="mt-1 text-[14.5px] font-semibold leading-snug text-fg">{i.title}</p>
            <p className="mt-1.5 line-clamp-3 text-[13px] leading-relaxed text-fg-muted">{i.soWhat.market}</p>
          </li>
        ))}
      </ol>
      <Link href="/report/" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-fg hover:underline">
        노트 전체 읽기 · 대응 전략과 아이디어
        <ArrowRight className="size-4" aria-hidden />
      </Link>
    </section>
  );
}
