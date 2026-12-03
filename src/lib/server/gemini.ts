/**
 * Google Gemini API (무료 등급) 최소 클라이언트.
 * 새 형식(AQ.) 키도 공식 엔드포인트에서는 x-goog-api-key 헤더로 동작합니다.
 */
const BASE = "https://generativelanguage.googleapis.com/v1beta";

function key() {
  const k = process.env.GEMINI_API_KEY?.trim();
  if (!k) throw new Error("GEMINI_API_KEY가 설정되지 않았습니다.");
  return k;
}

let cachedModels: string[] | null = null;

/** 사용 가능한 모델을 선호 순서로 (최신 Flash 우선). GEMINI_MODEL로 1순위 지정 가능 */
export async function rankModels(): Promise<string[]> {
  const forced = process.env.GEMINI_MODEL?.trim().replace(/^models\//, "");
  if (cachedModels) return forced ? [forced, ...cachedModels.filter((m) => m !== forced)] : cachedModels;
  const res = await fetch(`${BASE}/models?pageSize=200`, {
    headers: { "x-goog-api-key": key() },
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Gemini 모델 목록 조회 실패: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
  const data = (await res.json()) as { models?: { name: string; supportedGenerationMethods?: string[] }[] };
  const usable = (data.models ?? [])
    .filter((m) => m.supportedGenerationMethods?.includes("generateContent"))
    .map((m) => m.name.replace(/^models\//, ""));
  const score = (n: string) => {
    const v = n.match(/gemini-(\d+(?:\.\d+)?)/);
    const ver = v ? parseFloat(v[1]) : 0;
    let s = ver * 100;
    if (/flash/.test(n)) s += 50;
    if (/lite|nano|tts|image|audio|live|embedding|thinking-exp/.test(n)) s -= 1000;
    if (/preview|exp/.test(n)) s -= 20;
    if (/pro/.test(n)) s -= 30; // 무료 등급 한도가 작아 Flash 우선
    return s;
  };
  // 너무 낮은 점수(이미지·음성 전용 등)는 제외하고 상위 4개까지
  const ranked = usable
    .filter((n) => n.startsWith("gemini-"))
    .map((n) => ({ n, s: score(n) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .map((x) => x.n)
    .slice(0, 4);
  // 경량(lite) Flash는 최후 대안으로
  const lite = usable.filter((n) => /^gemini-[\d.]+-flash-lite$/.test(n)).sort().reverse()[0];
  if (lite) ranked.push(lite);
  if (!ranked.length) throw new Error("사용 가능한 Gemini 모델을 찾지 못했습니다.");
  cachedModels = ranked;
  return forced ? [forced, ...ranked.filter((m) => m !== forced)] : ranked;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * 붐빔(503)·한도(429)일 때: 같은 모델로 잠시 뒤 재시도 → 다음 모델로 전환.
 * 전체 시간은 Vercel 300초 제한 안에서 끝나도록 제한.
 */
export async function generateJson<T>(system: string, user: string, opts?: { temperature?: number }): Promise<{ data: T; model: string }> {
  const models = await rankModels();
  const started = Date.now();
  const errors: string[] = [];
  for (const model of models) {
    for (let attempt = 0; attempt < 2; attempt++) {
      if (Date.now() - started > 200_000) break;
      try {
        return await callOnce<T>(model, system, user, opts);
      } catch (e) {
        const msg = (e as Error).message;
        errors.push(msg.slice(0, 160));
        const retryable = /HTTP (429|500|502|503|504)|시간|timeout|aborted/i.test(msg);
        if (!retryable) break; // 형식 오류 등은 다음 모델로
        if (attempt === 0) await sleep(8_000);
      }
    }
  }
  throw new Error(`Gemini 생성 실패 — 모든 모델이 응답하지 않았습니다. 잠시 뒤 다시 시도하세요. (${errors.slice(-2).join(" / ")})`);
}

async function callOnce<T>(model: string, system: string, user: string, opts?: { temperature?: number }): Promise<{ data: T; model: string }> {
  const res = await fetch(`${BASE}/models/${model}:generateContent`, {
    method: "POST",
    headers: { "x-goog-api-key": key(), "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
      generationConfig: { responseMimeType: "application/json", temperature: opts?.temperature ?? 0.4, maxOutputTokens: 16_000 },
    }),
    signal: AbortSignal.timeout(150_000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Gemini 생성 실패 (${model}): HTTP ${res.status} ${(await res.text()).slice(0, 300)}`);
  const out = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[];
    promptFeedback?: { blockReason?: string };
  };
  if (out.promptFeedback?.blockReason) throw new Error(`Gemini가 요청을 거부했습니다: ${out.promptFeedback.blockReason}`);
  const cand = out.candidates?.[0];
  const text = (cand?.content?.parts ?? [])
    .filter((p) => !p.thought && p.text)
    .map((p) => p.text)
    .join("");
  if (!text) throw new Error(`Gemini 응답이 비었습니다 (${cand?.finishReason ?? "unknown"})`);
  const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  try {
    return { data: JSON.parse(cleaned) as T, model };
  } catch {
    throw new Error(`Gemini 응답을 JSON으로 읽지 못했습니다 (${cand?.finishReason ?? ""})`);
  }
}
