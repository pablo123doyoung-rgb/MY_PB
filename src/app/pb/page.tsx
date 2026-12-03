import type { Metadata } from "next";
import { PageHeader } from "@/components/common/primitives";
import { PBList } from "@/components/pb/pb-views";

export const metadata: Metadata = { title: "종목 PB — MY PB", description: "국내 주요 종목의 오늘 아침 PB 포지션과 근거" };

export default function PBPage() {
  return (
    <div>
      <PageHeader
        title="종목 PB"
        en="Daily PB positions"
        description="국내 주요 종목을 섹터별로, 매일 아침 공시·실적·뉴스·매크로로 다시 판단합니다. 종목을 누르면 근거와 확인할 것을 볼 수 있어요."
      />
      <PBList />
    </div>
  );
}
