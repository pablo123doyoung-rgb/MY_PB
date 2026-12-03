import type { Metadata } from "next";
import { PageHeader } from "@/components/common/primitives";
import { WatchlistView } from "@/components/watchlist/watchlist-view";

export const metadata: Metadata = { title: "관심종목" };

export default function WatchlistPage() {
  return (
    <>
      <PageHeader title="관심종목" en="Watchlist" description="회원가입 없이 관심종목을 그룹별로 관리하고, 시세·AI 스탠스·뉴스·예정 이벤트를 한 번에 확인합니다." />
      <WatchlistView />
    </>
  );
}
