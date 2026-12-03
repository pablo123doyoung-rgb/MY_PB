import type { Metadata } from "next";
import { PageHeader } from "@/components/common/primitives";
import { CalendarView } from "@/components/calendar/calendar-view";

export const metadata: Metadata = { title: "경제 일정" };

export default function CalendarPage() {
  return (
    <>
      <PageHeader
        title="경제 일정"
        en="Economic Calendar"
        description="FOMC, 금통위, CPI·고용 등 주요 지표와 기업 실적·배당·IPO 일정을 발표 시각, 예상치, 실제치와 함께 확인합니다."
      />
      <CalendarView />
    </>
  );
}
