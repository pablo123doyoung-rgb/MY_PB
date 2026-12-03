"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import type { InvestmentIdea } from "@/lib/types";
import { ideaService } from "@/lib/services";
import { useAsync } from "@/hooks/use-async";
import { cn, fmtNum, fmtPct } from "@/lib/utils";
import { Change, Disclaimer, EmptyState, ErrorState, MetaLine, Panel, StockChip } from "@/components/common/primitives";
import { StancePill } from "@/components/common/stance";
import { AskPBLink } from "@/components/common/actions";
import { Badge } from "@/components/ui/badge";
import { Skeleton, SkeletonLines } from "@/components/ui/skeleton";

export function IdeasView() {
  const [theme, setTheme] = useState<string | undefined>();
  const themes = useAsync(() => ideaService.themes(), []);
  const ideas = useAsync(() => ideaService.ideas(theme), [theme]);
  const industries = useAsync(() => ideaService.industries(), []);

  const maxFlow = Math.max(...(themes.data?.data.map((t) => Math.abs(t.flow1M)) ?? [1]));
  const sorted = themes.data ? [...themes.data.data].sort((a, b) => b.change1M - a.change1M) : [];

  return (
    <div className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Panel title="테마별 성과와 자금 흐름" en="Themes · leading & lagging" flush>
          {themes.error ? (
            <ErrorState error={themes.error} onRetry={themes.reload} />
          ) : themes.loading ? (
            <SkeletonLines lines={10} className="p-4" />
          ) : (
            <table className="w-full text-[13px]">
              <thead className="text-left text-2xs text-fg-subtle">
                <tr className="border-b border-line">
                  <th className="px-4 py-2 font-medium">테마</th>
                  <th className="py-2 text-right font-medium">1일</th>
                  <th className="py-2 text-right font-medium">1개월</th>
                  <th className="hidden px-4 py-2 font-medium sm:table-cell">1개월 자금 유입·유출 (억원)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {sorted.map((t) => (
                  <tr key={t.id} className={cn("cursor-pointer hover:bg-surface-2", theme === t.id && "bg-surface-2")} onClick={() => setTheme(theme === t.id ? undefined : t.id)}>
                    <td className="px-4 py-2.5">
                      <span className="font-medium text-fg">{t.name}</span> <span className="text-2xs text-fg-subtle">{t.nameEn}</span>
                      {theme === t.id && <Check className="ml-1 inline size-3.5 text-accent" />}
                    </td>
                    <td className="py-2.5 text-right">
                      <Change pct={t.change1D} showArrow={false} />
                    </td>
                    <td className="py-2.5 text-right">
                      <Change pct={t.change1M} />
                    </td>
                    <td className="hidden px-4 py-2.5 sm:table-cell">
                      <div className="flex items-center gap-2">
                        <span className="relative h-2 flex-1">
                          <span className="absolute left-1/2 top-0 h-full w-px bg-line-strong" />
                          <span className={cn("absolute top-0 h-full rounded-[1px]", t.flow1M >= 0 ? "left-1/2 bg-up" : "right-1/2 bg-down")} style={{ width: `${(Math.abs(t.flow1M) / maxFlow) * 50}%` }} />
                        </span>
                        <span className={cn("num w-16 text-right text-xs", t.flow1M >= 0 ? "text-up" : "text-down")}>
                          {t.flow1M > 0 ? "+" : ""}
                          {fmtNum(t.flow1M)}
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {themes.data && <MetaLine meta={themes.data.meta} className="border-t border-line px-4 py-2" />}
        </Panel>

        <Panel title="산업별 투자 환경" en="Industry outlook" flush>
          {industries.error ? (
            <ErrorState error={industries.error} onRetry={industries.reload} />
          ) : industries.loading || !industries.data ? (
            <SkeletonLines lines={8} className="p-4" />
          ) : (
            <ul className="divide-y divide-line">
              {industries.data.data.map((i) => (
                <li key={i.id} className="flex items-center gap-3 px-4 py-2.5">
                  <span
                    className={cn(
                      "w-14 shrink-0 rounded-sm py-0.5 text-center text-2xs font-medium",
                      i.environment === "우호적" ? "bg-ok-soft text-ok" : i.environment === "중립" ? "bg-surface-2 text-fg-muted" : "bg-warn-soft text-warn",
                    )}
                  >
                    {i.environment}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13.5px] font-medium text-fg">
                      {i.name}
                      {i.policyBenefit && (
                        <Badge tone="accent" className="ml-1.5">
                          정책 수혜
                        </Badge>
                      )}
                    </p>
                    <p className="truncate text-xs text-fg-muted">{i.summary}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] text-fg-subtle">내년 이익 성장</p>
                    <p className={cn("num text-[13px] font-medium", i.earningsGrowth >= 0 ? "text-up" : "text-down")}>{fmtPct(i.earningsGrowth, 0)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <section aria-labelledby="ideas-h">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 id="ideas-h" className="text-lg font-bold text-fg">
            주요 투자 아이디어
          </h2>
          <div className="flex flex-wrap gap-1">
            <button onClick={() => setTheme(undefined)} aria-pressed={!theme} className={cn("rounded-sm px-2 py-1 text-xs", !theme ? "bg-fg text-bg" : "text-fg-muted hover:bg-surface-2")}>
              전체
            </button>
            {themes.data?.data.map((t) => (
              <button key={t.id} onClick={() => setTheme(t.id)} aria-pressed={theme === t.id} className={cn("rounded-sm px-2 py-1 text-xs", theme === t.id ? "bg-fg text-bg" : "text-fg-muted hover:bg-surface-2")}>
                {t.name}
              </button>
            ))}
          </div>
        </div>
        {ideas.error ? (
          <ErrorState error={ideas.error} onRetry={ideas.reload} />
        ) : ideas.loading ? (
          <div className="grid gap-4 lg:grid-cols-2">
            {[0, 1].map((i) => (
              <Skeleton key={i} className="h-80" />
            ))}
          </div>
        ) : ideas.data!.data.length === 0 ? (
          <EmptyState
            className="rounded-lg border border-dashed border-line-strong"
            title="이 테마의 투자 아이디어가 아직 없습니다"
            description="다른 테마를 선택하거나 AI PB에게 해당 테마에 대해 질문해 보세요."
            action={<AskPBLink context={{ type: "general", id: theme ?? "", label: themes.data?.data.find((t) => t.id === theme)?.name ?? "" }} question={`${themes.data?.data.find((t) => t.id === theme)?.name} 테마를 어떻게 보시나요?`} />}
          />
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {ideas.data!.data.map((i) => (
              <IdeaCard key={i.id} idea={i} />
            ))}
          </div>
        )}
        <Disclaimer className="mt-4" />
      </section>
    </div>
  );
}

function IdeaCard({ idea: i }: { idea: InvestmentIdea }) {
  return (
    <article className="flex flex-col rounded-lg border border-line bg-surface">
      <header className="border-b border-line p-5">
        <div className="flex flex-wrap items-center gap-2">
          <StancePill stance={i.stance} />
          <Badge tone="outline">{i.horizon}</Badge>
          {i.tags.map((t) => (
            <span key={t} className="text-2xs text-fg-subtle">
              #{t}
            </span>
          ))}
        </div>
        <h3 className="mt-2.5 text-[18px] font-bold leading-snug tracking-[-0.015em] text-fg">{i.title}</h3>
      </header>
      <div className="flex-1 space-y-4 p-5 text-[13.5px] leading-[1.7]">
        <div>
          <p className="text-xs font-semibold text-fg">발생 배경</p>
          <p className="mt-1 text-fg-muted">{i.background}</p>
        </div>
        <div>
          <p className="text-xs font-semibold text-fg">투자 논리</p>
          <p className="mt-1 text-fg-muted">{i.thesis}</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold text-fg">관련 종목</p>
            <div className="mt-1.5 flex flex-wrap gap-1">{i.relatedStocks.length ? i.relatedStocks.map((t) => <StockChip key={t} ticker={t} />) : <span className="text-xs text-fg-subtle">데이터 연동 후 제공</span>}</div>
          </div>
          <div>
            <p className="text-xs font-semibold text-fg">관련 ETF</p>
            <ul className="mt-1.5 space-y-0.5">
              {i.relatedEtfs.map((e) => (
                <li key={e.ticker} className="text-xs text-fg-muted">
                  {e.name} <span className="num text-fg-subtle">{e.ticker}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-xs font-semibold text-fg">주요 변수</p>
            <ul className="mt-1.5 space-y-0.5 text-xs text-fg-muted">{i.keyVariables.map((k) => <li key={k}>· {k}</li>)}</ul>
          </div>
          <div>
            <p className="text-xs font-semibold text-down">잠재적 리스크</p>
            <ul className="mt-1.5 space-y-0.5 text-xs text-fg-muted">{i.risks.map((k) => <li key={k}>· {k}</li>)}</ul>
          </div>
        </div>
        <div className="rounded-md bg-surface-2 p-3">
          <p className="text-xs font-semibold text-accent">AI 투자 인사이트</p>
          <p className="mt-1 text-[13px] text-fg">{i.aiInsight}</p>
        </div>
      </div>
      <footer className="flex items-center justify-between border-t border-line px-5 py-2.5">
        <span className="text-2xs text-fg-subtle">관련 ETF는 정보 제공용 예시이며 추천이 아닙니다.</span>
        <AskPBLink context={{ type: "idea", id: i.id, label: i.title }} question={`'${i.title}' 아이디어의 핵심 리스크는 무엇인가요?`} label="질문" variant="ghost" />
      </footer>
    </article>
  );
}
