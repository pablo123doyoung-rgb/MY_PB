import Link from "next/link";
import { DEMO_NOW } from "@/lib/mock/clock";
import { fmtDateLong, fmtTime } from "@/lib/utils";
import { IndicatorGrid } from "@/components/home/indicator-grid";
import { MorningBriefing } from "@/components/home/morning-briefing";
import { AskPBBox, MarketViewPanel } from "@/components/home/market-view";
import { LeadingSectors, MoversPanel, PopularStocks, WatchlistIssues } from "@/components/home/side-widgets";
import { NewsList } from "@/components/common/news-list";
import { Panel } from "@/components/common/primitives";
import { ThoughtFlowHome } from "@/components/flow/flow-view";
import { KrMarketMapPanel } from "@/components/market/kr-market-map";

/**
 * 홈 = 매일 아침 5분 동선
 * ① 지표 한눈에 → ② 모닝 브리핑(결론) → ③ 간밤 생각의 흐름 → ④ 오늘 국장 지도 → ⑤ 뉴스·종목
 */
export default function HomePage() {
  return (
    <div className="space-y-6 md:space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-[13px] text-fg-muted">
            {fmtDateLong(DEMO_NOW)} · <span className="num">{fmtTime(DEMO_NOW)}</span>
          </p>
          <h1 className="mt-0.5 text-[22px] font-bold tracking-[-0.02em] text-fg md:text-2xl">좋은 아침입니다. 오늘 시장을 5분 안에 정리해 드릴게요.</h1>
        </div>
        <nav aria-label="홈 바로가기" className="flex gap-1 overflow-x-auto text-xs scrollbar-none">
          {[
            ["#briefing", "브리핑"],
            ["#flow", "생각의 흐름"],
            ["#kr-map", "국장 지도"],
            ["#news", "뉴스"],
          ].map(([h, l]) => (
            <a key={h} href={h} className="shrink-0 rounded-full border border-line px-3 py-1.5 text-fg-muted hover:border-line-strong hover:text-fg">
              {l}
            </a>
          ))}
        </nav>
      </div>

      <IndicatorGrid />

      <div id="briefing" className="grid scroll-mt-28 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <MorningBriefing />
        <aside className="min-w-0 space-y-6" aria-label="AI PB 시장 관점">
          <MarketViewPanel compact />
        </aside>
      </div>

      <div id="flow" className="scroll-mt-28">
        <ThoughtFlowHome />
      </div>

      <div className="scroll-mt-28">
        <KrMarketMapPanel />
      </div>

      <div id="news" className="grid scroll-mt-28 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Panel title="금융 뉴스" en="Market News" actions={<Link href="/stocks/" className="text-xs text-accent hover:underline">종목별 뉴스</Link>}>
          <NewsList limit={6} />
        </Panel>
        <aside className="min-w-0 space-y-6">
          <AskPBBox />
          <WatchlistIssues />
        </aside>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <MoversPanel />
        <LeadingSectors />
        <PopularStocks />
      </div>
    </div>
  );
}
