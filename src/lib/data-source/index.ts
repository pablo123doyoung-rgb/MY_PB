import { httpDataSource } from "./http";
import { mockDataSource } from "./mock";
import type { DataSource } from "./types";

export type { DataSource } from "./types";
export { SIMULATE_ERROR_KEY } from "./mock";

/** NEXT_PUBLIC_DATA_SOURCE=api 로 바꾸면 Route Handler 기반 실제 API로 전환됩니다. */
export const DATA_SOURCE_MODE = process.env.NEXT_PUBLIC_DATA_SOURCE === "api" ? "api" : "mock";

export const dataSource: DataSource = DATA_SOURCE_MODE === "api" ? httpDataSource : mockDataSource;
