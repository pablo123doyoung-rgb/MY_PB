/**
 * Claude API (유료) 최소 클라이언트. ANTHROPIC_API_KEY가 있을 때만 사용.
 * 실패(붐빔·한도·크레딧 소진)하면 호출한 쪽에서 Gemini로 넘어갑니다.
 */
export function claudeConfigured() {
  return Boolean(process.env.ANTHROPIC_API_KEY?.trim());
}

export function claudeModel() {
  return process.env.CLAUDE_MODEL?.trim() || "claude-sonnet-5-5";
}

export async function claudeJson<T>(
  system: string,
  user: string,
  opts?: { model?: string; maxTokens?: number },
): Promise<{ data: T; model: string }> {
  const model = opts?.model ?? claudeModel();
  let res: Response | null = null;
  // 한도 초과(429)·과부하(529)는 잠깐 기다렸다 최대 2번 더 시도
  for (let attempt = 0; attempt < 3; attempt++) {
    res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": process.env.ANTHROPIC_API_KEY!.trim(),
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model,
        max_tokens: opts?.maxTokens ?? 16_000,
        system: `${system}\n\n출력은 설명 없이 JSON 객체 하나만 씁니다. 코드 블록 표시(\`\`\`)도 쓰지 않습니다.`,
        messages: [{ role: "user", content: user }],
      }),
      signal: AbortSignal.timeout(200_000),
      cache: "no-store",
    });
    if (res.status !== 429 && res.status !== 529 && res.status !== 503) break;
    const wait = Number(res.headers.get("retry-after")) || 15 * (attempt + 1);
    await new Promise((r) => setTimeout(r, Math.min(wait, 40) * 1000));
  }
  if (!res) throw new Error("Claude 호출 실패");
  if (!res.ok) {
    const body = (await res.text()).slice(0, 300);
    throw new Error(`Claude 생성 실패 (${model}): HTTP ${res.status} ${body}`);
  }
  const out = (await res.json()) as {
    content?: { type: string; text?: string }[];
    stop_reason?: string;
  };
  const text = (out.content ?? [])
    .filter((c) => c.type === "text" && c.text)
    .map((c) => c.text)
    .join("")
    .trim();
  if (!text)
    throw new Error(`Claude 응답이 비었습니다 (${out.stop_reason ?? ""})`);
  if (out.stop_reason === "max_tokens")
    throw new Error("Claude 응답이 길이 제한에서 잘렸습니다 (max_tokens)");
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  try {
    return { data: JSON.parse(text.slice(start, end + 1)) as T, model };
  } catch {
    throw new Error(
      `Claude 응답을 JSON으로 읽지 못했습니다 (${out.stop_reason ?? ""})`,
    );
  }
}
