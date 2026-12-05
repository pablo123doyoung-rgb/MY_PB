import { db } from "../db";
import { env } from "../env";
import { dart } from "./dart";
import { ecos } from "./ecos";
import { edgar } from "./edgar";
import { eia } from "./eia";
import { fred } from "./fred";
import { dartFin, dartFinAll, krMarket } from "./kr";
import { krEtf, krList } from "./krlist";
import { secFin } from "./secfin";
import { krPrice } from "./krprice";
import { news } from "./news";
import type { Collector, JobName } from "./types";

export const COLLECTORS: Collector[] = [fred, eia, ecos, dart, news, dartFin, krMarket, krPrice, edgar, krList, krEtf, dartFinAll, secFin];

export interface JobReport {
  job: JobName;
  label: string;
  status: "ok" | "partial" | "failed" | "skipped";
  rows: number;
  note?: string;
}

/** 수집기 하나 실행 + collector_runs에 기록 */
async function runOne(c: Collector): Promise<JobReport> {
  const missing = c.missing();
  if (missing) return { job: c.name, label: c.label, status: "skipped", rows: 0, note: missing };

  const client = db()!;
  const { data: run, error: runErr } = await client.from("collector_runs").insert({ job: c.name }).select("id").single();
  if (runErr) console.error(`[collect] collector_runs 기록 실패 (${c.name}):`, runErr.message);
  const finish = async (status: string, rows: number, error?: string) => {
    if (run?.id) {
      await client
        .from("collector_runs")
        .update({ status, row_count: rows, error: error ?? null, finished_at: new Date().toISOString() })
        .eq("id", run.id);
    }
  };

  try {
    const r = await c.run();
    const status = r.warnings.length ? "partial" : "ok";
    await finish(status, r.rows, r.warnings.join(" / ") || undefined);
    return { job: c.name, label: c.label, status, rows: r.rows, note: r.warnings.join(" / ") || undefined };
  } catch (e) {
    const msg = (e as Error).message.slice(0, 500);
    await finish("failed", 0, msg);
    return { job: c.name, label: c.label, status: "failed", rows: 0, note: msg };
  }
}

export async function runCollectors(only?: JobName[]): Promise<JobReport[]> {
  if (!db()) throw new Error("Supabase 미설정: SUPABASE_URL / SUPABASE_SECRET_KEY를 확인하세요.");
  // 오래 걸리는 전 종목 수집기는 이름을 직접 줄 때만 실행
  const HEAVY = new Set(["krlist", "kretf", "dartfinall", "secfin"]);
  const targets = only?.length ? COLLECTORS.filter((c) => only.includes(c.name)) : COLLECTORS.filter((c) => !HEAVY.has(c.name));
  // 서로 다른 기관 서버라 동시에 실행 (전체 시간 = 가장 느린 수집기 시간)
  const reports = await Promise.all(targets.map((c) => runOne(c)));
  await alertIfFailed(reports);
  return reports;
}

/** 실패가 있으면 텔레그램 봇으로 운영자에게 알림 (봇 설정 시에만) */
async function alertIfFailed(reports: JobReport[]) {
  const bad = reports.filter((r) => r.status === "failed");
  if (!bad.length || !env.telegramBot || !env.telegramChat) return;
  const text = ["[MY PB] 수집 실패", ...bad.map((r) => `- ${r.label}: ${r.note ?? ""}`)].join("\n");
  try {
    await fetch(`https://api.telegram.org/bot${env.telegramBot}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: env.telegramChat, text }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    /* 알림 실패는 무시 */
  }
}
