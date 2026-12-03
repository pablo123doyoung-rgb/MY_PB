import { dataSource } from "@/lib/data-source";
import type { ThoughtLens } from "@/lib/types";

export const flowService = {
  cards: (q?: { date?: string; lens?: ThoughtLens; storylineId?: string }) => dataSource.getThoughtCards(q),
  dates: () => dataSource.getThoughtDates(),
  storylines: () => dataSource.getStorylines(),
};
