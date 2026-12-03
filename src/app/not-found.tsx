import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-center">
      <p className="num text-sm text-fg-subtle">404</p>
      <h1 className="text-2xl font-bold">요청한 페이지를 찾을 수 없습니다</h1>
      <p className="text-sm text-fg-muted">주소를 확인하거나 상단 검색창에서 종목을 검색해 보세요.</p>
      <Button asChild variant="outline" className="mt-2">
        <Link href="/">홈으로 이동</Link>
      </Button>
    </div>
  );
}
