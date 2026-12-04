import { claudeConfigured, claudeJson } from "./claude";
import { generateJson } from "./gemini";

/**
 * 용도별 모델 선택
 * - main(모닝브리핑): Claude Sonnet(키 있을 때) → Gemini
 * - fast(30분 뉴스 코멘트): NEWS_LLM=claude 이고 키 있으면 Claude Haiku → Gemini, 기본은 Gemini 무료
 */
export async function llmJson<T>(tier: "main" | "fast", system: string, user: string, opts?: { maxTokens?: number; model?: string }): Promise<{ data: T; model: string; fallback?: string }> {
  const useClaude = claudeConfigured() && (tier === "main" || Boolean(opts?.model) || process.env.NEWS_LLM === "claude");
  if (useClaude) {
    const model = opts?.model ?? (tier === "main" ? process.env.CLAUDE_MODEL?.trim() || "claude-sonnet-5-5" : "claude-haiku-5-5");
    try {
      return await claudeJson<T>(system, user, { model, maxTokens: opts?.maxTokens ?? (tier === "main" ? 32_000 : 12_000), timeoutMs: tier === "main" ? 420_000 : 240_000 });
    } catch (e) {
      const msg = (e as Error).message;
      const fallback = /credit|balance|billing/i.test(msg)
        ? "Claude 크레딧이 부족해 Gemini로 생성했습니다. Console에서 충전 상태를 확인하세요."
        : `Claude 실패로 Gemini로 생성했습니다: ${msg.slice(0, 120)}`;
      const r = await generateJson<T>(system, user);
      return { ...r, fallback };
    }
  }
  return generateJson<T>(system, user);
}
