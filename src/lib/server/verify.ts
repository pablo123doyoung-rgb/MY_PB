/**
 * 생성 글 검증: 입력에 없는 숫자가 든 문장을 찾아 지운다.
 * (금액 '조' 단위는 억원으로 환산, 날짜·순서·연도는 제외)
 */


function numbersIn(text: string) {
  return (text.match(/[-+]?\d[\d,]*(?:\.\d+)?/g) ?? []).map((t) => Math.abs(Number(t.replace(/,/g, "")))).filter(Number.isFinite);
}

/** 입력에 없는 숫자가 있으면 true. 조 단위는 억원으로 환산해 넉넉히 비교 */
export function makeBad(input: string) {
  const pool = numbersIn(input);
  const has = (x: number, tol: number) => pool.some((p) => Math.abs(p - x) <= tol || Math.abs(p * 100 - x) <= tol);
  return (text: string) => {
    let t = text.replace(/(\d[\d,]*(?:\.\d+)?)\s*조\s*(\d[\d,]*)\s*억/g, (_, a: string, b: string) => `${Number(a.replace(/,/g, "")) * 10_000 + Number(b.replace(/,/g, ""))}억`);
    for (const m of t.matchAll(/(\d[\d,]*(?:\.\d+)?)\s*조/g)) {
      const eok = Number(m[1].replace(/,/g, "")) * 10_000;
      if (!has(eok, Math.max(5_000, eok * 0.05))) return true;
    }
    t = t.replace(/(\d[\d,]*(?:\.\d+)?)\s*조/g, "");
    // 날짜(12/3, 12-03, 12월 3일)·순서·연도는 검사에서 제외
    t = t.replace(/\b\d{1,2}[/-]\d{1,2}\b/g, "").replace(/\d{1,2}월\s*\d{1,2}일/g, "").replace(/\d{1,2}월/g, "");
    for (const raw of t.match(/[-+]?\d[\d,]*(?:\.\d+)?/g) ?? []) {
      const x = Math.abs(Number(raw.replace(/,/g, "")));
      if (!Number.isFinite(x)) continue;
      if (Number.isInteger(x) && !raw.includes(".") && (x <= 31 || (x >= 1990 && x <= 2100))) continue;
      if (!has(x, Math.max(0.011, x * 0.004))) return true;
    }
    return false;
  };
}

/** 문자열 안에서 검증에 실패한 문장만 지운다 */
export function scrubText(text: string, bad: (t: string) => boolean, removed: string[]) {
  const parts = text.split(/(?<=[.!?。]|다\.|요\.)\s+/);
  const kept = parts.filter((p) => {
    if (p && bad(p)) {
      removed.push(p);
      return false;
    }
    return true;
  });
  return kept.join(" ").trim();
}


const SKIP = new Set(["ticker", "date", "generatedAt", "createdAt", "dataAsOf", "asOf", "model", "stance", "confidence", "direction", "durability", "conviction", "verdict", "id", "impact", "key", "type", "lens", "tone", "url"]);

/** 객체 안의 모든 문장 필드에 문장 단위 검증 적용 (빈 문자열이 된 배열 항목은 제거) */
export function scrubDeep<T>(obj: T, bad: (t: string) => boolean, removed: string[]): T {
  const walk = (v: unknown, key = ""): unknown => {
    if (typeof v === "string") return SKIP.has(key) ? v : scrubText(v, bad, removed);
    if (Array.isArray(v)) return v.map((x) => walk(x, key)).filter((x) => x !== "");
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x, k)]));
    return v;
  };
  return walk(obj) as T;
}
