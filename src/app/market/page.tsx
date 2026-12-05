import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/common/primitives";
import { IndicatorGrid } from "@/components/home/indicator-grid";
import { LiveTape } from "@/components/common/tradingview";

export const metadata: Metadata = { title: "시장 지표", description: "금리·환율·유가·국내 지수 등 매크로 지표 (전일 기준)" };

/** 실데이터(한국은행·FRED·EIA)로만 그리는 시장 지표 화면 */
export default function MarketPage() {
  return (
    <>
      <PageHeader
        title="시장 지표"
        en="Macro indicators"
        description="국내 지수·수급과 금리·환율·유가 등 매크로 지표입니다. 공개 통계로 매일 아침 갱신하고, 발표 주기에 따라 기준일이 지표마다 다를 수 있어요."
      />
      <div className="space-y-6">
        <IndicatorGrid all />
        <section aria-label="실시간 해외 시세">
          <h2 className="mb-2 text-[15px] font-bold text-fg">해외 지수·원자재 (실시간)</h2>
          <LiveTape />
        </section>
        <p className="text-[13px] text-fg-muted">
          이 지표들이 오늘 시장에 어떤 의미인지는{" "}
          <Link href="/report/" className="font-semibold text-fg underline">
            모닝 노트
          </Link>
          에서, 이번 주 발표 일정은{" "}
          <Link href="/calendar/" className="font-semibold text-fg underline">
            경제 일정
          </Link>
          에서 볼 수 있어요.
        </p>
      </div>
    </>
  );
}
