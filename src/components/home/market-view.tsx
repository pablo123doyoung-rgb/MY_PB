"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUp, Sparkles } from "lucide-react";
import { marketService } from "@/lib/services";
import { useAsync } from "@/hooks/use-async";
import { SUGGESTED_QUESTIONS } from "@/lib/mock/ai";
import { cn } from "@/lib/utils";
import { Disclaimer, ErrorState, MetaLine, Panel } from "@/components/common/primitives";
import { StanceScale } from "@/components/common/stance";
import { Skeleton, SkeletonLines } from "@/components/ui/skeleton";

function SentimentMeter({ score }: { score: number }) {
  return (
    <div>
      <div className="relative h-1.5 rounded-full bg-surface-3">
        <span className="absolute left-1/2 top-1/2 h-3 w-px -translate-y-1/2 bg-line-strong" />
        <span className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-fg" style={{ left: `${score}%` }} />
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-fg-subtle">
        <span>공포</span>
        <span>중립</span>
        <span>탐욕</span>
      </div>
    </div>
  );
}

export function MarketViewPanel({ compact }: { compact?: boolean }) {
  const { data, loading, error, reload } = useAsync(() => marketService.marketView(), []);
  return (
    <Panel title="AI PB's Market View" actions={<Sparkles className="size-4 text-accent" aria-hidden />} bodyClassName="space-y-5">
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading || !data ? (
        <div className="space-y-4">
          <Skeleton className="h-7 w-28" />
          <Skeleton className="h-3 w-full" />
          <SkeletonLines lines={6} />
        </div>
      ) : (
        <>
          <div>
            <p className="mb-2 text-2xs text-fg-subtle">시장 스탠스</p>
            <StanceScale stance={data.data.stance} confidence={data.data.confidence} />
            <p className="mt-3 text-[13.5px] leading-relaxed text-fg">{data.data.headline}</p>
          </div>

          <div>
            <div className="mb-2 flex items-baseline justify-between">
              <p className="text-[13px] font-semibold text-fg">투자심리</p>
              <p className="text-2xs text-fg-subtle">
                <span className="num font-medium text-fg-muted">{data.data.sentiment.score}</span>/100 · {data.data.sentiment.label}
              </p>
            </div>
            <SentimentMeter score={data.data.sentiment.score} />
            <p className="mt-2 text-[12.5px] leading-relaxed text-fg-muted">{data.data.sentiment.description}</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
            <FactorList title="상승 요인" items={compact ? data.data.upFactors.slice(0, 2) : data.data.upFactors} tone="up" />
            <FactorList title="하락 요인" items={compact ? data.data.downFactors.slice(0, 2) : data.data.downFactors} tone="down" />
          </div>

          {!compact && (
          <>
          <div>
            <p className="text-[13px] font-semibold text-fg">단기 시장 전망</p>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-fg-muted">{data.data.shortTermOutlook}</p>
          </div>

          <div>
            <p className="text-[13px] font-semibold text-fg">유의할 점</p>
            <ul className="mt-1.5 space-y-1.5">
              {data.data.cautions.map((c) => (
                <li key={c} className="border-l-2 border-warn pl-2.5 text-[12.5px] leading-relaxed text-fg-muted">
                  {c}
                </li>
              ))}
            </ul>
          </div>
          </>
          )}

          <div className="rounded-md bg-surface-2 p-3.5">
            <p className="text-[13px] font-semibold text-fg">AI 종합 코멘트</p>
            <p className="mt-1.5 text-[13px] leading-[1.75] text-fg-muted">{data.data.comment}</p>
          </div>
          <MetaLine meta={data.meta} />
          {!compact && <Disclaimer />}
        </>
      )}
    </Panel>
  );
}

function FactorList({ title, items, tone }: { title: string; items: string[]; tone: "up" | "down" }) {
  return (
    <div>
      <p className={cn("text-[13px] font-semibold", tone === "up" ? "text-up" : "text-down")}>
        {tone === "up" ? "▲" : "▼"} {title}
      </p>
      <ul className="mt-1.5 space-y-1.5">
        {items.map((f) => (
          <li key={f} className="text-[12.5px] leading-relaxed text-fg-muted">
            {f}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function AskPBBox() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const send = (text: string) => router.push(`/ai-pb/?q=${encodeURIComponent(text)}`);
  return (
    <Panel title="AI PB에게 질문하기" en="Ask your PB">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (q.trim()) send(q.trim());
        }}
        className="relative"
      >
        <label htmlFor="home-ask" className="sr-only">
          AI PB에게 질문
        </label>
        <textarea
          id="home-ask"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          rows={2}
          placeholder="시장, 종목, 금리·환율 무엇이든 물어보세요"
          className="w-full resize-none rounded-md border border-line-strong bg-surface p-3 pr-12 text-sm placeholder:text-fg-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              if (q.trim()) send(q.trim());
            }
          }}
        />
        <button type="submit" disabled={!q.trim()} className="absolute bottom-3 right-2.5 inline-flex size-8 items-center justify-center rounded-md bg-accent text-accent-fg disabled:opacity-40" aria-label="질문 보내기">
          <ArrowUp className="size-4" />
        </button>
      </form>
      <ul className="mt-3 space-y-1">
        {SUGGESTED_QUESTIONS.slice(0, 4).map((s) => (
          <li key={s}>
            <button onClick={() => send(s)} className="w-full rounded-sm px-2 py-1.5 text-left text-[13px] text-fg-muted hover:bg-surface-2 hover:text-fg">
              {s}
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
