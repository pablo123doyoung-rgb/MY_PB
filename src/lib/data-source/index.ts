import { httpDataSource } from "./http";
import { liveDataSource } from "./live";
import { mockDataSource } from "./mock";
import type { DataSource } from "./types";

export type { DataSource } from "./types";
export { SIMULATE_ERROR_KEY } from "./mock";

/**
 * 기본값 live: 실데이터가 있는 부분은 /api/live/*, 나머지는 예시 데이터.
 * NEXT_PUBLIC_DATA_SOURCE=mock → 전부 예시 / =api → 전부 Route Handler (추후)
 */
const mode = process.env.NEXT_PUBLIC_DATA_SOURCE;
export const DATA_SOURCE_MODE = mode === "api" ? "api" : mode === "mock" ? "mock" : "live";

export const dataSource: DataSource = DATA_SOURCE_MODE === "api" ? httpDataSource : DATA_SOURCE_MODE === "mock" ? mockDataSource : liveDataSource;
