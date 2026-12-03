import type { Metadata } from "next";
import { PageHeader } from "@/components/common/primitives";
import { ResearchView } from "@/components/research/research-view";

export const metadata: Metadata = { title: "리서치 센터" };

export default function ResearchPage() {
  return (
    <>
      <PageHeader
        title="리서치 센터"
        en="Research Center"
        description="증권사 기업·산업·거시경제·투자전략 리포트를 한곳에서 탐색하고, AI가 정리한 핵심 내용과 목표주가·투자의견 변화를 확인합니다."
      />
      <ResearchView />
    </>
  );
}
