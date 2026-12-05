import { STOCKS } from "@/lib/mock/stocks";
import { KR_UNIVERSE } from "@/lib/kr-universe";
import { db } from "./db";
import { notify } from "./generate";
import { llmJson } from "./llm";

/**
 * 30분마다: 새로 들어온 헤드라인 중 시장을 움직일 기사만 골라 PB 코멘트를 붙인다.
 * - 재료: news_items (국내 경제·증권 매체 RSS·GDELT 헤드라인·연준 발표). 네이버 검색 API 결과는 약관상 AI에 넣지 않는다.
 * - 화면에는 AI가 자기 말로 쓴 한 줄 요약 + PB 코멘트 + 원문 링크만 나간다.
 */

const CATEGORIES = ["macro", "company", "industry", "policy", "market"] as const;
const BANNED = ["무조건", "수익 보장", "보장합니다", "사세요", "파세요", "매수하세요", "매도하세요", "지금 사", "지금 팔"];
const WATCH = [...KR_UNIVERSE.map((s) => ({ ticker: s.ticker, name: s.name })), ...STOCKS.filter((s) => s.country === "US").map((s) => ({ ticker: s.ticker, name: s.name }))];
const TICKERS = new Set(WATCH.map((s) => s.ticker));

type Raw = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

const SYSTEM = `당신은 개인투자자를 위한 PB "MY PB"의 뉴스 데스크입니다.
새로 들어온 헤드라인 목록에서 한국 주식시장(또는 미국 증시를 통해 국장)에 파장을 줄 만한 기사만 고릅니다.

[고르는 기준]
- 금리·환율·유가·물가·연준·전쟁·관세 같은 매크로 변화, 실적·가이던스·수주·규제 같은 기업 사건, AI·반도체·전력 같은 주도 테마의 변화
- 연예·스포츠·사건사고·단순 시황 반복·광고성 기사는 제외
- 같은 사건을 다룬 여러 기사는 하나로 묶고 가장 대표적인 것 하나의 id만 씀
- [이미 다룬 이슈]와 같은 사건이면 새 사실이 없는 한 다시 고르지 않음
- 국내 매체 기사(topic이 kr_로 시작)는 국내 종목·업종 이슈의 1차 재료. 시황 요약·종목 나열형 기사보다 실적·수주·정책·수급 변화를 우선
- 중요한 게 없으면 빈 배열. 많아도 최대 8개

[쓰는 방법]
- headline: 헤드라인을 베끼지 말고 사실을 자기 말로 한 줄(40자 안팎)로 요약. 끝은 마침표 없이 명사형 또는 '~했다는 보도'처럼 짧게. 헤드라인에 없는 숫자나 사실을 지어내지 않음. 확실하지 않으면 '~했다는 보도' 처럼 씀
- comment: PB 코멘트 1~2문장. 이 소식이 국장·관련 업종·관심종목에 어떤 파장을 줄 수 있는지, 무엇을 확인해야 하는지. 조건형으로 쓰고 매수·매도 지시나 단정 금지. 문체는 반드시 "~습니다/~입니다"체로 통일(예: "~확인해야 합니다", "~커질 수 있습니다"). "~이다/~한다/~봐야 한다" 같은 평서체로 끝내지 않음
- 언론사 이름을 쓰지 않음

[출력: JSON 하나]
{ "picks": [ { "sourceId": "입력 id", "storyKey": "사건을 나타내는 영문 소문자-하이픈 3~6단어 (예: nvidia-doj-subpoena)", "headline": "", "comment": "", "impact": "positive|neutral|negative", "importance": "high|medium|low", "category": "macro|company|industry|policy|market", "tickers": ["관심종목 코드만"] } ] }`;

export async function runPulse() {
  const c = db();
  if (!c) throw new Error("Supabase 미설정");
  const { data: run } = await c.from("collector_runs").insert({ job: "pulse" }).select("id").single();
  const finish = async (status: string, rows: number, error?: string) => {
    if (run?.id) await c.from("collector_runs").update({ status, row_count: rows, error: error ?? null, finished_at: new Date().toISOString() }).eq("id", run.id);
  };

  try {
    // 지난 실행 이후 새로 수집된 헤드라인 (최대 3시간)
    const { data: last } = await c
      .from("collector_runs")
      .select("started_at")
      .eq("job", "pulse")
      .eq("status", "ok")
      .order("started_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const floor = Date.now() - 3 * 3600_000;
    const since = new Date(Math.max(floor, last ? Date.parse(last.started_at) - 10 * 60_000 : floor)).toISOString();

    const { data: items } = await c
      .from("news_items")
      .select("id,source,topic,title,url,published_at,meta")
      .gte("collected_at", since)
      .gte("published_at", new Date(Date.now() - 12 * 3600_000).toISOString())
      .order("published_at", { ascending: false })
      .limit(500);

    const seen = new Set<string>();
    const fresh = (items ?? []).filter((n) => {
      const k = n.title.toLowerCase().replace(/[^a-z0-9가-힣]/g, "").slice(0, 40);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    }).slice(0, 200);
    if (fresh.length === 0) {
      await finish("ok", 0);
      return { picked: 0, reason: "새 헤드라인 없음" };
    }

    const { data: recent } = await c
      .from("news_picks")
      .select("story_key,headline")
      .gte("picked_at", new Date(Date.now() - 24 * 3600_000).toISOString())
      .order("picked_at", { ascending: false })
      .limit(40);

    const byId = new Map(fresh.map((n, i) => [`n${i}`, n]));
    const user = `[새 헤드라인] (id, topic, 시각, 제목)
${fresh.map((n, i) => `n${i} | ${n.topic} | ${n.published_at} | ${n.title}${(n.meta as { description?: string } | null)?.description ? ` — ${(n.meta as { description: string }).description.slice(0, 120)}` : ""}`).join("\n")}

[이미 다룬 이슈 — 최근 24시간]
${(recent ?? []).map((r) => `${r.story_key}: ${r.headline}`).join("\n") || "(없음)"}

[관심종목]
${WATCH.map((s) => `${s.ticker} ${s.name}`).join(", ")}`;

    const { data: raw, model } = await llmJson<Raw>("fast", SYSTEM, user);
    const rows = (Array.isArray(raw.picks) ? raw.picks : [])
      .map((p: Raw) => {
        const src = byId.get(str(p.sourceId));
        const headline = str(p.headline);
        const comment = str(p.comment);
        const key = str(p.storyKey).toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 80);
        if (!src || !headline || !comment || !key) return null;
        if (BANNED.some((b) => headline.includes(b) || comment.includes(b))) return null;
        return {
          story_key: key,
          headline,
          comment,
          impact: ["positive", "neutral", "negative"].includes(p.impact) ? p.impact : "neutral",
          importance: ["high", "medium", "low"].includes(p.importance) ? p.importance : "medium",
          category: CATEGORIES.includes(p.category) ? p.category : "market",
          tickers: (Array.isArray(p.tickers) ? p.tickers : []).map(str).filter((t: string) => TICKERS.has(t)).slice(0, 4),
          url: src.url,
          published_at: src.published_at,
          model,
        };
      })
      .filter((r: unknown) => r !== null)
      .slice(0, 8) as Record<string, unknown>[];

    if (rows.length) {
      const { error } = await c.from("news_picks").upsert(rows, { onConflict: "story_key", ignoreDuplicates: true });
      if (error) throw new Error(`news_picks 저장 실패: ${error.message}`);
    }
    await finish("ok", rows.length);
    return { picked: rows.length, considered: fresh.length, model };
  } catch (e) {
    const msg = (e as Error).message.slice(0, 400);
    await finish("failed", 0, msg);
    await notify(`[MY PB] 뉴스 코멘트 생성 실패: ${msg.slice(0, 200)}`);
    throw e;
  }
}
