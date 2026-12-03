"use client";

import Link from "next/link";
import type { Durability, Storyline, StorylineStatus, ThoughtCard } from "@/lib/types";
import { LENS_LABEL } from "@/lib/mock/thought-flow";
import { aiService } from "@/lib/services";
import { cn, fmtDate } from "@/lib/utils";
import { StockChip } from "@/components/common/primitives";
import { ShareButton } from "@/components/common/share";

export const DURABILITY: Record<Durability, { label: string; hint: string }> = {
  noise: { label: "일회성 가능", hint: "발언·단발 이벤트 — 되돌림 가능" },
  watch: { label: "지켜볼 신호", hint: "방향은 나왔지만 확인이 더 필요" },
  trend: { label: "확인된 추세", hint: "숫자·사건으로 확인된 신호" },
};

export function DurabilityTag({ d, className }: { d: Durability; className?: string }) {
  return (
    <span
      title={DURABILITY[d].hint}
      className={cn(
        "inline-flex items-center gap-1 rounded-sm px-1.5 py-px text-2xs font-medium",
        d === "noise" && "border border-dashed border-line-strong text-fg-subtle",
        d === "watch" && "bg-surface-3 text-fg-muted",
        d === "trend" && "bg-fg text-bg",
        className,
      )}
    >
      {DURABILITY[d].label}
    </span>
  );
}

export const STATUS_LABEL: Record<StorylineStatus, string> = { heating: "달아오르는 중", contested: "해석이 엇갈림", cooling: "식어가는 중" };

/**
 * 생각의 흐름 카드 — 사실 → 생각 → 질문 → 다음에 볼 것
 * compact: 홈 화면용 축약형 (질문까지만)
 */
export function ThoughtCardView({ card: t, compact, showDate, className }: { card: ThoughtCard; compact?: boolean; showDate?: boolean; className?: string }) {
  const metricTone = t.metric?.tone === "up" ? "text-up" : t.metric?.tone === "down" ? "text-down" : "text-fg";
  return (
    <article className={cn("flex flex-col bg-surface", compact ? "p-3.5" : "rounded-lg border border-line p-4", className)}>
      <div className="flex flex-wrap items-center gap-1.5 text-2xs text-fg-subtle">
        {showDate && <span className="num font-medium text-fg-muted">{fmtDate(t.date, { year: undefined, weekday: "short" })}</span>}
        {!compact && <span className="font-medium text-accent">{LENS_LABEL[t.lens].ko}</span>}
        {t.topics.slice(0, compact ? 2 : 4).map((x) => (
          <span key={x}>#{x}</span>
        ))}
        <DurabilityTag d={t.durability} className="ml-auto" />
      </div>

      <div className="mt-2 flex items-start gap-3">
        <p className={cn("flex-1 font-medium leading-snug text-fg", compact ? "text-[13.5px]" : "text-[14.5px]")}>{t.signal}</p>
        {t.metric && !compact && (
          <div className="shrink-0 text-right">
            <p className="text-[10px] text-fg-subtle">{t.metric.label}</p>
            <p className={cn("num text-[15px] font-semibold leading-tight", metricTone)}>{t.metric.value}</p>
            {t.metric.change && <p className={cn("num text-2xs", metricTone)}>{t.metric.change}</p>}
          </div>
        )}
      </div>

      <ol className="mt-2.5 space-y-1" aria-label="생각의 흐름">
        {t.chain.map((step, i) => (
          <li key={i} className="flex gap-2 text-[13px] leading-relaxed text-fg-muted">
            <span className="shrink-0 text-fg-subtle" aria-hidden>
              →
            </span>
            <span>{step}</span>
          </li>
        ))}
      </ol>

      {t.question && (
        <p className={cn("mt-2.5 border-l-2 border-accent pl-2.5 font-semibold leading-snug text-fg", compact ? "text-[13px]" : "text-[14px]")}>{t.question}</p>
      )}

      {!compact && (
        <>
          <dl className="mt-3 space-y-1.5 text-[12.5px] leading-relaxed">
            <div className="flex gap-2">
              <dt className="w-[4.5rem] shrink-0 text-fg-subtle">다음에 볼 것</dt>
              <dd className="text-fg-muted">{t.watch}</dd>
            </div>
            {t.krLink && (
              <div className="flex gap-2">
                <dt className="w-[4.5rem] shrink-0 text-fg-subtle">국내 연결</dt>
                <dd className="text-fg-muted">
                  {t.krLink.note}
                  {t.krLink.tickers.length > 0 && (
                    <span className="mt-1 flex flex-wrap gap-1">
                      {t.krLink.tickers.map((x) => (
                        <StockChip key={x} ticker={x} />
                      ))}
                    </span>
                  )}
                </dd>
              </div>
            )}
          </dl>
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-2 text-2xs text-fg-subtle">
            <ShareButton
              size="xs"
              className="-ml-2"
              text={`[MY PB 생각의 흐름] ${t.signal}\n${t.chain.map((c) => `→ ${c}`).join("\n")}${t.question ? `\n\n${t.question}` : ""}`}
              path={`/briefing/flow/?date=${t.date}`}
            />
            <Link
              href={aiService.linkWithContext({ type: "news", id: t.id, label: t.signal.slice(0, 40) + (t.signal.length > 40 ? "…" : "") }, t.question ?? `${t.signal} 이게 무슨 의미인가요?`)}
              className="ml-auto font-medium text-accent hover:underline"
            >
              AI PB에게 이어서 묻기
            </Link>
          </div>
        </>
      )}
    </article>
  );
}

/** 스토리라인 요약 카드 */
export function StorylineCard({
  s,
  cards,
  active,
  onSelect,
}: {
  s: Storyline;
  cards: ThoughtCard[];
  active?: boolean;
  onSelect?: () => void;
}) {
  const timeline = [...cards].sort((a, b) => a.date.localeCompare(b.date));
  return (
    <section className={cn("rounded-lg border bg-surface p-4", active ? "border-fg" : "border-line")} aria-label={s.title}>
      <div className="flex items-center gap-2">
        <span className="text-2xs font-medium text-accent">{LENS_LABEL[s.lens].ko}</span>
        <span
          className={cn(
            "rounded-sm px-1.5 py-px text-2xs font-medium",
            s.status === "heating" ? "bg-up-soft text-up" : s.status === "cooling" ? "bg-down-soft text-down" : "bg-warn-soft text-warn",
          )}
        >
          {STATUS_LABEL[s.status]}
        </span>
      </div>
      <h3 className="mt-1.5 text-[16px] font-bold tracking-[-0.01em] text-fg">{s.title}</h3>
      <p className="mt-0.5 text-[12.5px] text-fg-subtle">{s.coreQuestion}</p>
      <p className="mt-2.5 text-[13px] leading-[1.7] text-fg-muted">{s.currentRead}</p>

      {timeline.length > 0 && (
        <ol className="mt-3 space-y-1.5 border-l border-line pl-3">
          {timeline.map((t) => (
            <li key={t.id} className="relative text-[12px] leading-snug">
              <span className={cn("absolute -left-[16.5px] top-1 size-2 rounded-full border-2 border-surface", t.impact === "positive" ? "bg-up" : t.impact === "negative" ? "bg-down" : "bg-flat")} />
              <span className="num mr-1.5 text-fg-subtle">{t.date.slice(5).replace("-", "/")}</span>
              <span className="text-fg-muted">{t.question ?? t.chain[t.chain.length - 1]}</span>
            </li>
          ))}
        </ol>
      )}

      <div className="mt-3">
        <p className="text-2xs font-semibold text-fg">해석을 바꿀 확인 포인트</p>
        <div className="mt-1 flex flex-wrap gap-1">
          {s.checkpoints.map((c) => (
            <span key={c} className="rounded-sm bg-surface-2 px-1.5 py-0.5 text-2xs text-fg-muted">
              {c}
            </span>
          ))}
        </div>
      </div>
      {onSelect && (
        <button onClick={onSelect} aria-pressed={active} className="mt-3 text-xs font-medium text-accent hover:underline">
          {active ? "전체 카드 보기" : "이 이야기의 카드만 보기"}
        </button>
      )}
    </section>
  );
}
