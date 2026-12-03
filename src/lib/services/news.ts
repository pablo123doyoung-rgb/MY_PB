import { dataSource } from "@/lib/data-source";
import type { NewsQuery } from "@/lib/data-source/types";

export const newsService = {
  list: (q?: NewsQuery) => dataSource.getNews(q),
};
