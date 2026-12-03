import { Suspense } from "react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/common/primitives";
import { StockSearch } from "@/components/stock/stock-search";
import { SkeletonLines } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "종목 분석" };

export default function StocksPage() {
  return (
    <>
      <PageHeader
        title="종목 검색 및 분석"
        en="Stock Research"
        description="국내외 종목을 검색하면 기업 개요, 최신 이슈, 실적, 밸류에이션, 증권사 컨센서스와 AI PB의 종합 분석을 한 페이지에서 확인할 수 있습니다."
      />
      <Suspense fallback={<SkeletonLines lines={10} />}>
        <StockSearch />
      </Suspense>
    </>
  );
}
