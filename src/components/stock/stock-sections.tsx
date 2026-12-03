"use client";

import { useState } from "react";
import { ArrowUp, CalendarClock, FileText, Loader2 } from "lucide-react";
import Link from "next/link";
import type { AIStockView, AnalystConsensus, BullBearCase, CatalystEvent, ChatMessage, Currency, Financials, Rating, StockDetail, Valuation } from "@/lib/types";
import { aiService } from "@/lib/services";
import { cn, fmtDate, fmtDateTime, fmtNum, fmtPct, fmtPriceBare, RATING_LABEL } from "@/lib/utils";
import { Disclaimer, Importance, NoData, Panel } from "@/components/common/primitives";
import { StanceScale } from "@/components/common/stance";
import { FinancialBarChart, MultiLineChart } from "@/components/common/charts";
import { RichText } from "@/components/common/rich-text";
import { Segmented } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

/* ───────── AI PB Investment View ───────── */

export function AIInvestmentView({ v, name }: { v: AIStockView | null; name: string }) {
  if (!v)
    return (
      <Panel id="ai-view" title="AI PB Investment View" className="scroll-mt-36">
        <NoData label="AI 분석 데이터 없음" reason={`${name}에 대한 AI 분석은 재무·뉴스 데이터 연동 후 제공됩니다. 근거 없는 분석을 임의로 생성하지 않습니다.`} />
      </Panel>
    );
  const blocks = [
    { t: "최근 주가 변동 원인", d: v.recentMoveCause },
    { t: "기업 펀더멘털", d: v.fundamental },
    { t: "밸류에이션", d: v.valuation },
    { t: "시장 심리·수급", d: v.sentiment },
    { t: "단기 투자 관점", d: v.shortTerm },
    { t: "중장기 투자 관점", d: v.longTerm },
  ];
  return (
    <section id="ai-view" aria-labelledby="ai-view-h" className="scroll-mt-36 rounded-lg border border-line bg-surface">
      <div className="grid gap-6 border-b border-line p-5 md:grid-cols-[280px_minmax(0,1fr)] md:p-6">
        <div>
          <h2 id="ai-view-h" className="mb-3 text-xs font-semibold text-accent">
            AI PB Investment View
          </h2>
          <StanceScale stance={v.stance} confidence={v.confidence} size="lg" />
        </div>
        <div className="min-w-0">
          <p className="text-[18px] font-semibold leading-[1.55] tracking-[-0.015em] text-fg md:text-[20px]">{v.summary}</p>
          <p className="mt-4 text-xs font-semibold text-fg">스탠스 판단 근거</p>
          <ul className="mt-2 space-y-1.5">
            {v.rationale.map((r) => (
              <li key={r} className="relative pl-4 text-[13.5px] leading-relaxed text-fg-muted before:absolute before:left-0 before:top-[0.7em] before:h-[2px] before:w-2 before:bg-accent">
                {r}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="grid gap-px bg-line md:grid-cols-2 xl:grid-cols-3">
        {blocks.map((b) => (
          <div key={b.t} className="bg-surface p-4">
            <p className="text-[13px] font-semibold text-fg">{b.t}</p>
            <p className="mt-1.5 text-[13px] leading-[1.7] text-fg-muted">{b.d}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-5 border-t border-line p-5 md:grid-cols-2">
        <div>
          <p className="text-[13px] font-semibold text-fg">향후 주요 변수</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {v.keyVariables.map((k) => (
              <span key={k} className="rounded-sm bg-surface-2 px-2 py-1 text-xs text-fg-muted">
                {k}
              </span>
            ))}
          </div>
        </div>
        <div>
          <p className="text-[13px] font-semibold text-fg">투자 시 유의사항</p>
          <ul className="mt-2 space-y-1.5">
            {v.cautions.map((c) => (
              <li key={c} className="border-l-2 border-warn pl-2.5 text-[12.5px] leading-relaxed text-fg-muted">
                {c}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/* ───────── 재무 ───────── */

export function FundamentalSection({ f }: { f: Financials | null }) {
  const [mode, setMode] = useState<"annual" | "quarterly">("annual");
  if (!f)
    return (
      <Panel id="fundamental" title="Fundamental Analysis" en="재무 분석" className="scroll-mt-36">
        <NoData label="재무 데이터 없음" reason="Open DART·재무 데이터 API 연동 후 제공됩니다." />
      </Panel>
    );
  const rows = f[mode];
  const growth = (k: "revenue" | "operatingIncome", i: number) => {
    if (i === 0) return null;
    const prev = rows[i - 1][k];
    if (prev <= 0) return null;
    return ((rows[i][k] - prev) / Math.abs(prev)) * 100;
  };
  const metrics: { label: string; key: keyof (typeof rows)[number]; fmt: (v: number | null) => string }[] = [
    { label: `매출액 (${f.unit})`, key: "revenue", fmt: (v) => (v === null ? "-" : fmtNum(v, 1)) },
    { label: `영업이익 (${f.unit})`, key: "operatingIncome", fmt: (v) => (v === null ? "-" : fmtNum(v, 1)) },
    { label: `순이익 (${f.unit})`, key: "netIncome", fmt: (v) => (v === null ? "-" : fmtNum(v, 1)) },
    { label: "영업이익률 (%)", key: "opMargin", fmt: (v) => (v === null ? "-" : fmtNum(v, 1)) },
    { label: "ROE (%)", key: "roe", fmt: (v) => (v === null ? "-" : fmtNum(v, 1)) },
    { label: `EPS (${f.epsUnit})`, key: "eps", fmt: (v) => (v === null ? "-" : fmtNum(v, f.epsUnit === "원" ? 0 : 2)) },
    { label: "부채비율 (%)", key: "debtRatio", fmt: (v) => (v === null ? "-" : fmtNum(v, 1)) },
    { label: `영업현금흐름 (${f.unit})`, key: "operatingCashFlow", fmt: (v) => (v === null ? "-" : fmtNum(v, 1)) },
    { label: `잉여현금흐름 (${f.unit})`, key: "freeCashFlow", fmt: (v) => (v === null ? "-" : fmtNum(v, 1)) },
  ];
  return (
    <Panel
      id="fundamental"
      title="Fundamental Analysis"
      en="재무 분석"
      className="scroll-mt-36"
      actions={<Segmented label="재무 기간" size="xs" value={mode} onChange={setMode} options={[{ value: "annual", label: "연간" }, { value: "quarterly", label: "분기" }]} />}
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <p className="mb-1 text-xs font-medium text-fg-muted">매출액 · 영업이익 ({f.unit})</p>
          <FinancialBarChart
            data={rows.map((r) => ({ period: r.period, revenue: r.revenue, op: r.operatingIncome }))}
            series={[
              { key: "revenue", name: "매출액", color: "var(--chart-1)" },
              { key: "op", name: "영업이익", color: "var(--chart-2)" },
            ]}
            unit={f.unit}
            highlightLastAsEstimate
          />
        </div>
        <div>
          <p className="mb-1 text-xs font-medium text-fg-muted">영업이익률 (%)</p>
          <MultiLineChart
            data={rows.map((r) => ({ t: r.period, m: r.opMargin }))}
            series={[{ key: "m", name: "영업이익률", color: "var(--chart-1)" }]}
            xFormatter={(t) => t}
            valueFormatter={(v) => fmtNum(v, 0)}
            height={240}
          />
        </div>
      </div>
      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[560px] text-[13px]">
          <thead>
            <tr className="border-b border-line-strong">
              <th className="py-2 pr-3 text-left text-xs font-medium text-fg-subtle">항목</th>
              {rows.map((r) => (
                <th key={r.period} className={cn("num px-2 py-2 text-right text-xs font-semibold", r.period.includes("E") ? "text-fg-subtle" : "text-fg")}>
                  {r.period}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {metrics.map((m) => (
              <tr key={m.label}>
                <td className="py-2 pr-3 text-fg-muted">{m.label}</td>
                {rows.map((r) => {
                  const v = r[m.key] as number | null;
                  return (
                    <td key={r.period} className={cn("num px-2 py-2 text-right", v !== null && v < 0 ? "text-down" : "text-fg", r.period.includes("E") && "bg-surface-2")}>
                      {m.fmt(v)}
                    </td>
                  );
                })}
              </tr>
            ))}
            <tr>
              <td className="py-2 pr-3 text-fg-muted">매출 성장률 (%)</td>
              {rows.map((r, i) => {
                const g = growth("revenue", i);
                return (
                  <td key={r.period} className={cn("num px-2 py-2 text-right", g === null ? "text-fg-subtle" : g >= 0 ? "text-up" : "text-down")}>
                    {g === null ? "-" : fmtPct(g, 1)}
                  </td>
                );
              })}
            </tr>
            <tr>
              <td className="py-2 pr-3 text-fg-muted">영업이익 성장률 (%)</td>
              {rows.map((r, i) => {
                const g = growth("operatingIncome", i);
                return (
                  <td key={r.period} className={cn("num px-2 py-2 text-right", g === null ? "text-fg-subtle" : g >= 0 ? "text-up" : "text-down")}>
                    {g === null ? "-" : fmtPct(g, 1)}
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-2xs text-fg-subtle">E: 추정치(음영). 분기 ROE는 제공하지 않습니다. 성장률은 {mode === "annual" ? "전년" : "직전 분기"} 대비. (Demo 데이터)</p>
    </Panel>
  );
}

/* ───────── 밸류에이션 ───────── */

export function ValuationSection({ v, name }: { v: Valuation | null; name: string }) {
  if (!v)
    return (
      <Panel id="valuation" title="Valuation" en="밸류에이션" className="scroll-mt-36">
        <NoData label="밸류에이션 데이터 없음" />
      </Panel>
    );
  const tiles = [
    { l: "PER", v: v.per, s: "배" },
    { l: "PBR", v: v.pbr, s: "배" },
    { l: "PSR", v: v.psr, s: "배" },
    { l: "EV/EBITDA", v: v.evEbitda, s: "배" },
    { l: "배당수익률", v: v.dividendYield, s: "%" },
  ];
  return (
    <Panel id="valuation" title="Valuation" en="밸류에이션" className="scroll-mt-36">
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-line bg-line sm:grid-cols-5">
        {tiles.map((t) => (
          <div key={t.l} className="bg-surface px-3 py-3">
            <p className="text-2xs text-fg-subtle">{t.l}</p>
            <p className="num mt-0.5 text-lg font-semibold text-fg">
              {t.v === null ? <span className="text-sm font-normal text-fg-subtle">데이터 없음</span> : <>{fmtNum(t.v, 2)}<span className="ml-0.5 text-xs font-normal text-fg-subtle">{t.s}</span></>}
            </p>
          </div>
        ))}
      </div>
      <div className="mt-5 grid gap-6 lg:grid-cols-2">
        <div>
          <p className="mb-1 text-xs font-medium text-fg-muted">과거 PER 추이 (배)</p>
          <MultiLineChart
            data={v.history.map((h) => ({ t: h.period, per: h.per as number }))}
            series={[{ key: "per", name: "PER", color: "var(--chart-1)" }]}
            xFormatter={(t) => t.replace("현재(12M Fwd)", "현재")}
            valueFormatter={(x) => fmtNum(x, 0)}
            height={200}
          />
          <p className="mt-1 text-2xs text-fg-subtle">적자 연도는 PER을 산출하지 않습니다.</p>
        </div>
        <div>
          <p className="mb-2 text-xs font-medium text-fg-muted">동종업계 비교</p>
          <table className="w-full text-[13px]">
            <thead>
              <tr className="border-b border-line-strong text-2xs text-fg-subtle">
                <th className="py-1.5 text-left font-medium">기업</th>
                <th className="py-1.5 text-right font-medium">PER</th>
                <th className="py-1.5 text-right font-medium">PBR</th>
                <th className="py-1.5 text-right font-medium">EV/EBITDA</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              <tr className="bg-surface-2 font-medium">
                <td className="py-2 pl-1 text-fg">{name}</td>
                <td className="num py-2 text-right">{v.per ? fmtNum(v.per, 1) : "-"}</td>
                <td className="num py-2 text-right">{v.pbr ? fmtNum(v.pbr, 2) : "-"}</td>
                <td className="num py-2 pr-1 text-right">{v.evEbitda ? fmtNum(v.evEbitda, 1) : "-"}</td>
              </tr>
              {v.peers.map((p) => (
                <tr key={p.ticker}>
                  <td className="py-2 pl-1 text-fg-muted">
                    {p.name} <span className="num text-2xs text-fg-subtle">{p.ticker}</span>
                  </td>
                  <td className="num py-2 text-right text-fg">{p.per ? fmtNum(p.per, 1) : "-"}</td>
                  <td className="num py-2 text-right text-fg">{p.pbr ? fmtNum(p.pbr, 2) : "-"}</td>
                  <td className="num py-2 pr-1 text-right text-fg">{p.evEbitda ? fmtNum(p.evEbitda, 1) : "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-2xs text-fg-subtle">12개월 선행 기준 (Demo 데이터)</p>
        </div>
      </div>
    </Panel>
  );
}

/* ───────── 컨센서스 ───────── */

const RATING_ORDER: Rating[] = ["strong_buy", "buy", "hold", "sell", "strong_sell"];
const RATING_SHADE: Record<Rating, string> = {
  strong_buy: "bg-fg",
  buy: "bg-fg-muted",
  hold: "bg-line-strong",
  sell: "bg-fg-subtle/50",
  strong_sell: "bg-fg-subtle",
};

export function ConsensusSection({ c, price, currency }: { c: AnalystConsensus | null; price: number; currency: Currency }) {
  if (!c)
    return (
      <Panel id="consensus" title="Analyst Consensus" en="증권사 컨센서스" className="scroll-mt-36">
        <NoData label="컨센서스 데이터 없음" reason="이 종목의 증권사 투자의견·목표주가 데이터가 아직 연동되지 않았습니다. 실제 데이터가 없는 경우 임의의 값을 생성하지 않습니다." />
      </Panel>
    );
  const total = RATING_ORDER.reduce((a, r) => a + c.distribution[r], 0);
  const gap = ((c.avgTarget - price) / price) * 100;
  const pos = (x: number) => ((x - c.lowTarget) / (c.highTarget - c.lowTarget)) * 100;
  return (
    <Panel id="consensus" title="Analyst Consensus" en="증권사 컨센서스" className="scroll-mt-36">
      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <p className="text-xs font-medium text-fg-muted">투자의견 분포 · 커버리지 {c.coverage}곳</p>
          <div className="mt-2 flex h-3 overflow-hidden rounded-sm">
            {RATING_ORDER.filter((r) => c.distribution[r] > 0).map((r) => (
              <span key={r} className={cn("border-r-2 border-surface last:border-r-0", RATING_SHADE[r])} style={{ width: `${(c.distribution[r] / total) * 100}%` }} title={`${RATING_LABEL[r]} ${c.distribution[r]}`} />
            ))}
          </div>
          <ul className="mt-2 grid grid-cols-5 text-center text-2xs">
            {RATING_ORDER.map((r) => (
              <li key={r}>
                <span className={cn("mx-auto mb-1 block size-2 rounded-[1px]", RATING_SHADE[r])} />
                <span className="text-fg-subtle">{RATING_LABEL[r]}</span>
                <span className="num block font-semibold text-fg">{c.distribution[r]}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="text-xs font-medium text-fg-muted">목표주가</p>
          <div className="mt-2 flex items-baseline gap-3">
            <p className="num text-2xl font-semibold text-fg">{fmtPriceBare(c.avgTarget, currency)}</p>
            <p className="text-xs text-fg-muted">
              평균 · 현재가 대비 <span className={cn("num font-semibold", gap >= 0 ? "text-up" : "text-down")}>{fmtPct(gap, 1)}</span>
            </p>
          </div>
          <div className="relative mt-5 h-1 rounded-full bg-surface-3">
            <span className="absolute -top-1.5 h-4 w-0.5 bg-accent" style={{ left: `${Math.min(Math.max(pos(price), 0), 100)}%` }} title="현재가" />
            <span className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-fg" style={{ left: `${pos(c.avgTarget)}%` }} title="평균 목표가" />
          </div>
          <div className="mt-2 flex justify-between text-2xs text-fg-subtle">
            <span>
              최저 <span className="num text-fg-muted">{fmtPriceBare(c.lowTarget, currency)}</span>
            </span>
            <span className="text-accent">│ 현재가</span>
            <span>
              최고 <span className="num text-fg-muted">{fmtPriceBare(c.highTarget, currency)}</span>
            </span>
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div>
          <p className="mb-2 text-xs font-medium text-fg-muted">최근 목표주가 변경</p>
          <table className="w-full text-[13px]">
            <tbody className="divide-y divide-line border-y border-line">
              {c.changes.map((ch) => {
                const d = ch.prevTarget ? ch.newTarget - ch.prevTarget : 0;
                return (
                  <tr key={ch.date + ch.broker}>
                    <td className="num py-2 text-2xs text-fg-subtle">{fmtDate(ch.date, { year: undefined })}</td>
                    <td className="py-2 text-fg-muted">{ch.broker}</td>
                    <td className="py-2 text-xs text-fg-muted">{RATING_LABEL[ch.rating]}</td>
                    <td className="num py-2 text-right text-fg">
                      {ch.prevTarget && <span className="text-fg-subtle">{fmtPriceBare(ch.prevTarget, currency)} → </span>}
                      {fmtPriceBare(ch.newTarget, currency)}
                      <span className={cn("ml-1 text-2xs", d > 0 ? "text-up" : d < 0 ? "text-down" : "text-flat")}>{d > 0 ? "▲" : d < 0 ? "▼" : "유지"}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div>
          <p className="mb-2 text-xs font-medium text-fg-muted">주요 증권사 리포트</p>
          {c.reports.length === 0 ? (
            <p className="rounded-md bg-surface-2 p-3 text-xs text-fg-subtle">최근 리포트 데이터가 없습니다.</p>
          ) : (
            <ul className="space-y-2">
              {c.reports.map((r) => (
                <li key={r.id} className="flex gap-2 rounded-md border border-line p-3">
                  <FileText className="mt-0.5 size-4 shrink-0 text-fg-subtle" />
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium text-fg">{r.title}</p>
                    <p className="mt-0.5 text-2xs text-fg-subtle">
                      {r.broker} · {fmtDate(r.date)} · {RATING_LABEL[r.rating]} · 목표가 <span className="num">{fmtPriceBare(r.target, currency)}</span>
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <Link href="/research/" className="mt-2 inline-block text-xs text-accent hover:underline">
            리서치 센터에서 더 보기
          </Link>
        </div>
      </div>
      <p className="mt-3 text-2xs text-fg-subtle">‘예시증권’·‘Demo Securities’는 실존 증권사가 아닌 시연용 이름입니다.</p>
    </Panel>
  );
}

/* ───────── Bull / Bear ───────── */

export function BullBearSection({ bb }: { bb: BullBearCase | null }) {
  if (!bb)
    return (
      <Panel id="bullbear" title="Bull Case & Bear Case" className="scroll-mt-36">
        <NoData label="시나리오 분석 없음" />
      </Panel>
    );
  const col = (title: string, tone: "up" | "down", groups: { t: string; items: string[] }[]) => (
    <div className="bg-surface p-5">
      <p className={cn("text-[15px] font-bold", tone === "up" ? "text-up" : "text-down")}>
        {tone === "up" ? "▲" : "▼"} {title}
      </p>
      <div className="mt-3 space-y-4">
        {groups.map((g) => (
          <div key={g.t}>
            <p className="text-xs font-semibold text-fg">{g.t}</p>
            <ul className="mt-1.5 space-y-1">
              {g.items.map((i) => (
                <li key={i} className="text-[13px] leading-relaxed text-fg-muted">
                  {i}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
  return (
    <section id="bullbear" aria-label="Bull Case & Bear Case" className="scroll-mt-36">
      <h2 className="mb-3 text-[15px] font-semibold text-fg">
        Bull Case & Bear Case <span className="ml-1 text-xs font-normal text-fg-subtle">긍정·부정 시나리오</span>
      </h2>
      <div className="grid gap-px overflow-hidden rounded-lg border border-line bg-line md:grid-cols-2">
        {col("Bull Case", "up", [
          { t: "주요 성장 동력", items: bb.bull.growthDrivers },
          { t: "상승 촉매", items: bb.bull.catalysts },
          { t: "실적 개선 가능성", items: bb.bull.earningsUpside },
        ])}
        {col("Bear Case", "down", [
          { t: "하락 리스크", items: bb.bear.risks },
          { t: "경쟁 환경", items: bb.bear.competition },
          { t: "불확실성", items: bb.bear.uncertainties },
        ])}
      </div>
    </section>
  );
}

/* ───────── 카탈리스트 ───────── */

const CAT_LABEL: Record<CatalystEvent["type"], string> = { earnings: "실적", dividend: "배당", product: "제품", industry: "산업", policy: "정책", other: "기타" };

export function CatalystSection({ events }: { events: CatalystEvent[] }) {
  const sorted = [...events].sort((a, b) => a.date.localeCompare(b.date));
  return (
    <Panel id="catalysts" title="Catalyst & Upcoming Events" en="예정 이벤트" className="scroll-mt-36">
      {sorted.length === 0 ? (
        <NoData label="예정 이벤트 데이터 없음" />
      ) : (
        <ol className="relative space-y-4 pl-5 before:absolute before:bottom-1 before:left-[5px] before:top-1 before:w-px before:bg-line">
          {sorted.map((e) => (
            <li key={e.id} className="relative">
              <span className={cn("absolute -left-5 top-1 size-[11px] rounded-full border-2 bg-surface", e.importance === "high" ? "border-fg" : "border-line-strong")} />
              <div className="flex flex-wrap items-center gap-2">
                <span className="num text-xs font-semibold text-fg">{fmtDate(e.date, { weekday: "short" })}</span>
                <Badge tone="outline">{CAT_LABEL[e.type]}</Badge>
                {!e.confirmed && <Badge tone="warn">예상·미확정</Badge>}
                <Importance level={e.importance} />
              </div>
              <p className="mt-1 text-[13.5px] font-medium text-fg">{e.title}</p>
              {e.description && <p className="text-[12.5px] text-fg-muted">{e.description}</p>}
            </li>
          ))}
        </ol>
      )}
      <p className="mt-4 flex items-center gap-1 text-2xs text-fg-subtle">
        <CalendarClock className="size-3" /> 일정은 회사 공시 및 업계 예상에 따라 변경될 수 있습니다.
      </p>
    </Panel>
  );
}

/* ───────── 최종 코멘트 + 종목 Q&A ───────── */

export function FinalComment({ d }: { d: StockDetail }) {
  const v = d.aiView;
  const [q, setQ] = useState("");
  const [msgs, setMsgs] = useState<ChatMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const ctx = { type: "stock" as const, id: d.summary.ticker, label: d.summary.name };
  const ask = async (text: string) => {
    if (!text.trim() || busy) return;
    const user: ChatMessage = { id: `u-${Date.now()}`, role: "user", content: text, createdAt: new Date().toISOString(), context: ctx };
    setMsgs((m) => [...m, user]);
    setQ("");
    setBusy(true);
    try {
      const a = await aiService.ask([...msgs, user], text, ctx);
      setMsgs((m) => [...m, a]);
    } catch (e) {
      setMsgs((m) => [...m, { id: `e-${Date.now()}`, role: "assistant", content: `응답을 받지 못했습니다. ${(e as Error).message}`, createdAt: new Date().toISOString() }]);
    } finally {
      setBusy(false);
    }
  };
  const quick = [`${d.summary.name} 최근 주가가 움직인 이유는?`, `${d.summary.name}의 가장 큰 리스크는?`, `${d.summary.name} 밸류에이션은 비싼 편인가요?`];

  return (
    <section id="final" aria-labelledby="final-h" className="scroll-mt-36 rounded-lg border border-line bg-surface">
      <div className="p-5 md:p-6">
        <h2 id="final-h" className="text-xs font-semibold text-accent">
          AI PB&apos;s Final Comment
        </h2>
        {v ? (
          <>
            <div className="mt-3 max-w-[72ch] space-y-3 text-[15px] leading-[1.85] text-fg">
              {v.finalComment.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
            <dl className="mt-5 grid gap-3 rounded-md bg-surface-2 p-4 text-xs md:grid-cols-[180px_1fr]">
              <div>
                <dt className="font-semibold text-fg">분석 기준일</dt>
                <dd className="num mt-0.5 text-fg-muted">{fmtDateTime(v.basis.asOf)}</dd>
              </div>
              <div>
                <dt className="font-semibold text-fg">불확실성</dt>
                <dd className="mt-0.5 leading-relaxed text-fg-muted">{v.basis.uncertainty}</dd>
              </div>
            </dl>
          </>
        ) : (
          <p className="mt-3 text-sm text-fg-muted">AI 종합 코멘트는 분석 데이터가 준비된 종목에서 제공됩니다.</p>
        )}
        <Disclaimer className="mt-3" />
      </div>

      <div className="border-t border-line p-5 md:p-6">
        <p className="text-[14px] font-semibold text-fg">{d.summary.name}에 대해 AI PB에게 더 물어보기</p>
        {msgs.length > 0 && (
          <div className="mt-3 max-h-[420px] space-y-3 overflow-y-auto" aria-live="polite">
            {msgs.map((m) =>
              m.role === "user" ? (
                <p key={m.id} className="ml-auto w-fit max-w-[85%] rounded-lg bg-navy px-3 py-2 text-[13.5px] text-navy-fg dark:bg-surface-3">
                  {m.content}
                </p>
              ) : (
                <div key={m.id} className="rounded-lg border border-line p-3.5">
                  <RichText text={m.content} className="text-[13.5px]" />
                  {m.isDemo && <p className="mt-2 text-2xs text-fg-subtle">예시 응답 · 실제 LLM 미연동</p>}
                </div>
              ),
            )}
            {busy && (
              <p className="flex items-center gap-2 text-xs text-fg-subtle">
                <Loader2 className="size-3.5 animate-spin" /> 분석 중…
              </p>
            )}
          </div>
        )}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {quick.map((x) => (
            <button key={x} onClick={() => ask(x)} className="rounded-sm border border-line px-2 py-1 text-xs text-fg-muted hover:border-accent hover:text-accent">
              {x}
            </button>
          ))}
        </div>
        <form
          className="relative mt-3"
          onSubmit={(e) => {
            e.preventDefault();
            ask(q);
          }}
        >
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={`${d.summary.name}에 대해 궁금한 점을 입력하세요`}
            aria-label="종목 관련 질문"
            className="h-11 w-full rounded-md border border-line-strong bg-surface pl-3 pr-12 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
          />
          <button type="submit" disabled={!q.trim() || busy} className="absolute right-1.5 top-1.5 inline-flex size-8 items-center justify-center rounded-md bg-accent text-accent-fg disabled:opacity-40" aria-label="질문 보내기">
            <ArrowUp className="size-4" />
          </button>
        </form>
        <Button asChild variant="link" size="sm" className="mt-2">
          <Link href={aiService.linkWithContext(ctx)}>AI Personal PB 화면에서 이어서 대화하기</Link>
        </Button>
      </div>
    </section>
  );
}

