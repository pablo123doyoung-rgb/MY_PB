import Link from "next/link";
import { TodayLabel } from "@/components/home/today-label";
import { IndicatorGrid } from "@/components/home/indicator-grid";
import { LiveTape } from "@/components/common/tradingview";
import { NewsList } from "@/components/common/news-list";
import { ThoughtFlowHome } from "@/components/flow/flow-view";
import { NoteHero } from "@/components/home/note-hero";
import { PBMapView } from "@/components/map/pb-map";

/**
 * 홈 = 매일 아침 5분 동선
 * ① 오늘의 모닝 노트(결론) → ② 지표 → ③ PB 맵 → ④ 뉴스 → ⑤ 생각의 흐름
 */
function H({ id, title, more }: { id: string; title: string; more?: { href: string; label: string } }) {
  return (
    <div id={id} className="mb-3 flex scroll-mt-28 items-baseline justify-between">
      <h2 className="text-[17px] font-bold text-fg">{title}</h2>
      {more && (
        <Link href={more.href} className="text-xs text-fg-muted hover:text-fg">
          {more.label}
        </Link>
      )}
    </div>
  );
}

export default function HomePage() {
  return (
    <div className="space-y-8 md:space-y-10">
      <div>
        <TodayLabel />
        <h1 className="mt-0.5 text-[22px] font-bold tracking-[-0.02em] text-fg md:text-2xl">좋은 아침입니다. 오늘 시장을 5분 안에 정리해 드릴게요.</h1>
      </div>

      <NoteHero />

      <section aria-label="주요 지표">
        <IndicatorGrid />
        <div className="mt-3">
          <LiveTape />
        </div>
      </section>

      <section aria-label="PB 맵">
        <H id="kr-map" title="오늘의 PB 맵" more={{ href: "/map/", label: "크게 보기" }} />
        <PBMapView />
      </section>

      <section aria-label="뉴스">
        <H id="news" title="PB가 고른 뉴스" more={{ href: "/news/", label: "뉴스 전체" }} />
        <NewsList limit={6} showControls={false} />
      </section>

      <section aria-label="생각의 흐름" id="flow" className="scroll-mt-28">
        <ThoughtFlowHome />
      </section>
    </div>
  );
}
