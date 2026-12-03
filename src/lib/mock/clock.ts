import type { DataMeta, SourceRef } from "@/lib/types";

/**
 * 데모 기준 시각. 모든 Mock 데이터는 이 시각을 "현재"로 간주합니다.
 * 실제 API 연동 시에는 응답의 타임스탬프를 사용합니다.
 */
export const DEMO_TODAY = "2026-12-03";
export const DEMO_NOW = "2026-12-03T11:30:00+09:00";
export const DEMO_US_CLOSE = "2026-12-03T06:00:00+09:00"; // 12/2(수) 뉴욕 종가

export const DEMO_SOURCE: SourceRef = { label: "MY PB 예시 데이터", url: null, kind: "demo" };
export const AI_SOURCE: SourceRef = { label: "MY PB AI 분석 (예시 응답)", url: null, kind: "ai" };

export function demoMeta(updatedAt: string = DEMO_NOW, extra: SourceRef[] = []): DataMeta {
  return {
    source: [DEMO_SOURCE, ...extra],
    updatedAt,
    isDemo: true,
    delayNote: "실제 시세가 아닌 시연용 예시 데이터입니다.",
  };
}
