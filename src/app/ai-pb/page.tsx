import { Suspense } from "react";
import type { Metadata } from "next";
import { AIChat } from "@/components/ai/ai-chat";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "AI Personal PB" };

export default function AIPBPage() {
  return (
    <>
      <div className="mb-4">
        <p className="text-xs font-medium text-accent">AI Personal PB</p>
        <h1 className="mt-1 text-[26px] font-bold tracking-[-0.02em] text-fg">나만의 PB와 상담하기</h1>
      </div>
      <Suspense fallback={<Skeleton className="h-[70vh] w-full" />}>
        <AIChat />
      </Suspense>
    </>
  );
}
