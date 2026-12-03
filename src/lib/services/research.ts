import { dataSource } from "@/lib/data-source";
import type { ReportQuery } from "@/lib/data-source/types";

export const researchService = {
  reports: (q?: ReportQuery) => dataSource.getReports(q),
  brokers: () => dataSource.getBrokers(),
};
