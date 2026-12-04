import type { Metadata } from "next";
import { PageHeader } from "@/components/common/primitives";
import { PBMapView } from "@/components/map/pb-map";

export const metadata: Metadata = { title: "PB 맵 — MY PB", description: "섹터·종목별 오늘의 PB 판단을 한눈에 보는 지도" };

export default function MapPage() {
  return (
    <>
      <PageHeader
        title="PB 맵"
        en="Daily PB map"
        description="오늘 아침 PB 판단을 섹터별 지도로 봅니다. 칸 크기는 실적 규모, 색은 PB 포지션이나 영업이익 증가율이에요. 칸을 누르면 판단 근거로 갑니다."
      />
      <PBMapView />
    </>
  );
}
