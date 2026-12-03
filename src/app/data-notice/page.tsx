import type { Metadata } from "next";
import { PageHeader } from "@/components/common/primitives";

export const metadata: Metadata = { title: "데이터 이용 고지 — MY PB" };

const ITEMS: { name: string; use: string; note: string }[] = [
  { name: "FRED, Federal Reserve Bank of St. Louis", use: "미국 금리·물가·고용·달러 지표", note: "FRED® 데이터를 이용합니다. 세인트루이스 연준이 이 서비스를 보증하지 않습니다." },
  { name: "한국은행 경제통계시스템(ECOS)", use: "기준금리·원/달러 환율·국고채 금리", note: "공공데이터를 이용합니다." },
  { name: "U.S. Energy Information Administration (EIA)", use: "WTI·브렌트 현물가격, 미국 원유재고", note: "Source: U.S. Energy Information Administration. EIA가 이 서비스를 보증하지 않습니다." },
  { name: "금융감독원 전자공시 Open DART", use: "국내 상장사 공시 목록", note: "공시 원문은 DART에서 확인할 수 있습니다." },
  { name: "U.S. SEC EDGAR", use: "미국 관심 종목 공시 목록", note: "공시 원문은 SEC EDGAR에서 확인할 수 있습니다." },
  { name: "Federal Reserve Board", use: "연준 보도자료·연설 목록", note: "미국 정부 공개 자료입니다." },
  { name: "TradingView", use: "실시간 해외 지수·종목 시세 위젯", note: "위젯 안의 시세는 TradingView가 제공하며, MY PB는 해당 값을 저장하거나 가공하지 않습니다." },
  { name: "The GDELT Project (gdeltproject.org)", use: "그날의 뉴스 이슈 파악(헤드라인 색인)", note: "기사 본문은 수집·게재하지 않으며, AI 해설의 재료로만 씁니다." },
];

export default function DataNoticePage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="데이터 이용 고지" en="Data notice" description="MY PB가 매일 자동으로 모으는 공개 데이터와 이용 조건입니다. 화면의 해설·판단은 이 데이터를 바탕으로 AI가 작성하고 운영자가 확인한 것입니다." />
      <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
        {ITEMS.map((it) => (
          <li key={it.name} className="space-y-1 p-4 text-sm">
            <p className="font-semibold text-fg">{it.name}</p>
            <p className="text-fg-muted">{it.use}</p>
            <p className="text-xs text-fg-subtle">{it.note}</p>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs leading-relaxed text-fg-subtle">
        국내 지수·개별 종목 시세와 순위는 재배포 권리가 확보되기 전까지 예시 데이터로 표시합니다. 데이터 제공 기관은 MY PB의 해설과 판단에 책임을 지지 않습니다.
      </p>
    </div>
  );
}
