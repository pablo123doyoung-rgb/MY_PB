import type { Metadata } from "next";
import { PageHeader } from "@/components/common/primitives";
import { PBTabs } from "@/components/pb/views-list";

export const metadata: Metadata = { title: "투자의견 — MY PB", description: "코스피 전 종목·나스닥100·ETF의 오늘 아침 투자의견(비중확대·중립·비중축소)과 근거" };

export default function PBPage() {
  return (
    <div>
      <PageHeader
        title="섹터·종목 투자의견"
        en="Investment views"
        description="코스피 전 종목과 나스닥100, 국내·미국 주요 ETF의 투자의견입니다. 매일 아침 공시·실적·뉴스·매크로로 판단하고, 종목을 누르면 근거와 의견이 바뀌는 조건을 볼 수 있어요."
      />
      <PBTabs />
    </div>
  );
}
