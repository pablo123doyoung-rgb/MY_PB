import type { Metadata } from "next";
import { PageHeader } from "@/components/common/primitives";
import { NewsView } from "@/components/news/news-view";

export const metadata: Metadata = { title: "뉴스 — MY PB", description: "PB가 고른 주요 뉴스와 코멘트, 실시간 증권 헤드라인" };

export default function NewsPage() {
  return (
    <>
      <PageHeader title="뉴스" en="News" description="시장을 움직일 뉴스만 골라 PB 코멘트를 붙였어요. 오른쪽은 국내 경제·증권 매체의 최신 헤드라인입니다." />
      <NewsView />
    </>
  );
}
