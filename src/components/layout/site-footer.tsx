import Link from "next/link";
import { Logo } from "./logo";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-line bg-surface-2 pb-20 md:pb-0">
      <div className="mx-auto grid max-w-[1440px] gap-6 px-4 py-8 text-xs leading-relaxed text-fg-subtle md:grid-cols-[1fr_auto] lg:px-6">
        <div className="space-y-2">
          <Logo />
          <p className="text-fg-muted">Everyone deserves a private banker. — 누구에게나 열려 있는 나만의 PB</p>
          <p className="max-w-3xl">
            MY PB는 누구나 무료로 쓰는 AI 투자 정보 서비스입니다. 금융회사가 아니며 투자자문을 하지 않고, 개인별 상담은 제공하지 않습니다.
            모든 정보와 판단은 참고용이며 수익을 보장하지 않습니다. 투자에는 원금 손실 가능성이 있습니다.
            매크로 지표·국내 지수(전일 종가)·종목 PB 판단은 매일 새벽 공개 데이터로 갱신되고, 해외 시세는 실시간 위젯으로 보여 줍니다. 종목 화면의 국내 시세·순위는 아직{" "}
            <strong className="font-medium text-fg-muted">예시 데이터</strong>입니다.
          </p>
        </div>
        <div className="flex flex-col items-start gap-2 md:items-end">
          <Link href="/data-notice/" className="text-fg-muted underline-offset-2 hover:underline">
            데이터 이용 고지
          </Link>
          <p>© 2026 MY PB</p>
        </div>
      </div>
    </footer>
  );
}
