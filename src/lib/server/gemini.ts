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

let cachedModel: string | null = null;

/** 사용 가능한 모델 중 최신 Flash(경량 아님)를 고름. GEMINI_MODEL로 직접 지정 가능 */
export async function pickModel(): Promise<string> {
  const forced = process.env.GEMINI_MODEL?.trim();
  if (forced) return forced.replace(/^models\//, "");
  if (cachedModel) return cachedModel;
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
  const best = usable.filter((n) => n.startsWith("gemini-")).sort((a, b) => score(b) - score(a))[0];
  if (!best) throw new Error("사용 가능한 Gemini 모델을 찾지 못했습니다.");
  cachedModel = best;
  return best;
}

export async function generateJson<T>(system: string, user: string, opts?: { temperature?: number }): Promise<{ data: T; model: string }> {
  const model = await pickModel();
  const res = await fetch(`${BASE}/models/${model}:generateContent`, {
    method: "POST",
    headers: { "x-goog-api-key": key(), "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
      generationConfig: { responseMimeType: "application/json", temperature: opts?.temperature ?? 0.4, maxOutputTokens: 16_000 },
    }),
    signal: AbortSignal.timeout(240_000),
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
