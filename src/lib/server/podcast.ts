import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { claudeJson } from "./claude";
import { db } from "./db";
import { notify } from "./generate";
import type { MorningNote } from "./morning-note";
import { kstToday } from "./stock-pb";
import { makeBad, scrubDeep } from "./verify";

/**
 * 모닝 노트 → 2인 대화형 팟캐스트 (노트북LM 오디오 오버뷰 방식).
 * 1) Claude가 노트를 바탕으로 두 진행자의 대본을 씀 (노트 밖 숫자·금지 표현은 문장째 삭제)
 * 2) Gemini 음성 합성(2인 화자)으로 읽어 mp3로 만들고 Supabase Storage에 올림
 */

export interface PodcastLine {
  speaker: "지훈" | "서연";
  text: string;
}
export interface Podcast {
  date: string;
  title: string;
  url: string;
  durationSec: number;
  lines: PodcastLine[];
  scriptModel: string;
  ttsModel: string;
  createdAt: string;
}

const HOSTS = { 지훈: { en: "Jihoon", voice: process.env.PODCAST_VOICE_A?.trim() || "Charon" }, 서연: { en: "Seoyeon", voice: process.env.PODCAST_VOICE_B?.trim() || "Zephyr" } } as const;
const BANNED = ["무조건", "수익 보장", "보장합니다", "사세요", "파세요", "매수하세요", "매도하세요", "지금 사", "지금 팔", "목표주가", "매수 관점", "매도 관점"];

const SCRIPT_SYSTEM = `당신은 한국 최고의 아침 경제 팟캐스트 작가입니다. 오늘의 "MY PB 모닝 노트"를 두 진행자의 대화 대본으로 바꿉니다.
출근길·등굣길에 이어폰으로 듣는 사람이 끝까지 몰입하고, 다 듣고 나면 "오늘 내 계좌는 이렇게 하면 되겠구나"가 머리에 남아야 합니다.

[진행자]
- 지훈: 30대 PB 출신 애널리스트. 차분하고 확신 있게 핵심을 짚고, 어려운 개념을 일상 비유로 풉니다.
- 서연: 30대 진행자. 청취자 대신 묻고("그러니까 제 계좌에는 무슨 의미예요?"), 놀라고, 요약하고, 다음 주제로 끌고 갑니다.
- 둘은 오래 호흡을 맞춘 동료처럼 편하게 주고받습니다. 한쪽이 길게 강의하지 않습니다. 한 턴은 1~3문장.

[구성 — 약 6~8분, 전체 2,800~3,600자]
1. 콜드 오픈(15초): 인사 없이 오늘 가장 강렬한 장면이나 질문으로 시작합니다. 예: 서연이 놀란 듯 핵심 숫자 하나를 던지고, 지훈이 "오늘은 그게 왜 중요한지부터 보죠"로 받습니다. 그다음 짧게 "MY PB 모닝 브리핑, 지훈입니다 / 서연입니다".
2. 오늘의 결론(30초): 시장 판단 한 단어와 이유를 먼저 말합니다. 결론부터.
3. 핵심 이슈 2~3개(각 1분 반 안팎, 파급력 순): 무슨 일 → 왜 → "그래서 내 계좌에는?"(So what) → 보유 중/새로 들어갈/지켜볼 사람별 대응을 대화로 풀어냅니다. 반대 시나리오("이게 틀리면 어떻게 되냐면요")도 한 번은 짚습니다.
4. 오늘 장 체크포인트(30초): 서연이 "오늘 딱 세 가지만 기억하면 되는 거죠?"라고 묻고 지훈이 번호로 정리합니다. 판단이 바뀌는 기준선 숫자를 포함합니다.
5. 클로징(15초): 하루를 시작하는 한 문장. 마지막 줄에 짧게 "오늘 이야기는 참고 의견이고, 투자 판단은 각자의 몫입니다."

[말맛]
- 진짜 라디오처럼 구어체로. "~거든요", "~잖아요", "근데요", "그러니까" 같은 연결어를 자연스럽게. 맞장구("맞아요", "아, 그렇네요")는 짧게, 과하지 않게.
- 비유를 2~3개 씁니다 (예: 금리는 주식의 중력, 외국인 매도는 큰 손님이 가게를 나가는 것).
- 리스트를 읽지 말고 이야기로 엮습니다. 섹터·종목 이름은 꼭 필요한 것만.
- 숫자는 한 턴에 1~2개만, 귀로 듣기 쉽게 ("5.01%" → "5% 넘게", "9,343억원" → "9천3백억 원 넘게"). 숫자는 반드시 노트에 있는 값(또는 그 반올림)만 씁니다.
- 영어 약어는 처음에 한국어로 풀어 줍니다 (CPI → 미국 소비자물가, ADR → 미국에 상장된 주식).

[금지]
- 노트에 없는 사실·숫자, 매수·매도 지시("사세요/파세요"), 단정·수익 보장, 언론사 이름, "입력/자료/노트에 따르면" 같은 작성 과정 이야기.
- 비중 조절은 "비중을 늘려 볼 만하다 / 줄여 볼 구간이다 / 확인하고 움직이자"처럼 조건형으로.

[출력: JSON 하나]
{ "title": "에피소드 제목 (20자 안팎, 오늘 핵심)", "lines": [ { "speaker": "지훈" | "서연", "text": "" } ] }`;

function noteForScript(note: MorningNote) {
  return JSON.stringify({
    날짜: note.date,
    제목: note.title,
    한줄: note.oneLiner,
    시장판단: note.marketCall,
    이슈: note.issues.map((i) => ({
      제목: i.title,
      무슨일: i.whatHappened,
      왜: i.why,
      시장의미: i.soWhat.market,
      섹터: i.soWhat.sectors,
      종목: i.soWhat.stocks,
      대응: i.action,
      반대시나리오: i.counterView,
      확인할것: i.watch,
    })),
    전략: note.strategy,
    아이디어: note.ideas,
    리스크: note.risks,
    일정: note.calendar,
    마무리: note.closing,
  });
}

/** 사용 가능한 Gemini 음성 합성 모델 (최신 Flash 우선) */
async function ttsModels(key: string): Promise<string[]> {
  const forced = process.env.PODCAST_TTS_MODEL?.trim();
  const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=300", { headers: { "x-goog-api-key": key }, cache: "no-store" });
  const j = (await res.json()) as { models?: { name: string }[] };
  const names = (j.models ?? []).map((m) => m.name.replace(/^models\//, "")).filter((n) => /tts/.test(n));
  const score = (n: string) => {
    const v = parseFloat(n.match(/gemini-(\d+(?:\.\d+)?)/)?.[1] ?? "0");
    return v * 100 + (/flash/.test(n) ? 20 : 0) - (/lite/.test(n) ? 10 : 0) - (/pro/.test(n) ? 5 : 0);
  };
  const ranked = names.sort((a, b) => score(b) - score(a));
  const list = [...(forced ? [forced] : []), ...ranked, "gemini-2.5-flash-preview-tts"];
  return [...new Set(list)];
}

async function synthesize(lines: PodcastLine[], key: string) {
  // 너무 길면 끊어서 합성 후 이어 붙임 (한 번에 약 1,500자)
  const chunks: PodcastLine[][] = [];
  let cur: PodcastLine[] = [];
  let len = 0;
  for (const l of lines) {
    if (len + l.text.length > 1500 && cur.length) {
      chunks.push(cur);
      cur = [];
      len = 0;
    }
    cur.push(l);
    len += l.text.length;
  }
  if (cur.length) chunks.push(cur);

  const direction = `다음은 한국어 아침 경제 팟캐스트 대화입니다. Jihoon은 차분하고 신뢰감 있는 30대 남성 애널리스트, Seoyeon은 밝고 호기심 많은 30대 여성 진행자입니다. 실제 라디오 방송처럼 생동감 있고 자연스럽게, 살짝 빠른 템포로, 서로의 말을 받아치듯 대화해 주세요. 뉴스 낭독처럼 딱딱하게 읽지 않습니다. 숫자와 단위는 한국어로 자연스럽게 읽습니다.\n\n`;
  const models = await ttsModels(key);
  let used = "";
  const pcm: Buffer[] = [];
  for (const chunk of chunks) {
    const text = direction + chunk.map((l) => `${HOSTS[l.speaker].en}: ${l.text}`).join("\n");
    let ok = false;
    let lastErr = "";
    for (const model of used ? [used, ...models.filter((m) => m !== used)] : models) {
      for (let attempt = 0; attempt < 2 && !ok; attempt++) {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
          method: "POST",
          headers: { "x-goog-api-key": key, "content-type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text }] }],
            generationConfig: {
              responseModalities: ["AUDIO"],
              speechConfig: {
                multiSpeakerVoiceConfig: {
                  speakerVoiceConfigs: Object.values(HOSTS).map((h) => ({ speaker: h.en, voiceConfig: { prebuiltVoiceConfig: { voiceName: h.voice } } })),
                },
              },
            },
          }),
          signal: AbortSignal.timeout(240_000),
        });
        if (!res.ok) {
          lastErr = `${model}: HTTP ${res.status} ${(await res.text()).slice(0, 160)}`;
          if (res.status === 429 || res.status === 503) await new Promise((r) => setTimeout(r, 20_000));
          else break;
          continue;
        }
        const j = (await res.json()) as { candidates?: { content?: { parts?: { inlineData?: { data: string; mimeType: string } }[] } }[] };
        const data = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData?.data;
        if (!data) {
          lastErr = `${model}: 음성 없음`;
          break;
        }
        pcm.push(Buffer.from(data, "base64"));
        used = model;
        ok = true;
      }
      if (ok) break;
    }
    if (!ok) throw new Error(`음성 합성 실패 — ${lastErr}`);
  }
  return { pcm: Buffer.concat(pcm), model: used };
}

function toMp3(pcm: Buffer) {
  const dir = mkdtempSync(join(tmpdir(), "pod-"));
  const inF = join(dir, "a.pcm");
  const outF = join(dir, "a.mp3");
  writeFileSync(inF, pcm);
  const r = spawnSync("ffmpeg", ["-y", "-f", "s16le", "-ar", "24000", "-ac", "1", "-i", inF, "-codec:a", "libmp3lame", "-b:a", "64k", outF], { stdio: "pipe" });
  if (r.status !== 0) throw new Error(`mp3 변환 실패: ${r.stderr?.toString().slice(-200) ?? r.error?.message}`);
  return readFileSync(outF);
}

export async function runPodcast(opts: { date?: string } = {}) {
  const c = db();
  if (!c) throw new Error("Supabase 미설정");
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) throw new Error("GEMINI_API_KEY 없음");
  const date = opts.date ?? kstToday();
  const { data: row } = await c.from("briefings").select("content").eq("briefing_date", date).maybeSingle();
  const note = (row?.content as { note?: MorningNote } | undefined)?.note;
  if (!note) throw new Error(`${date} 모닝 노트가 없어 팟캐스트를 만들지 않습니다`);

  // 1) 대본
  const source = noteForScript(note);
  const scriptModel = process.env.PODCAST_SCRIPT_MODEL?.trim() || "claude-sonnet-5-5";
  const { data: raw, model } = await claudeJson<{ title?: string; lines?: { speaker?: string; text?: string }[] }>(
    SCRIPT_SYSTEM,
    `[오늘의 MY PB 모닝 노트]\n${source}\n\n위 노트로 오늘 에피소드 대본을 쓰세요.`,
    { model: scriptModel, maxTokens: 16_000, timeoutMs: 300_000 },
  );
  let lines: PodcastLine[] = (raw.lines ?? [])
    .map((l) => ({ speaker: (l.speaker === "서연" ? "서연" : "지훈") as PodcastLine["speaker"], text: String(l.text ?? "").trim() }))
    .filter((l) => l.text);
  // 노트에 없는 숫자가 든 문장, 금지 표현이 든 문장은 삭제
  const removed: string[] = [];
  lines = (scrubDeep(lines, makeBad(source), removed) as PodcastLine[]).filter((l) => l.text.trim());
  lines = lines.filter((l) => !BANNED.some((b) => l.text.includes(b)));
  const chars = lines.reduce((a, l) => a + l.text.length, 0);
  if (lines.length < 20 || chars < 1500) throw new Error(`대본이 너무 짧습니다 (${lines.length}턴, ${chars}자)`);

  // 2) 음성
  const { pcm, model: ttsModel } = await synthesize(lines, key);
  const durationSec = Math.round(pcm.length / (24000 * 2));
  const mp3 = toMp3(pcm);

  // 3) 저장
  await c.storage.createBucket("podcast", { public: true }).catch(() => null);
  const path = `${date}.mp3`;
  const up = await c.storage.from("podcast").upload(path, mp3, { contentType: "audio/mpeg", upsert: true, cacheControl: "3600" });
  if (up.error) throw new Error(`오디오 업로드 실패: ${up.error.message}`);
  const url = `${c.storage.from("podcast").getPublicUrl(path).data.publicUrl}?v=${Date.now()}`;
  const podcast: Podcast = { date, title: String(raw.title ?? note.title).slice(0, 40), url, durationSec, lines, scriptModel: model, ttsModel, createdAt: new Date().toISOString() };

  const { data: again } = await c.from("briefings").select("content").eq("briefing_date", date).maybeSingle();
  const content = { ...((again?.content as Record<string, unknown>) ?? {}), podcast };
  const { error } = await c.from("briefings").update({ content }).eq("briefing_date", date);
  if (error) throw new Error(`팟캐스트 저장 실패: ${error.message}`);
  await notify(`[MY PB] ${date} 모닝 팟캐스트 생성 (${Math.floor(durationSec / 60)}분 ${durationSec % 60}초, ${lines.length}턴)`);
  return { date, durationSec, turns: lines.length, chars, removed: removed.length, scriptModel: model, ttsModel, sizeKb: Math.round(mp3.length / 1024) };
}
