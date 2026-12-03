"use client";

import { useMemo, useState } from "react";
import { ChevronDown, FileText, Search } from "lucide-react";
import type { ReportCategory, ResearchReport } from "@/lib/types";
import { researchService } from "@/lib/services";
import { stockName } from "@/lib/services/registry";
import { useAsync } from "@/hooks/use-async";
import { cn, fmtDate, fmtNum, RATING_LABEL } from "@/lib/utils";
import { AskPBLink } from "@/components/common/actions";
import { EmptyState, ErrorState, MetaLine, Panel, StockChip } from "@/components/common/primitives";
import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/input";
import { SkeletonLines } from "@/components/ui/skeleton";

const CAT_LABEL: Record<ReportCategory, string> = { company: "기업 분석", industry: "산업 분석", macro: "거시경제", strategy: "투자 전략" };

const fmtTarget = (r: ResearchReport, v: number) => (r.ticker && /^\d/.test(r.ticker) ? `${fmtNum(v)}원` : `$${fmtNum(v)}`);

function ReportRow({ r }: { r: ResearchReport }) {
  const [open, setOpen] = useState(false);
  const tChange = r.target && r.prevTarget ? r.target - r.prevTarget : 0;
  const ratingChanged = r.rating && r.prevRating && r.rating !== r.prevRating;
  return (
    <li className="py-3.5">
      <div className="flex flex-wrap items-center gap-2 text-2xs text-fg-subtle">
        <span className="num">{fmtDate(r.date)}</span>
        <span className="font-medium text-fg-muted">{r.broker}</span>
        <Badge tone="outline">{CAT_LABEL[r.category]}</Badge>
        {r.industry && <span>{r.industry}</span>}
        {r.analyst && <span>{r.analyst}</span>}
      </div>
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="mt-1 flex w-full items-start gap-2 text-left">
        <FileText className="mt-0.5 size-4 shrink-0 text-fg-subtle" />
        <span className="flex-1 text-[14.5px] font-medium leading-snug text-fg hover:text-accent">{r.title}</span>
        <ChevronDown className={cn("mt-0.5 size-4 shrink-0 text-fg-subtle transition-transform", open && "rotate-180")} />
      </button>
      {(r.rating || r.target) && (
        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 pl-6 text-xs">
          {r.ticker && <StockChip ticker={r.ticker} />}
          {r.rating && (
            <span className="text-fg-muted">
              투자의견 {ratingChanged && <span className="text-fg-subtle">{RATING_LABEL[r.prevRating!]} → </span>}
              <span className={cn("font-semibold", ratingChanged ? "text-accent" : "text-fg")}>{RATING_LABEL[r.rating]}</span>
            </span>
          )}
          {r.target && (
            <span className="num text-fg-muted">
              목표가 {r.prevTarget && r.prevTarget !== r.target && <span className="text-fg-subtle">{fmtTarget(r, r.prevTarget)} → </span>}
              <span className="font-semibold text-fg">{fmtTarget(r, r.target)}</span>
              {tChange !== 0 && <span className={cn("ml-1", tChange > 0 ? "text-up" : "text-down")}>{tChange > 0 ? "▲ 상향" : "▼ 하향"}</span>}
            </span>
          )}
        </div>
      )}
      {open && (
        <div className="ml-6 mt-2.5 rounded-md bg-surface-2 p-3.5">
          <p className="text-xs font-semibold text-accent">AI 핵심 요약</p>
          <ul className="mt-1.5 space-y-1 text-[13px] leading-relaxed text-fg-muted">
            {r.aiSummary.map((s) => (
              <li key={s}>· {s}</li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-2.5">
            {r.originalUrl ? (
              <a href={r.originalUrl} className="text-xs text-accent hover:underline" target="_blank" rel="noreferrer">
                리포트 원문 보기
              </a>
            ) : (
              <span className="text-2xs text-fg-subtle">원문: 정식 이용 권한 확보 후 제공 예정 (예시 리포트)</span>
            )}
            <AskPBLink context={{ type: "general", id: r.id, label: r.title }} question={`'${r.title}' 리포트의 핵심 논리를 쉽게 설명해주세요.`} label="리포트 질문" variant="ghost" className="ml-auto h-7" />
          </div>
        </div>
      )}
    </li>
  );
}

export function ResearchView() {
  const [q, setQ] = useState("");
  const [broker, setBroker] = useState("");
  const [cat, setCat] = useState<ReportCategory | "all">("all");
  const [ticker, setTicker] = useState("");
  const [industry, setIndustry] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const brokers = useAsync(() => researchService.brokers(), []);
  const all = useAsync(() => researchService.reports(), []);
  const { data, loading, error, reload } = useAsync(
    () => researchService.reports({ q, broker: broker || undefined, category: cat, ticker: ticker || undefined, industry: industry || undefined, from: from || undefined, to: to || undefined }),
    [q, broker, cat, ticker, industry, from, to],
  );

  const tickers = useMemo(() => Array.from(new Set(all.data?.data.map((r) => r.ticker).filter(Boolean) as string[])), [all.data]);
  const industries = useMemo(() => Array.from(new Set(all.data?.data.map((r) => r.industry).filter(Boolean) as string[])), [all.data]);
  const changes = (all.data?.data ?? []).filter((r) => r.target && r.prevTarget && r.target !== r.prevTarget);
  const ratingChanges = (all.data?.data ?? []).filter((r) => r.rating && r.prevRating && r.rating !== r.prevRating);

  const comparable = tickers.filter((t) => (all.data?.data ?? []).filter((r) => r.ticker === t).length >= 2);
  const [cmp, setCmp] = useState("005930");
  const cmpList = (all.data?.data ?? []).filter((r) => r.ticker === cmp);
  const reset = () => (setQ(""), setBroker(""), setCat("all"), setTicker(""), setIndustry(""), setFrom(""), setTo(""));

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0 space-y-4">
        <div className="rounded-lg border border-line bg-surface p-4">
          <div className="flex flex-wrap gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-subtle" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="리포트 제목·내용 검색" aria-label="리포트 검색" className="h-9 w-full rounded-md border border-line-strong bg-surface pl-9 pr-3 text-sm focus:border-accent focus:outline-none" />
            </div>
            <Select value={broker} onChange={(e) => setBroker(e.target.value)} aria-label="증권사">
              <option value="">전체 증권사</option>
              {brokers.data?.map((b) => <option key={b}>{b}</option>)}
            </Select>
            <Select value={ticker} onChange={(e) => setTicker(e.target.value)} aria-label="종목">
              <option value="">전체 종목</option>
              {tickers.map((t) => (
                <option key={t} value={t}>
                  {stockName(t) ?? t}
                </option>
              ))}
            </Select>
            <Select value={industry} onChange={(e) => setIndustry(e.target.value)} aria-label="산업">
              <option value="">전체 산업</option>
              {industries.map((t) => <option key={t}>{t}</option>)}
            </Select>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <div className="flex gap-1">
              {(["all", "company", "industry", "macro", "strategy"] as const).map((c) => (
                <button key={c} onClick={() => setCat(c)} aria-pressed={cat === c} className={cn("rounded-sm px-2 py-1 text-xs", cat === c ? "bg-fg text-bg" : "text-fg-muted hover:bg-surface-2")}>
                  {c === "all" ? "전체" : CAT_LABEL[c]}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5 text-xs text-fg-muted">
              <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="시작일" className="num h-8 rounded-md border border-line bg-surface px-2" />
              ~
              <input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="종료일" className="num h-8 rounded-md border border-line bg-surface px-2" />
            </div>
            <button onClick={reset} className="ml-auto text-xs text-fg-subtle hover:text-fg">
              필터 초기화
            </button>
          </div>
        </div>

        <Panel title="리포트" en="Reports" actions={data && <span className="num text-xs text-fg-subtle">{data.data.length}건</span>}>
          {error ? (
            <ErrorState error={error} onRetry={reload} />
          ) : loading || !data ? (
            <SkeletonLines lines={10} />
          ) : data.data.length === 0 ? (
            <EmptyState title="조건에 맞는 리포트가 없습니다" description="필터를 줄이거나 검색어를 바꿔 보세요." action={<button onClick={reset} className="text-xs text-accent hover:underline">필터 초기화</button>} />
          ) : (
            <ul className="-my-3.5 divide-y divide-line">{data.data.map((r) => <ReportRow key={r.id} r={r} />)}</ul>
          )}
          {data && <MetaLine meta={data.meta} className="mt-4" />}
        </Panel>
      </div>

      <aside className="space-y-6" aria-label="목표주가·투자의견 변경 및 비교">
        <Panel title="복수 리포트 의견 비교" en="Compare views">
          <Select value={cmp} onChange={(e) => setCmp(e.target.value)} aria-label="비교할 종목" className="w-full">
            {comparable.map((t) => (
              <option key={t} value={t}>
                {stockName(t) ?? t}
              </option>
            ))}
          </Select>
          <div className="mt-3 space-y-3">
            {cmpList.map((r) => (
              <div key={r.id} className="rounded-md border border-line p-3">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-[13px] font-semibold text-fg">{r.broker}</p>
                  <p className="num text-xs text-fg-muted">
                    {r.rating && RATING_LABEL[r.rating]} · {r.target && fmtTarget(r, r.target)}
                  </p>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-fg-muted">{r.aiSummary[0]}</p>
              </div>
            ))}
          </div>
          {cmpList.length > 1 && (
            <p className="mt-3 rounded-md bg-surface-2 p-3 text-xs leading-relaxed text-fg-muted">
              <span className="font-semibold text-accent">AI 비교 요약</span> 목표주가 범위는{" "}
              <span className="num font-medium text-fg">
                {fmtTarget(cmpList[0], Math.min(...cmpList.map((r) => r.target ?? Infinity)))}~{fmtTarget(cmpList[0], Math.max(...cmpList.map((r) => r.target ?? 0)))}
              </span>
              입니다. 의견이 갈리는 지점은 각 리포트가 가정하는 핵심 변수(환율, 신제품 일정 등)의 차이입니다.
            </p>
          )}
        </Panel>

        <Panel title="목표주가 상향·하향" flush>
          <ul className="divide-y divide-line">
            {changes.map((r) => {
              const up = r.target! > r.prevTarget!;
              return (
                <li key={r.id} className="flex items-center gap-2 px-4 py-2.5 text-[13px]">
                  <span className={cn("w-9 shrink-0 rounded-sm py-0.5 text-center text-2xs font-medium", up ? "bg-up-soft text-up" : "bg-down-soft text-down")}>{up ? "상향" : "하향"}</span>
                  <span className="min-w-0 flex-1 truncate">
                    <span className="font-medium text-fg">{stockName(r.ticker!) ?? r.ticker}</span> <span className="text-2xs text-fg-subtle">{r.broker}</span>
                  </span>
                  <span className="num text-xs text-fg-muted">
                    {fmtNum(r.prevTarget!)}→<span className="text-fg">{fmtNum(r.target!)}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </Panel>

        <Panel title="투자의견 변경" flush>
          <ul className="divide-y divide-line">
            {ratingChanges.map((r) => (
              <li key={r.id} className="px-4 py-2.5 text-[13px]">
                <span className="font-medium text-fg">{stockName(r.ticker!) ?? r.ticker}</span> <span className="text-2xs text-fg-subtle">{r.broker} · {fmtDate(r.date, { year: undefined })}</span>
                <p className="text-xs text-fg-muted">
                  {RATING_LABEL[r.prevRating!]} → <span className="font-semibold text-accent">{RATING_LABEL[r.rating!]}</span>
                </p>
              </li>
            ))}
          </ul>
        </Panel>
        <p className="text-2xs leading-relaxed text-fg-subtle">‘예시증권 A~G’, ‘Demo Securities’는 실존 증권사가 아니며, 모든 리포트는 시연용 예시입니다.</p>
      </aside>
    </div>
  );
}
