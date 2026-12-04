import type { Metadata } from "next";
import { PageHeader } from "@/components/common/primitives";
import { PBMapView } from "@/components/map/pb-map";

export const metadata: Metadata = { title: "섹터 맵 — MY PB", description: "섹터·종목별 오늘의 투자의견을 한눈에 보는 지도" };

export default function MapPage() {
  return (
    <>
      <PageHeader
        title="섹터 맵"
        en="Sector map"
        description="오늘의 투자의견을 섹터별 지도로 봅니다. 빨강은 비중확대, 회색은 중립, 파랑은 비중축소예요. 칸을 누르면 판단 근거로 갑니다."
      />
      <PBMapView />
    </>
  );
}
