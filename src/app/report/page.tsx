import type { Metadata } from "next";
import { MorningReport } from "@/components/report/morning-report";

export const metadata: Metadata = { title: "모닝 노트 — MY PB", description: "장 시작 전, PB가 보내는 오늘의 모닝 노트" };

export default function ReportPage() {
  return <MorningReport />;
}
