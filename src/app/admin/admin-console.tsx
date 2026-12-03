"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Review {
  unverifiedNumbers: string[];
  bannedPhrases: string[];
  droppedCards: number;
  inputCounts: Record<string, number>;
  warnings?: string[];
}
interface Content {
  briefing: { title: string; oneLiner: string; executiveSummary: string[]; framework: Record<string, string>; topIssues: { title: string; detail: string }[]; risks: string[] };
  marketView: { headline: string; comment: string };
  cards: { id: string; lens: string; signal: string; chain: string[]; question?: string; watch: string; durability: string }[];
  stockNotes: { ticker: string; name: string; headline: string; detail: string }[];
  yesterdayCheck: { question: string; answer: string }[];
  review: Review;
  model: string;
  generatedAt: string;
}
interface Row {
  briefing_date: string;
  status: "draft" | "published";
  content: Content;
  published_at: string | null;
}

function kstToday() {
  return new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
}

export function AdminConsole() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [date, setDate] = useState(kstToday());
  const [row, setRow] = useState<Row | null>(null);
  const [list, setList] = useState<{ briefing_date: string; status: string }[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async (d: string) => {
    const res = await fetch(`/api/admin/briefing?date=${d}`, { cache: "no-store" });
    if (res.status === 401) return setAuthed(false);
    const j = await res.json();
    setAuthed(true);
    setRow(j.row ?? null);
    setList(j.list ?? []);
  }, []);

  useEffect(() => {
    load(date);
  }, [date, load]);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
    if (!res.ok) return setMsg((await res.json()).error ?? "로그인 실패");
    setPassword("");
    load(date);
  }

  async function act(action: "publish" | "unpublish" | "generate") {
    setBusy(action);
    setMsg(action === "generate" ? "생성 중입니다. 1~3분 걸릴 수 있어요." : null);
    try {
      const res = await fetch("/api/admin/briefing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, date }) });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "실패");
      setMsg(action === "publish" ? "게시했습니다." : action === "unpublish" ? "게시를 취소했습니다." : "새 초안을 만들었습니다. 내용을 확인한 뒤 게시하세요.");
      await load(date);
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  if (authed === null) return <p className="py-20 text-center text-sm text-fg-muted">불러오는 중…</p>;

  if (!authed)
    return (
      <form onSubmit={login} className="mx-auto mt-16 max-w-sm space-y-3 rounded-lg border border-line bg-surface p-6">
        <h1 className="text-lg font-bold text-fg">MY PB 관리자</h1>
        <p className="text-[13px] text-fg-muted">Vercel에 넣은 ADMIN_PASSWORD를 입력하세요.</p>
        <input
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="h-10 w-full rounded-md border border-line-strong bg-surface px-3 text-sm"
          aria-label="관리자 비밀번호"
        />
        <Button type="submit" className="w-full">
          들어가기
        </Button>
        {msg && <p className="text-[13px] text-down">{msg}</p>}
      </form>
    );

  const c = row?.content;
  const r = c?.review;
  const clean = r && r.unverifiedNumbers.length === 0 && r.bannedPhrases.length === 0 && !(r.warnings ?? []).length;

  return (
    <div className="space-y-5 py-6">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-4">
        <div>
          <h1 className="text-2xl font-bold text-fg">브리핑 검수</h1>
          <p className="mt-1 text-[13px] text-fg-muted">AI 초안을 확인하고 게시합니다. 게시한 것만 사이트 첫 화면에 나갑니다.</p>
        </div>
        <div className="flex items-center gap-2">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-9 rounded-md border border-line-strong bg-surface px-2 text-sm" aria-label="날짜" />
          <Button variant="outline" size="sm" onClick={() => fetch("/api/admin/login", { method: "DELETE" }).then(() => setAuthed(false))}>
            로그아웃
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {list.map((l) => (
          <button
            key={l.briefing_date}
            onClick={() => setDate(l.briefing_date)}
            className={cn("rounded-full border px-2.5 py-1 text-xs", l.briefing_date === date ? "border-accent text-accent" : "border-line text-fg-muted")}
          >
            {l.briefing_date.slice(5)} {l.status === "published" ? "게시됨" : "초안"}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={() => act("generate")} disabled={!!busy} variant="outline">
          {busy === "generate" ? "생성 중…" : row ? "다시 생성" : "초안 만들기"}
        </Button>
        {row && row.status !== "published" && (
          <Button onClick={() => act("publish")} disabled={!!busy}>
            게시하기
          </Button>
        )}
        {row?.status === "published" && (
          <Button onClick={() => act("unpublish")} disabled={!!busy} variant="ghost">
            게시 취소
          </Button>
        )}
        {row && <span className={cn("rounded-sm px-2 py-0.5 text-xs font-medium", row.status === "published" ? "bg-accent/10 text-accent" : "bg-warn-soft text-warn")}>{row.status === "published" ? "게시됨" : "초안"}</span>}
        {msg && <span className="text-[13px] text-fg-muted">{msg}</span>}
      </div>

      {!row && <p className="rounded-lg border border-dashed border-line p-8 text-center text-sm text-fg-muted">이 날짜의 초안이 없습니다. 수집이 끝난 뒤 &lsquo;초안 만들기&rsquo;를 누르세요.</p>}

      {c && r && (
        <>
          <section className={cn("rounded-lg border p-4 text-[13px]", clean ? "border-line bg-surface" : "border-warn bg-warn-soft")}>
            <p className="font-semibold text-fg">{clean ? "자동 검사 통과" : "확인이 필요한 부분이 있습니다"}</p>
            <ul className="mt-2 space-y-1 text-fg-muted">
              <li>입력: 지표 {r.inputCounts.macro}개 · 공시 {r.inputCounts.filings}건 · 뉴스·발표 {r.inputCounts.news}건 · 모델 {c.model}</li>
              <li>숫자 검증 실패로 뺀 카드: {r.droppedCards}장</li>
              {r.unverifiedNumbers.length > 0 && <li>입력 데이터에서 찾지 못한 숫자: {r.unverifiedNumbers.join(", ")} — 본문에서 해당 숫자가 맞는지 확인하세요.</li>}
              {r.bannedPhrases.length > 0 && <li>단정·권유 표현: {r.bannedPhrases.join(", ")}</li>}
              {(r.warnings ?? []).map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </section>

          <section className="rounded-lg border border-line bg-surface p-5">
            <p className="text-xs text-fg-subtle">모닝브리핑</p>
            <h2 className="mt-1 text-xl font-bold text-fg">{c.briefing.title}</h2>
            <p className="mt-1 text-sm text-fg-muted">{c.briefing.oneLiner}</p>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-fg">
              {c.briefing.executiveSummary.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
            <dl className="mt-4 grid gap-3 text-sm md:grid-cols-2">
              {Object.entries(c.briefing.framework).map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs font-semibold text-fg-subtle">{({ whatHappened: "무슨 일이", why: "왜", soWhat: "그래서", whatsNext: "다음은" } as Record<string, string>)[k] ?? k}</dt>
                  <dd className="text-fg">{v}</dd>
                </div>
              ))}
            </dl>
            <h3 className="mt-5 text-sm font-semibold text-fg">주요 이슈</h3>
            <ul className="mt-2 space-y-2 text-sm">
              {c.briefing.topIssues.map((t, i) => (
                <li key={i}>
                  <b>{t.title}</b> — <span className="text-fg-muted">{t.detail}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm text-fg-muted">
              <b className="text-fg">시장 관점:</b> {c.marketView.headline} {c.marketView.comment}
            </p>
          </section>

          <section className="rounded-lg border border-line bg-surface p-5">
            <h3 className="text-sm font-semibold text-fg">생각의 흐름 카드 {c.cards.length}장</h3>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              {c.cards.map((k) => (
                <div key={k.id} className="rounded-md border border-line p-3 text-[13px]">
                  <p className="text-2xs text-fg-subtle">
                    {k.lens} · {k.durability}
                  </p>
                  <p className="mt-1 font-semibold text-fg">{k.signal}</p>
                  <ol className="mt-1 list-decimal pl-4 text-fg-muted">
                    {k.chain.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ol>
                  {k.question && <p className="mt-1 text-accent">Q. {k.question}</p>}
                </div>
              ))}
            </div>
          </section>

          {c.stockNotes.length > 0 && (
            <section className="rounded-lg border border-line bg-surface p-5">
              <h3 className="text-sm font-semibold text-fg">종목 이슈 메모</h3>
              <ul className="mt-2 space-y-2 text-sm">
                {c.stockNotes.map((n) => (
                  <li key={n.ticker}>
                    <b>{n.name}</b> {n.headline} — <span className="text-fg-muted">{n.detail}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
