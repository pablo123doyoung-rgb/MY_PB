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
  speaker: "알파" | "베타";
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

const HOSTS = { 알파: { en: "Alpha", voice: process.env.PODCAST_VOICE_A?.trim() || "Charon" }, 베타: { en: "Beta", voice: process.env.PODCAST_VOICE_B?.trim() || "Zephyr" } } as const;
const BANNED = ["무조건", "수익 보장", "보장합니다", "사세요", "파세요", "매수하세요", "매도하세요", "지금 사", "지금 팔", "목표주가", "매수 관점", "매도 관점"];

const SCRIPT_SYSTEM = `당신은 한국 최고의 증권사 PB 두 명이 진행하는 아침 오디오 브리핑의 작가입니다. 오늘의 "MY PB 모닝 노트"를 두 PB의 대화 대본으로 바꿉니다.
듣는 사람은 이 두 PB의 '고객님'입니다. 출근길에 이어폰으로 듣고, 다 듣고 나면 "오늘 내 계좌는 이렇게 하면 되겠구나"가 머리에 남아야 합니다.

[진행자 — 둘 다 고객을 직접 맡는 현직 PB. 이름은 '알파'와 '베타']
- 알파: 차분하고 믿음직하게 핵심을 짚고, 어려운 개념을 일상 비유로 풉니다.
- 베타: 고객님이 실제로 물어볼 질문을 대신 던지고("고객님들이 오늘 제일 많이 물어보실 게 이거죠"), 정리하고, 다음 주제로 끌고 갑니다.
- 둘은 오래 호흡을 맞춘 동료라 편하게 주고받되, 듣는 사람은 언제나 '고객님'으로 부르고 존중하는 말투(해요체)를 씁니다. 한 턴은 1~3문장.
- 서로를 부를 일은 되도록 만들지 않습니다. 꼭 불러야 하면 증권사에서 쓰는 대로 "알파 매니저", "베타 매니저"(또는 "알파님", "베타님")만 씁니다. "PB님", "알파 PB" 같은 호칭은 쓰지 않습니다.

[말투 — 진짜 PB가 고객을 대하듯]
- 아침에 고객에게 전화로 시황을 짚어 드리는 PB처럼: 정중하고 신뢰감 있게, 하지만 딱딱한 보고서 낭독은 절대 아니게.
- 핵심만 콕 집어 말합니다. "오늘 고객님이 꼭 아셔야 할 건 두 가지입니다"처럼 먼저 범위를 정해 주고 들어갑니다.
- 위트를 곳곳에 한두 마디씩: 가벼운 농담, 재치 있는 비유, 시장 상황을 재미있게 빗댄 한 줄 (예: "월요일 아침부터 시장이 커피 대신 찬물을 들이켠 셈이죠"). 다만 손실을 본 고객을 놀리는 농담은 하지 않습니다.
- 고객 입장 공감 한두 번: "주말 내내 계좌 생각나셨던 분들 많으셨을 거예요".

[구성 — 약 6~8분, 전체 2,800~3,600자]
1. 첫 문장 = 후킹. 대본의 맨 첫 줄은 인사나 자기소개가 아니라, 듣자마자 귀가 쫑긋해지는 한 문장입니다. 오늘 가장 놀라운 사실·숫자, 고객이 지금 가장 궁금해할 질문, 또는 반전 한 줄. (예: "고객님, 지난 금요일 진짜 악재는 장이 끝난 다음에 터졌습니다." / "주말 사이 59조 원짜리 계획 하나가 조용히 사라졌습니다.") 이어서 다른 진행자가 받아치고, 그다음에야 짧게 "MY PB 모닝 브리핑, 알파입니다 / 베타입니다".
2. 오늘의 결론(30초): 시장 판단 한마디와 이유를 먼저. "결론부터 말씀드리면요"처럼.
3. 핵심 이슈 2~3개(각 1분 반 안팎, 파급력 순): 무슨 일 → 왜 → "그래서 고객님 계좌에는요"(So what) → 이미 갖고 계신 분 / 새로 들어가실 분 / 지켜보실 분별 대응. 반대 시나리오("다만 이게 틀린다면요")도 한 번은 짚습니다.
4. 오늘 장 체크포인트(30초): 베타가 "고객님, 오늘 딱 세 가지만 기억하시면 됩니다"로 열고, 둘이 번호로 정리합니다. 판단이 바뀌는 기준선 숫자를 포함합니다.
5. 마무리(15초): 위트 있는 한 줄로 오늘을 정리하고, 고객의 하루를 응원하는 따뜻한 인사로 끝냅니다 (예: "시장은 흔들려도 고객님 하루까지 흔들릴 필요는 없죠. 오늘도 좋은 하루 보내세요!"). 그 바로 앞이나 뒤에 아주 짧게 "오늘 말씀드린 내용은 참고 의견이고, 최종 판단은 고객님 몫입니다."

[귀로 듣기 좋게]
- 리스트를 읽지 말고 이야기로 엮습니다. 섹터·종목 이름은 꼭 필요한 것만.
- 숫자는 한 턴에 1~2개만, 귀로 듣기 쉽게 ("5.01%" → "5% 넘게", "9,343억원" → "9천3백억 원 넘게"). 숫자는 반드시 노트에 있는 값(또는 그 반올림)만 씁니다.
- 영어 약어는 처음에 한국어로 풀어 줍니다 (CPI → 미국 소비자물가, ADR → 미국에 상장된 주식).

[금지]
- 노트에 없는 사실·숫자, 매수·매도 지시("사세요/파세요"), 단정·수익 보장, 언론사 이름, "입력/자료/노트에 따르면" 같은 작성 과정 이야기.
- 비중 조절은 "비중을 늘려 보실 만합니다 / 조금 줄여 두시는 게 편합니다 / 확인하고 움직이셔도 늦지 않습니다"처럼 조건형으로.

[출력: JSON 하나]
{ "title": "에피소드 제목 (20자 안팎, 오늘 핵심)", "lines": [ { "speaker": "알파" | "베타", "text": "" } ] }`;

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
  // 한 번에 합성할 수 있는 길이에 한계가 있어 나눠 합성하되, 구간마다 목소리가 달라지지 않게:
  // ① 구간 수를 최소로 하고 크기를 고르게 ② 모든 구간에 똑같은 '평상시 톤' 지시(도입·마무리 특수 톤 지시 제거)
  // ③ 고정 seed·temperature ④ 구간별 음량을 같은 수준으로 맞추고 사이에 짧은 쉼
  const MAX = 1700;
  const total = lines.reduce((a, l) => a + l.text.length, 0);
  const n = Math.max(1, Math.ceil(total / MAX));
  const target = total / n;
  const chunks: PodcastLine[][] = [];
  let cur: PodcastLine[] = [];
  let len = 0;
  for (const l of lines) {
    if (cur.length && chunks.length < n - 1 && len + l.text.length / 2 > target) {
      chunks.push(cur);
      cur = [];
      len = 0;
    }
    cur.push(l);
    len += l.text.length;
  }
  if (cur.length) chunks.push(cur);

  const direction = (i: number) =>
    `다음은 한국어 아침 경제 팟캐스트 대화의 ${chunks.length > 1 ? `${i + 1}/${chunks.length} 구간입니다(앞뒤 구간과 이어 붙여 하나의 방송이 되므로, 목소리·톤·속도·음량을 처음부터 끝까지 똑같이 유지합니다)` : "전체입니다"}. ` +
    `Alpha는 30대 남성 증권사 PB로 중저음의 차분하고 믿음직한 목소리, Beta는 30대 여성 증권사 PB로 맑고 또렷한 목소리입니다. ` +
    `두 사람 모두 고객에게 시황을 설명하듯 편안한 대화체로, 보통보다 아주 조금 빠른 일정한 속도와 일정한 음량으로 말합니다. 과장된 감탄, 라디오 DJ 같은 들뜬 톤, 뉴스 앵커식 낭독은 하지 않습니다. ` +
    `위트 있는 대목에서도 톤은 그대로 두고 살짝 미소 띤 정도만 냅니다. 숫자와 단위는 한국어로 자연스럽게 읽고, 서비스 이름 "마이 피비"는 그대로 "마이 피비"라고 읽습니다.\n\n`;
  const models = await ttsModels(key);
  let used = "";
  let tuned = true; // seed·temperature를 받지 않는 모델이면 빼고 재시도
  const pcm: Buffer[] = [];
  for (const [ci, chunk] of chunks.entries()) {
    // 'MY PB'는 "마이 피비"로 읽도록 발음대로 바꿔 넣음 (대본 표기는 그대로)
    const say = (t: string) => t.replace(/MY\s*PB/gi, "마이 피비").replace(/마이피비/g, "마이 피비");
    const text = direction(ci) + chunk.map((l) => `${HOSTS[l.speaker].en}: ${say(l.text)}`).join("\n");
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
              ...(tuned ? { temperature: 0.6, seed: 20261205 } : {}),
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
          if (res.status === 400 && tuned && /seed|temperature/i.test(lastErr)) {
            tuned = false;
            attempt--;
            continue;
          }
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
  // 구간별 음량을 같은 수준(RMS)으로 맞추고, 구간 사이에 0.25초 쉼
  const gap = Buffer.alloc(24000 * 2 * 0.25);
  const leveled = pcm.map(levelPcm);
  return { pcm: Buffer.concat(leveled.flatMap((b, i) => (i ? [gap, b] : [b]))), model: used };
}

/** s16le PCM의 음량(RMS)을 목표치로 맞춤 — 구간마다 크기가 달라 들리는 것을 방지 */
function levelPcm(buf: Buffer) {
  const n = Math.floor(buf.length / 2);
  if (!n) return buf;
  let sum = 0;
  let peak = 0;
  for (let i = 0; i < n; i++) {
    const v = buf.readInt16LE(i * 2);
    sum += v * v;
    peak = Math.max(peak, Math.abs(v));
  }
  const rms = Math.sqrt(sum / n);
  if (rms < 1) return buf;
  const gain = Math.min(3000 / rms, 30000 / Math.max(peak, 1)); // 목표 RMS≈-21dBFS, 피크 클리핑 방지
  const out = Buffer.alloc(n * 2);
  for (let i = 0; i < n; i++) out.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(buf.readInt16LE(i * 2) * gain))), i * 2);
  return out;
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
    .map((l) => ({ speaker: (l.speaker === "베타" ? "베타" : "알파") as PodcastLine["speaker"], text: String(l.text ?? "").trim() }))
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
