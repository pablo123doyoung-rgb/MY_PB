"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ExternalLink } from "lucide-react";
import { useAsync } from "@/hooks/use-async";
import { cn } from "@/lib/utils";
import { EmptyState, ErrorState, ImpactBadge } from "@/components/common/primitives";
import { SkeletonLines } from "@/components/ui/skeleton";
import { universeByTicker } from "@/lib/kr-universe";
import type { Impact } from "@/lib/types";

interface Pick {
  id: number;
  headline: string;
  comment: string;
  impact: Impact;
  importance: "high" | "medium" | "low";
  tickers: string[] | null;
  url: string | null;
  published_at: string | null;
  picked_at: string;
}
interface Headline {
  title: string;
  url: string | null;
  topic: string;
  published_at: string;
}

const TOPICS = { all: "전체", kr_stock: "증권", kr_econ: "경제", kr_global: "해외" } as const;

const time = (iso: string) => {
  const d = new Date(iso);
  const mins = Math.round((Date.now() - d.getTime()) / 60_000);
  if (mins < 60) return `${Math.max(1, mins)}분 전`;
  if (mins < 24 * 60) return `${Math.round(mins / 60)}시간 전`;
  return d.toLocaleDateString("ko-KR", { month: "numeric", day: "numeric", timeZone: "Asia/Seoul" });
};

export function NewsView() {
  const { data, loading, error, reload } = useAsync<{ picks: Pick[]; headlines: Headline[] }>(async () => {
    const r = await fetch("/api/live/news-feed", { cache: "no-store" });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json();
  }, []);
  const [topic, setTopic] = useState<keyof typeof TOPICS>("all");
  const [onlyHigh, setOnlyHigh] = useState(false);
  const heads = useMemo(() => (data?.headlines ?? []).filter((h) => topic === "all" || h.topic === topic), [data, topic]);
  const picks = useMemo(() => (data?.picks ?? []).filter((p) => !onlyHigh || p.importance === "high"), [data, onlyHigh]);

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading || !data) return <SkeletonLines lines={12} />;

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <section aria-labelledby="picks-h">
        <div className="mb-3 flex items-baseline justify-between gap-3 border-t-2 border-fg pt-3">
          <h2 id="picks-h" className="text-[17px] font-bold text-fg">
            PB가 고른 뉴스
          </h2>
          <label className="flex items-center gap-1.5 text-xs text-fg-muted">
            <input type="checkbox" checked={onlyHigh} onChange={(e) => setOnlyHigh(e.target.checked)} className="size-3.5" />
            중요한 것만
          </label>
        </div>
        {picks.length === 0 ? (
          <EmptyState title="최근 이틀 동안 고른 뉴스가 없어요" />
        ) : (
          <ul className="divide-y divide-line">
            {picks.map((p) => (
              <li key={p.id} className="py-4">
                <div className="flex items-start gap-2">
                  <ImpactBadge impact={p.impact} className="mt-0.5" />
                  <h3 className="text-[15px] font-semibold leading-snug text-fg">
                    {p.url ? (
                      <a href={p.url} target="_blank" rel="noopener noreferrer" className="hover:underline">
                        {p.headline}
                      </a>
                    ) : (
                      p.headline
                    )}
                  </h3>
                </div>
                <p className="mt-1.5 text-[14px] leading-relaxed text-fg-muted">{p.comment}</p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5 text-2xs text-fg-subtle">
                  <span>{time(p.published_at ?? p.picked_at)}</span>
                  {(p.tickers ?? [])
                    .filter((t) => universeByTicker.has(t))
                    .map((t) => (
                      <Link key={t} href={`/pb/${t}/`} className="rounded border border-line px-1.5 py-0.5 text-fg-muted hover:text-fg">
                        {universeByTicker.get(t)!.name}
                      </Link>
                    ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="heads-h" className="lg:sticky lg:top-24">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 border-t-2 border-fg pt-3">
          <h2 id="heads-h" className="text-[17px] font-bold text-fg">
            실시간 증권 헤드라인
          </h2>
          <div role="group" aria-label="분야" className="flex gap-1">
            {(Object.keys(TOPICS) as (keyof typeof TOPICS)[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setTopic(k)}
                aria-pressed={topic === k}
                className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", topic === k ? "bg-fg text-bg" : "text-fg-muted hover:text-fg")}
              >
                {TOPICS[k]}
              </button>
            ))}
          </div>
        </div>
        {heads.length === 0 ? (
          <EmptyState title="아직 수집된 헤드라인이 없어요" description="30분마다 새로 모읍니다." />
        ) : (
          <ul className="max-h-[75vh] divide-y divide-line overflow-y-auto pr-1">
            {heads.map((h) => (
              <li key={`${h.url}-${h.title}`} className="flex gap-3 py-2">
                <span className="num w-14 shrink-0 pt-0.5 text-2xs text-fg-subtle">{time(h.published_at)}</span>
                {h.url ? (
                  <a href={h.url} target="_blank" rel="noopener noreferrer" className="group text-[13.5px] leading-snug text-fg hover:underline">
                    {h.title}
                    <ExternalLink className="ml-1 inline size-3 text-fg-subtle opacity-0 group-hover:opacity-100" aria-hidden />
                  </a>
                ) : (
                  <span className="text-[13.5px] leading-snug text-fg">{h.title}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
