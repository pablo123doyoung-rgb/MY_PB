import { dataSource } from "@/lib/data-source";
import type { ChatContext, ChatMessage } from "@/lib/types";

export const aiService = {
  ask: (history: ChatMessage[], question: string, context?: ChatContext) => dataSource.askPB(history, question, context),
  /** 다른 페이지에서 AI PB로 맥락을 넘길 때 사용하는 URL */
  linkWithContext(ctx: ChatContext, question?: string) {
    const p = new URLSearchParams({ ctx: ctx.type, id: ctx.id, label: ctx.label });
    if (question) p.set("q", question);
    return `/ai-pb/?${p.toString()}`;
  },
};
