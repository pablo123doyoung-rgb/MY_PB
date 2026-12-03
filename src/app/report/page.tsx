import type { Metadata } from "next";
import { MorningReport } from "@/components/report/morning-report";

export const metadata: Metadata = { title: "모닝 리포트 — MY PB", description: "장 시작 전, PB가 보내는 오늘의 아침 리포트" };

export default function ReportPage() {
  return <MorningReport />;
}
