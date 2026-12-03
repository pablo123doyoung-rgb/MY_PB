import { dataSource } from "@/lib/data-source";
import type { EventQuery } from "@/lib/data-source/types";

export const calendarService = {
  events: (q: EventQuery) => dataSource.getEvents(q),
};
