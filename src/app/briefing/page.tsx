import { Suspense } from "react";
import type { Metadata } from "next";
import { BriefingView } from "@/components/briefing/briefing-view";
import { BriefingTabs } from "@/components/flow/flow-view";
import { PageHeader } from "@/components/common/primitives";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "데일리 브리핑" };

export default function BriefingPage() {
  return (
    <>
      <PageHeader
        title="데일리 브리핑"
        en="Daily Briefing"
        description="증권사 PB가 주요 고객에게 매일 전하는 시황 자료처럼, 개장 전·장중·마감 후·미국장 개장 전 네 번 시장을 정리합니다."
      />
      <BriefingTabs />
      <Suspense fallback={<Skeleton className="h-[60vh] w-full" />}>
        <BriefingView />
      </Suspense>
    </>
  );
}
