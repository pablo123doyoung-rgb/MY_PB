import type { Metadata } from "next";
import { PageHeader } from "@/components/common/primitives";

export const metadata: Metadata = { title: "데이터 이용 고지" };

const ITEMS: { name: string; use: string; note: string }[] = [
  { name: "FRED, Federal Reserve Bank of St. Louis", use: "미국 금리·물가·고용·달러 지표", note: "FRED® 데이터를 이용합니다. 세인트루이스 연준이 이 서비스를 보증하지 않습니다." },
  { name: "한국은행 경제통계시스템(ECOS)", use: "코스피·코스닥 지수(전일 종가), 외국인 순매수·거래대금, 기준금리·원/달러 환율·국고채 금리", note: "공공데이터를 이용합니다." },
  { name: "공공데이터포털(금융위원회)", use: "코스피 상장 종목·국내 ETF 목록(종목명·종목코드·기초지수)", note: "공공데이터를 이용합니다. 개별 종목 시세는 화면에 보여 드리지 않습니다." },
  { name: "U.S. Energy Information Administration (EIA)", use: "WTI·브렌트 현물가격, 미국 원유재고", note: "Source: U.S. Energy Information Administration. EIA가 이 서비스를 보증하지 않습니다." },
  { name: "금융감독원 전자공시 Open DART", use: "국내 상장사 공시 목록·분기 재무", note: "공시 원문은 DART에서 확인할 수 있습니다." },
  { name: "U.S. SEC EDGAR", use: "미국 종목 공시 목록·분기 재무", note: "공시 원문은 SEC EDGAR에서 확인할 수 있습니다." },
  { name: "Federal Reserve Board", use: "연준 보도자료·연설 목록", note: "미국 정부 공개 자료입니다." },
  { name: "TradingView", use: "실시간 해외 지수·종목 시세 위젯", note: "위젯 안의 시세는 TradingView가 제공하며, MY PB는 해당 값을 저장하거나 가공하지 않습니다." },
  { name: "The GDELT Project (gdeltproject.org)·국내외 언론사 공개 RSS", use: "그날의 뉴스 이슈 파악(헤드라인 색인)", note: "기사 본문은 수집·게재하지 않으며, 제목을 바탕으로 AI가 요약·해설하고 원문으로 연결합니다." },
];

export default function DataNoticePage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="데이터 이용 고지" en="Data notice" description="MY PB가 매일 자동으로 모으는 공개 데이터와 이용 조건입니다. 모닝 노트·투자의견·뉴스 코멘트·팟캐스트는 이 데이터를 바탕으로 AI가 자동으로 작성합니다. 사람이 하나하나 검수하지 않으므로 중요한 판단 전에는 원문 공시·기사를 함께 확인해 주세요." />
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
        국내 개별 종목의 시세·차트는 재배포 조건상 직접 보여 드리지 않고 외부 시세 페이지로 연결합니다. 국내 지수는 한국은행 공개 통계의 전일 종가이며, 해외 실시간 시세는 위젯 제공처의 화면을 그대로 보여 드립니다. 데이터 제공 기관은 MY PB의 해설과 판단에 책임을 지지 않습니다.
      </p>
    </div>
  );
}
