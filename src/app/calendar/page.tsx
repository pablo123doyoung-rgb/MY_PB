import type { Metadata } from "next";
import { PageHeader } from "@/components/common/primitives";
import { LiveEconCalendar } from "@/components/calendar/live-econ-calendar";

export const metadata: Metadata = { title: "경제 일정" };

export default function CalendarPage() {
  return (
    <>
      <PageHeader
        title="경제 일정"
        en="Economic Calendar"
        description="FOMC, CPI, 고용, 금통위처럼 시장을 움직이는 일정을 한국 시간으로 실시간 확인합니다. 발표되면 실제치가 바로 채워져요."
      />
      <LiveEconCalendar />
    </>
  );
}
