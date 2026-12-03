import type { Metadata } from "next";
import { PageHeader } from "@/components/common/primitives";
import { IdeasView } from "@/components/ideas/ideas-view";

export const metadata: Metadata = { title: "투자 아이디어" };

export default function IdeasPage() {
  return (
    <>
      <PageHeader
        title="투자 아이디어"
        en="Investment Ideas"
        description="지금 시장에서 주목받는 산업과 테마를, 발생 배경·관련 종목·주요 변수·리스크와 함께 정리합니다. 테마를 누르면 관련 아이디어만 볼 수 있습니다."
      />
      <IdeasView />
    </>
  );
}
