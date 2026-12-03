"use client";

import { useMemo, useState } from "react";
import { ExternalLink, Search } from "lucide-react";
import type { NewsCategory, NewsItem } from "@/lib/types";
import type { NewsQuery } from "@/lib/data-source/types";
import { newsService } from "@/lib/services";
import { useAsync } from "@/hooks/use-async";
import { cn, fmtDate, fmtTime, relativeTime } from "@/lib/utils";
import { Segmented } from "@/components/ui/tabs";
import { SkeletonLines } from "@/components/ui/skeleton";
import { EmptyState, ErrorState, ImpactBadge, Importance, MetaLine, StockChip } from "./primitives";
import { AskPBLink } from "./actions";

export const NEWS_CATEGORY_LABEL: Record<NewsCategory, string> = {
  company: "기업",
  disclosure: "공시",
  industry: "산업",
  macro: "거시경제",
  policy: "정책",
  market: "시장",
};

function NewsRow({ n, expanded, showTickers }: { n: NewsItem; expanded?: boolean; showTickers?: boolean }) {
  const [open, setOpen] = useState(!!expanded);
  return (
    <li className="py-3">
      <div className="flex items-center gap-2 text-2xs text-fg-subtle">
        <span className="font-medium text-fg-muted">{NEWS_CATEGORY_LABEL[n.category]}</span>
        <time className="num" dateTime={n.publishedAt} title={`${fmtDate(n.publishedAt)} ${fmtTime(n.publishedAt)}`}>
          {relativeTime(n.publishedAt, new Date().toISOString())}
        </time>
        <Importance level={n.importance} className="ml-auto" />
      </div>
      <button onClick={() => setOpen((o) => !o)} className="mt-1 block w-full text-left" aria-expanded={open}>
        <p className="text-[14px] font-medium leading-snug text-fg hover:text-accent">{n.title}</p>
      </button>
      {n.aiSummary && (
        <p className="mt-1 text-[12.5px] leading-relaxed text-fg-muted">
          <span className="mr-1 font-medium text-accent">{n.source.kind === "ai" ? "PB 코멘트" : "AI 요약"}</span>
          {n.aiSummary}
        </p>
      )}
      {open && (
        <div className="mt-2 space-y-2 rounded-md bg-surface-2 p-3 text-[12.5px] leading-relaxed">
          <p className="text-fg-muted">{n.summary}</p>
          <div className="flex flex-wrap items-center gap-2">
            <ImpactBadge impact={n.impact} />
            <span className="text-fg-muted">{n.impactNote}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {n.source.url ? (
              <a href={n.source.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-accent hover:underline">
                원문 보기 <ExternalLink className="size-3" />
              </a>
            ) : null}
            <AskPBLink context={{ type: "news", id: n.id, label: n.title }} question={`"${n.title}" 뉴스가 투자자에게 어떤 의미인가요?`} label="이 뉴스 질문하기" variant="ghost" className="ml-auto h-7" />
          </div>
        </div>
      )}
      {!open && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <ImpactBadge impact={n.impact} />
          {showTickers && n.tickers.slice(0, 3).map((t) => <StockChip key={t} ticker={t} />)}
        </div>
      )}
    </li>
  );
}

/** 뉴스 목록: 검색·정렬·카테고리 필터·타임라인 보기 */
export function NewsList({
  query,
  limit,
  showControls = true,
  showTickers = true,
  allowTimeline = false,
  emptyText = "조건에 맞는 뉴스가 없습니다",
}: {
  query?: NewsQuery;
  limit?: number;
  showControls?: boolean;
  showTickers?: boolean;
  allowTimeline?: boolean;
  emptyText?: string;
}) {
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"latest" | "importance">("latest");
  const [cat, setCat] = useState<NewsCategory | "all">("all");
  const [view, setView] = useState<"list" | "timeline">("list");
  const { data, loading, error, reload } = useAsync(
    () => newsService.list({ ...query, q, sort, category: cat, limit }),
    [JSON.stringify(query), q, sort, cat, limit],
  );

  const grouped = useMemo(() => {
    const map = new Map<string, NewsItem[]>();
    data?.data.forEach((n) => {
      const d = n.publishedAt.slice(0, 10);
      map.set(d, [...(map.get(d) ?? []), n]);
    });
    return Array.from(map.entries());
  }, [data]);

  return (
    <div>
      {showControls && (
        <div className="mb-1 flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[180px] flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-fg-subtle" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="뉴스 검색"
                aria-label="뉴스 검색"
                className="h-8 w-full rounded-md border border-line bg-surface pl-8 pr-2 text-[13px] focus:border-accent focus:outline-none"
              />
            </div>
            <Segmented label="정렬" size="xs" value={sort} onChange={setSort} options={[{ value: "latest", label: "최신순" }, { value: "importance", label: "중요도순" }]} />
            {allowTimeline && <Segmented label="보기 방식" size="xs" value={view} onChange={setView} options={[{ value: "list", label: "목록" }, { value: "timeline", label: "타임라인" }]} />}
          </div>
          <div className="flex gap-1 overflow-x-auto scrollbar-none">
            {(["all", "company", "disclosure", "industry", "macro", "policy", "market"] as const).map((c) => (
              <button
                key={c}
                onClick={() => setCat(c)}
                aria-pressed={cat === c}
                className={cn("shrink-0 rounded-sm px-2 py-1 text-xs", cat === c ? "bg-fg text-bg" : "text-fg-muted hover:bg-surface-2")}
              >
                {c === "all" ? "전체" : NEWS_CATEGORY_LABEL[c]}
              </button>
            ))}
          </div>
        </div>
      )}
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading || !data ? (
        <div className="space-y-5 py-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonLines key={i} lines={3} />
          ))}
        </div>
      ) : data.data.length === 0 ? (
        <EmptyState title={emptyText} description={q ? `‘${q}’ 검색 결과가 없습니다. 다른 키워드로 검색해 보세요.` : undefined} />
      ) : view === "timeline" ? (
        <ol className="mt-2">
          {grouped.map(([date, items]) => (
            <li key={date} className="relative pb-2 pl-5 before:absolute before:bottom-0 before:left-[5px] before:top-2 before:w-px before:bg-line">
              <span className="absolute left-0 top-1.5 size-[11px] rounded-full border-2 border-fg bg-surface" />
              <p className="text-xs font-semibold text-fg">{fmtDate(date, { weekday: "short" })}</p>
              <ul className="divide-y divide-line">{items.map((n) => <NewsRow key={n.id} n={n} showTickers={showTickers} />)}</ul>
            </li>
          ))}
        </ol>
      ) : (
        <ul className="divide-y divide-line">{data.data.map((n) => <NewsRow key={n.id} n={n} showTickers={showTickers} />)}</ul>
      )}
      {data && <MetaLine meta={data.meta} compact className="mt-2" />}
    </div>
  );
}
