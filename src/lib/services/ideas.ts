import { dataSource } from "@/lib/data-source";

export const ideaService = {
  themes: () => dataSource.getThemes(),
  ideas: (themeId?: string) => dataSource.getIdeas(themeId),
  industries: () => dataSource.getIndustryOutlook(),
};
