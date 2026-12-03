import { dataSource } from "@/lib/data-source";
import type { BriefingType } from "@/lib/types";

export const briefingService = {
  list: (filter?: { date?: string; type?: BriefingType }) => dataSource.listBriefings(filter),
  get: (id: string) => dataSource.getBriefing(id),
  latest: (type?: BriefingType) => dataSource.getLatestBriefing(type),
};
