import { Suspense } from "react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/common/primitives";
import { BriefingTabs, FlowView } from "@/components/flow/flow-view";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "생각의 흐름" };

export default function FlowPage() {
  return (
    <>
      <PageHeader
        title="생각의 흐름"
        en="Daily Briefing · Thought Flow"
        description="시장의 사실 하나를 투자자의 생각으로 이어 봅니다. ‘필라델피아 반도체 +5% → 반도체에 돈이 다시 들어오나?’처럼, 매크로·실적·테마 세 가지 관점으로 매일 정리합니다."
      />
      <BriefingTabs />
      <Suspense fallback={<Skeleton className="h-[60vh] w-full" />}>
        <FlowView />
      </Suspense>
    </>
  );
}
