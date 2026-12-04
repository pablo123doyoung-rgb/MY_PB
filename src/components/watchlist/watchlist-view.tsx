"use client";

import Link from "next/link";
import { PriceCell } from "@/components/common/price-cell";
import { useEffect, useState } from "react";
import { FolderPlus, Pencil, Plus, Trash2, X } from "lucide-react";
import type { StockSummary } from "@/lib/types";
import { stockService } from "@/lib/services";
import { useAsync } from "@/hooks/use-async";
import { useWatchlist } from "@/hooks/use-watchlist";
import { cn, fmtDate, fmtPct } from "@/lib/utils";
import { Change, EmptyState, ErrorState, Importance, MetaLine, Panel } from "@/components/common/primitives";
import { NewsList } from "@/components/common/news-list";
import { POSITION_LABEL, PositionBadge, type Position } from "@/components/pb/pb-views";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { SkeletonLines } from "@/components/ui/skeleton";

function AddTicker({ onAdd, existing }: { onAdd: (t: string) => void; existing: string[] }) {
  const [q, setQ] = useState("");
  const [res, setRes] = useState<StockSummary[]>([]);
  useEffect(() => {
    if (!q.trim()) return setRes([]);
    let alive = true;
    stockService.search(q, 6).then((r) => alive && setRes(r));
    return () => {
      alive = false;
    };
  }, [q]);
  return (
    <div className="relative w-full sm:w-72">
      <Plus className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-fg-subtle" />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="종목 추가 (이름·티커)" aria-label="관심종목 추가 검색" className="h-9 w-full rounded-md border border-line-strong bg-surface pl-8 pr-3 text-sm focus:border-accent focus:outline-none" />
      {q.trim() && (
        <ul className="absolute left-0 right-0 top-[calc(100%+4px)] z-20 overflow-hidden rounded-md border border-line bg-surface shadow-lg">
          {res.length === 0 ? (
            <li className="px-3 py-3 text-xs text-fg-subtle">‘{q}’ 검색 결과가 없습니다</li>
          ) : (
            res.map((r) => {
              const has = existing.includes(r.ticker);
              return (
                <li key={r.ticker}>
                  <button
                    disabled={has}
                    onClick={() => {
                      onAdd(r.ticker);
                      setQ("");
                    }}
                    className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-surface-2 disabled:opacity-50"
                  >
                    <span>
                      {r.name} <span className="num text-2xs text-fg-subtle">{r.ticker}</span>
                    </span>
                    <span className="text-2xs text-fg-subtle">{has ? "추가됨" : "추가"}</span>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}

export function WatchlistView() {
  const wl = useWatchlist();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const [editing, setEditing] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const group = wl.activeGroup;
  const tickers = mounted ? group.tickers : [];
  const key = tickers.join(",");
  const stocks = useAsync(() => stockService.list(tickers), [key]);
  // 실제 PB 포지션 (오늘 아침 판단)
  const positions = useAsync(async () => {
    const r = await fetch("/api/live/pb", { cache: "no-store" });
    const j = (await r.json()) as { stocks: { ticker: string; position: Position }[] };
    return Object.fromEntries(j.stocks.map((x) => [x.ticker, x.position])) as Record<string, Position>;
  }, []);
  const events = useAsync(() => stockService.upcomingEvents(tickers), [key]);

  const list = stocks.data?.data ?? [];
  // 등락 요약은 실제 시세가 있을 때만 (개인 모드)
  const priced = list.filter((s) => !s.priceHidden);
  const up = priced.filter((s) => s.changePct > 0).length;
  const avg = priced.length ? priced.reduce((a, s) => a + s.changePct, 0) / priced.length : 0;
  const best = [...priced].sort((a, b) => b.changePct - a.changePct)[0];
  const worst = [...priced].sort((a, b) => a.changePct - b.changePct)[0];
  const posCounts = list.reduce<Record<string, number>>((m, s) => {
    const p = positions.data?.[s.ticker];
    if (p) m[p] = (m[p] ?? 0) + 1;
    return m;
  }, {});

  if (!mounted) return <SkeletonLines lines={10} />;

  return (
    <div className="space-y-6">
      {/* 그룹 */}
      <div className="flex flex-wrap items-center gap-2 border-b border-line">
        {wl.groups.map((g) =>
          editing === g.id ? (
            <form
              key={g.id}
              onSubmit={(e) => {
                e.preventDefault();
                wl.renameGroup(g.id, nameDraft);
                setEditing(null);
              }}
              className="flex items-center gap-1 pb-2"
            >
              <input autoFocus value={nameDraft} onChange={(e) => setNameDraft(e.target.value)} aria-label="그룹 이름" className="h-8 w-32 rounded-md border border-accent px-2 text-sm" />
              <Button size="sm" type="submit">저장</Button>
              <Button size="icon-sm" variant="ghost" type="button" onClick={() => setEditing(null)} aria-label="취소">
                <X />
              </Button>
            </form>
          ) : (
            <button
              key={g.id}
              onClick={() => wl.setActive(g.id)}
              aria-pressed={g.id === group.id}
              className={cn("-mb-px border-b-2 px-1 pb-2.5 pt-1 text-sm font-medium", g.id === group.id ? "border-fg text-fg" : "border-transparent text-fg-subtle hover:text-fg")}
            >
              {g.name} <span className="num text-xs text-fg-subtle">{g.tickers.length}</span>
            </button>
          ),
        )}
        <button onClick={() => wl.addGroup(`그룹 ${wl.groups.length + 1}`)} className="mb-2 ml-1 inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-fg-muted hover:bg-surface-2">
          <FolderPlus className="size-3.5" /> 새 그룹
        </button>
        <div className="mb-2 ml-auto flex gap-1">
          <Button variant="ghost" size="sm" onClick={() => (setEditing(group.id), setNameDraft(group.name))}>
            <Pencil /> 이름 변경
          </Button>
          {wl.groups.length > 1 &&
            (confirmDelete ? (
              <span className="flex items-center gap-1 text-xs text-fg-muted">
                ‘{group.name}’과 그 안의 종목을 삭제할까요?
                <Button variant="outline" size="sm" onClick={() => (wl.removeGroup(group.id), setConfirmDelete(false))}>
                  삭제
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>
                  취소
                </Button>
              </span>
            ) : (
              <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(true)}>
                <Trash2 /> 그룹 삭제
              </Button>
            ))}
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-6">
          <Panel title={`${group.name} 종목`} actions={<AddTicker onAdd={(t) => wl.add(t, group.id)} existing={group.tickers} />} flush>
            {tickers.length === 0 ? (
              <EmptyState title="이 그룹에 종목이 없습니다" description="오른쪽 위 입력창에서 종목을 검색해 추가하세요. 추가한 종목은 이 브라우저에 저장되어 다시 방문해도 유지됩니다." />
            ) : stocks.error ? (
              <ErrorState error={stocks.error} onRetry={stocks.reload} />
            ) : stocks.loading ? (
              <SkeletonLines lines={6} className="p-4" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-[13.5px]">
                  <thead className="text-left text-2xs text-fg-subtle">
                    <tr className="border-b border-line">
                      <th className="px-4 py-2 font-medium">종목</th>
                      <th className="py-2 text-right font-medium" colSpan={2}>
                        시세
                      </th>
                      <th className="px-4 py-2 font-medium">오늘 PB 판단</th>
                      <th className="py-2 font-medium">그룹 이동</th>
                      <th className="w-10" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {list.map((s) => (
                      <tr key={s.ticker} className="hover:bg-surface-2">
                        <td className="px-4 py-2.5">
                          <Link href={`/pb/${s.ticker}/`} className="font-medium text-fg hover:text-accent">
                            {s.name}
                          </Link>
                          <span className="num ml-1.5 text-2xs text-fg-subtle">{s.ticker}</span>
                        </td>
                        <td className="py-2.5 text-right" colSpan={2}>
                          <PriceCell s={s} />
                        </td>
                        <td className="px-4 py-2.5">
                          {positions.data?.[s.ticker] ? (
                            <Link href={`/pb/${s.ticker}/`}>
                              <PositionBadge p={positions.data[s.ticker]} />
                            </Link>
                          ) : (
                            <span className="text-2xs text-fg-subtle">–</span>
                          )}
                        </td>
                        <td className="py-2.5">
                          <Select value={group.id} onChange={(e) => wl.moveTicker(s.ticker, group.id, e.target.value)} aria-label={`${s.name} 그룹 이동`} className="h-7 text-xs">
                            {wl.groups.map((g) => (
                              <option key={g.id} value={g.id}>
                                {g.name}
                              </option>
                            ))}
                          </Select>
                        </td>
                        <td className="pr-2">
                          <Button variant="ghost" size="icon-sm" onClick={() => wl.remove(s.ticker, group.id)} aria-label={`${s.name} 삭제`}>
                            <X />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {stocks.data && tickers.length > 0 && <MetaLine meta={stocks.data.meta} className="border-t border-line px-4 py-2" />}
          </Panel>

          <Panel title="관심종목 최신 뉴스" en="News">
            {tickers.length === 0 ? <EmptyState title="관심종목을 추가하면 관련 뉴스를 모아 보여드립니다" /> : <NewsList query={{ tickers }} emptyText="관심종목 관련 최신 뉴스가 없습니다" />}
          </Panel>
        </div>

        <aside className="space-y-6">
          <Panel title="관심종목 통합 브리핑" en="Watchlist briefing">
            {list.length === 0 ? (
              <p className="text-sm text-fg-subtle">종목을 추가하면 브리핑이 생성됩니다.</p>
            ) : (
              <div className="space-y-3 text-[13.5px] leading-[1.75] text-fg-muted">
                {priced.length > 0 && (
                  <p>
                    <span className="font-semibold text-fg">{group.name}</span> {priced.length}종목 중 <span className="font-semibold text-up">{up}종목 상승</span>, 평균 등락률은{" "}
                    <span className={cn("num font-semibold", avg >= 0 ? "text-up" : "text-down")}>{fmtPct(avg)}</span>입니다.
                    {best && worst && best.ticker !== worst.ticker && (
                      <>
                        {" "}
                        가장 강한 종목은 {best.name}(<span className="num">{fmtPct(best.changePct)}</span>), 가장 약한 종목은 {worst.name}(<span className="num">{fmtPct(worst.changePct)}</span>)입니다.
                      </>
                    )}
                  </p>
                )}
                {Object.keys(posCounts).length > 0 ? (
                  <p>
                    오늘 아침 PB 판단:{" "}
                    {(["accumulate", "hold", "reduce"] as Position[])
                      .filter((k) => posCounts[k])
                      .map((k) => `${POSITION_LABEL[k]} ${posCounts[k]}`)
                      .join(", ")}
                    . 같은 업종에 종목이 몰려 있으면 같은 변수에 함께 흔들릴 수 있습니다.
                  </p>
                ) : (
                  <p>국내 주요 종목을 담으면 오늘 아침 PB 판단을 함께 보여 드립니다.</p>
                )}
              </div>
            )}
          </Panel>

          <Panel title="예정된 주요 이벤트" en="Upcoming">
            {events.error ? (
              <ErrorState error={events.error} onRetry={events.reload} />
            ) : events.loading ? (
              <SkeletonLines lines={5} />
            ) : !events.data?.length ? (
              <p className="text-sm text-fg-subtle">예정된 이벤트가 없습니다.</p>
            ) : (
              <ul className="space-y-3">
                {events.data.slice(0, 8).map((e) => (
                  <li key={e.ticker + e.id} className="grid grid-cols-[3.25rem_1fr] gap-2">
                    <span className="num text-xs text-fg-subtle">{fmtDate(e.date, { year: undefined })}</span>
                    <div>
                      <p className="text-[13px] text-fg">
                        <span className="font-medium">{e.name}</span> · {e.title}
                      </p>
                      <div className="flex items-center gap-2">
                        <Importance level={e.importance} />
                        {!e.confirmed && <span className="text-2xs text-warn">미확정</span>}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <p className="text-2xs leading-relaxed text-fg-subtle">관심종목은 회원가입 없이 이 브라우저의 Local Storage에 저장됩니다. 브라우저 데이터를 지우면 함께 삭제됩니다. 실제 계좌·자산은 연동하지 않습니다.</p>
        </aside>
      </div>
    </div>
  );
}
