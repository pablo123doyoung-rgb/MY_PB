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

export interface ClaudeUsage {
  input_tokens?: number;
  output_tokens?: number;
  cache_read_input_tokens?: number;
  cache_creation_input_tokens?: number;
}

export async function claudeJson<T>(
  system: string,
  user: string,
  opts?: {
    model?: string;
    maxTokens?: number;
    timeoutMs?: number;
    /** 여러 호출이 똑같이 쓰는 큰 입력(데이터 묶음). 캐시해서 두 번째 호출부터 싸고 빠르게 */
    cachedContext?: string;
  },
): Promise<{ data: T; model: string; usage?: ClaudeUsage; stopReason?: string }> {
  const model = opts?.model ?? claudeModel();
  const systemBlocks = [
    { type: "text", text: `${system}\n\n출력은 설명 없이 JSON 객체 하나만 씁니다. 코드 블록 표시(\`\`\`)도 쓰지 않습니다.` },
    ...(opts?.cachedContext ? [{ type: "text", text: opts.cachedContext, cache_control: { type: "ephemeral" } }] : []),
  ];
  let res: Response | null = null;
  // 한도 초과(429)·과부하(529/503)는 잠깐 기다렸다 최대 2번 더 시도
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
        system: systemBlocks,
        messages: [{ role: "user", content: user }],
      }),
      signal: AbortSignal.timeout(opts?.timeoutMs ?? 200_000),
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
  const out = (await res.json()) as { content?: { type: string; text?: string }[]; stop_reason?: string; usage?: ClaudeUsage };
  const text = (out.content ?? [])
    .filter((c) => c.type === "text" && c.text)
    .map((c) => c.text)
    .join("")
    .trim();
  if (!text) throw new Error(`Claude 응답이 비었습니다 (${out.stop_reason ?? ""})`);
  if (out.stop_reason === "max_tokens") throw new Error("Claude 응답이 길이 제한에서 잘렸습니다 (max_tokens)");
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  try {
    return { data: JSON.parse(text.slice(start, end + 1)) as T, model, usage: out.usage, stopReason: out.stop_reason };
  } catch {
    throw new Error(`Claude 응답을 JSON으로 읽지 못했습니다 (${out.stop_reason ?? ""})`);
  }
}

/**
 * Batch API (50% 할인). 급하지 않은 대량 작업(섹터별 종목 PB)에 사용.
 * 끝날 때까지 기다리고(최대 maxWaitMs), 시간이 넘으면 취소한 뒤 끝난 것만 돌려준다.
 * 실패·취소·만료된 요청은 과금되지 않는다.
 */
export async function claudeBatch<T>(
  reqs: { id: string; system: string; user: string; model: string; maxTokens: number }[],
  opts: { maxWaitMs: number; pollMs?: number; log?: (m: string) => void },
): Promise<{ results: Map<string, { data?: T; error?: string; usage?: ClaudeUsage }>; batchId: string; status: string }> {
  const headers = {
    "x-api-key": process.env.ANTHROPIC_API_KEY!.trim(),
    "anthropic-version": "2023-06-01",
    "content-type": "application/json",
  };
  const base = "https://api.anthropic.com/v1/messages/batches";
  const created = await fetch(base, {
    method: "POST",
    headers,
    body: JSON.stringify({
      requests: reqs.map((r) => ({
        custom_id: r.id,
        params: {
          model: r.model,
          max_tokens: r.maxTokens,
          system: [{ type: "text", text: `${r.system}\n\n출력은 설명 없이 JSON 객체 하나만 씁니다. 코드 블록 표시(\`\`\`)도 쓰지 않습니다.`, cache_control: { type: "ephemeral" } }],
          messages: [{ role: "user", content: r.user }],
        },
      })),
    }),
    cache: "no-store",
  });
  if (!created.ok) throw new Error(`Claude 배치 생성 실패: HTTP ${created.status} ${(await created.text()).slice(0, 300)}`);
  const batch = (await created.json()) as { id: string; processing_status: string; results_url?: string | null };
  const started = Date.now();
  let cur = batch;
  let canceled = false;
  while (cur.processing_status !== "ended") {
    await new Promise((r) => setTimeout(r, opts.pollMs ?? 20_000));
    if (!canceled && Date.now() - started > opts.maxWaitMs) {
      opts.log?.(`배치 ${batch.id} 시간 초과 — 취소하고 끝난 것만 씁니다`);
      await fetch(`${base}/${batch.id}/cancel`, { method: "POST", headers, cache: "no-store" });
      canceled = true;
    }
    const r = await fetch(`${base}/${batch.id}`, { headers, cache: "no-store" });
    if (r.ok) cur = (await r.json()) as typeof batch;
  }
  const results = new Map<string, { data?: T; error?: string; usage?: ClaudeUsage }>();
  if (cur.results_url) {
    const body = await (await fetch(cur.results_url, { headers, cache: "no-store" })).text();
    for (const line of body.split("\n")) {
      if (!line.trim()) continue;
      const row = JSON.parse(line) as {
        custom_id: string;
        result: { type: string; error?: unknown; message?: { content?: { type: string; text?: string }[]; stop_reason?: string; usage?: ClaudeUsage } };
      };
      const m = row.result.message;
      if (row.result.type !== "succeeded" || !m) {
        results.set(row.custom_id, { error: `${row.result.type} ${JSON.stringify(row.result.error ?? "").slice(0, 200)}` });
        continue;
      }
      const text = (m.content ?? []).filter((c) => c.type === "text" && c.text).map((c) => c.text).join("").trim();
      if (m.stop_reason === "max_tokens") {
        results.set(row.custom_id, { error: "길이 제한에서 잘림", usage: m.usage });
        continue;
      }
      try {
        results.set(row.custom_id, { data: JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)) as T, usage: m.usage });
      } catch {
        results.set(row.custom_id, { error: "JSON 읽기 실패", usage: m.usage });
      }
    }
  }
  return { results, batchId: batch.id, status: canceled ? "canceled" : "ended" };
}

/** 사용량(토큰) → 달러 추정. 배치는 절반. */
export function usageCost(model: string, u?: ClaudeUsage, batch = false) {
  if (!u) return 0;
  const p = model.includes("opus") ? [4, 20] : model.includes("haiku") ? [0.1, 0.5] : [2, 10];
  const cost =
    ((u.input_tokens ?? 0) * p[0] + (u.cache_creation_input_tokens ?? 0) * p[0] * 1.25 + (u.cache_read_input_tokens ?? 0) * p[0] * (model.includes("haiku") ? 0.1 : 0.05) + (u.output_tokens ?? 0) * p[1]) /
    1_000_000;
  return batch ? cost / 2 : cost;
}
