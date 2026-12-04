"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";

/* 서버 타입(morning-note.ts)과 같은 모양 — 클라이언트에서 서버 파일을 import하지 않으려고 따로 둠 */
type Dir = "positive" | "negative" | "mixed";
export interface NoteIssue {
  id: string;
  title: string;
  category: string;
  importance: 1 | 2 | 3;
  whatHappened: string;
  why: string;
  soWhat: { market: string; sectors: { name: string; direction: Dir; why: string }[]; stocks: { ticker: string; name: string; direction: Dir; why: string }[] };
  action: { holders: string; newMoney: string; watchers: string };
  counterView: string;
  watch: string[];
  horizon: string;
  durability: "noise" | "watch" | "trend";
  conviction: "high" | "medium" | "low";
}
export interface MorningNote {
  date: string;
  title: string;
  oneLiner: string;
  marketCall: { stance: string; confidence: "high" | "medium" | "low"; headline: string; summary: string; kospiBias: string; keyLevels: string[] };
  issues: NoteIssue[];
  strategy: { summary: string; overweight: { sector: string; why: string }[]; underweight: { sector: string; why: string }[]; cash: string; tactics: string[] };
  ideas: { ticker: string; name: string; style: string; thesis: string; condition: string; risk: string; horizon: string }[];
  risks: { risk: string; trigger: string; response: string }[];
  calendar: { when: string; event: string; why: string }[];
  review: { call: string; outcome: string; verdict: "적중" | "빗나감" | "진행 중"; lesson: string }[];
  closing: string;
  generatedAt: string;
}

const STANCE: Record<string, { label: string; cls: string }> = {
  very_positive: { label: "적극 우호", cls: "bg-up text-white" },
  positive: { label: "우호", cls: "bg-up-soft text-up" },
  neutral: { label: "중립", cls: "bg-surface-2 text-fg" },
  negative: { label: "경계", cls: "bg-down-soft text-down" },
  very_negative: { label: "강한 경계", cls: "bg-down text-white" },
};
const CONF = { high: "확신 높음", medium: "확신 보통", low: "확신 낮음" } as const;
const DUR = { noise: "일시적", watch: "지켜볼 신호", trend: "추세" } as const;
const dirCls = (d: Dir) => (d === "positive" ? "border-up/40 text-up" : d === "negative" ? "border-down/40 text-down" : "border-line-strong text-fg-muted");
const dirMark = (d: Dir) => (d === "positive" ? "▲" : d === "negative" ? "▼" : "◆");

function H2({ id, children, aside }: { id: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div id={id} className="mb-4 flex scroll-mt-28 items-baseline justify-between gap-3 border-t-2 border-fg pt-3">
      <h2 className="text-[19px] font-bold tracking-tight text-fg">{children}</h2>
      {aside}
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <p className="mb-1 text-[12px] font-semibold text-fg-subtle">{children}</p>;
}

function Issue({ i, n }: { i: NoteIssue; n: number }) {
  return (
    <article className="border-b border-line pb-7 last:border-0">
      <div className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-fg-subtle">
        <span className="num font-bold text-fg">{String(n).padStart(2, "0")}</span>
        <span>{i.category}</span>
        <span aria-hidden>·</span>
        <span>{i.horizon}</span>
        <span aria-hidden>·</span>
        <span>{DUR[i.durability]}</span>
        <span aria-hidden>·</span>
        <span className={cn(i.conviction === "high" && "font-semibold text-fg")}>{CONF[i.conviction]}</span>
      </div>
      <h3 className="text-[18px] font-bold leading-snug text-fg">{i.title}</h3>

      <div className="mt-3 space-y-3 text-[15px] leading-[1.75] text-fg">
        <p>{i.whatHappened}</p>
        {i.why && (
          <div>
            <Label>왜 이런 일이</Label>
            <p className="text-fg-muted">{i.why}</p>
          </div>
        )}
      </div>

      <div className="mt-4 rounded-lg bg-surface-2 p-4">
        <Label>So what — 내 계좌에 주는 의미</Label>
        <p className="text-[15px] font-medium leading-relaxed text-fg">{i.soWhat.market}</p>
        {(i.soWhat.sectors.length > 0 || i.soWhat.stocks.length > 0) && (
          <ul className="mt-3 space-y-1.5">
            {i.soWhat.sectors.map((s) => (
              <li key={`s-${s.name}`} className="flex gap-2 text-[13.5px] leading-relaxed">
                <span className={cn("shrink-0 rounded border px-1.5 text-[12px] font-semibold", dirCls(s.direction))}>
                  {dirMark(s.direction)} {s.name}
                </span>
                <span className="text-fg-muted">{s.why}</span>
              </li>
            ))}
            {i.soWhat.stocks.map((s) => (
              <li key={`t-${s.ticker}`} className="flex gap-2 text-[13.5px] leading-relaxed">
                <Link href={`/pb/${s.ticker}/`} className={cn("shrink-0 rounded border bg-surface px-1.5 text-[12px] font-semibold hover:underline", dirCls(s.direction))}>
                  {dirMark(s.direction)} {s.name}
                </Link>
                <span className="text-fg-muted">{s.why}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {(i.action.holders || i.action.newMoney || i.action.watchers) && (
        <div className="mt-4">
          <Label>어떻게 대응할까</Label>
          <div className="grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-3">
            {(
              [
                ["보유 중이라면", i.action.holders],
                ["새로 들어간다면", i.action.newMoney],
                ["지켜보는 중이라면", i.action.watchers],
              ] as const
            ).map(([t, v]) =>
              v ? (
                <div key={t} className="bg-surface p-3">
                  <p className="text-[12px] font-semibold text-fg">{t}</p>
                  <p className="mt-1 text-[13.5px] leading-relaxed text-fg-muted">{v}</p>
                </div>
              ) : null,
            )}
          </div>
        </div>
      )}

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {i.counterView && (
          <div>
            <Label>이 판단이 틀린다면</Label>
            <p className="text-[13.5px] leading-relaxed text-fg-muted">{i.counterView}</p>
          </div>
        )}
        {i.watch.length > 0 && (
          <div>
            <Label>다음에 확인할 것</Label>
            <ul className="space-y-1 text-[13.5px] leading-relaxed text-fg-muted">
              {i.watch.map((w) => (
                <li key={w} className="flex gap-1.5">
                  <span aria-hidden>→</span>
                  {w}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </article>
  );
}

export function NoteView({ note, marketBlock, extra }: { note: MorningNote; marketBlock?: React.ReactNode; extra?: React.ReactNode }) {
  const st = STANCE[note.marketCall.stance] ?? STANCE.neutral;
  const toc = [
    ["call", "오늘의 결론"],
    ["issues", "핵심 이슈"],
    ["strategy", "전략"],
    ...(note.ideas.length ? [["ideas", "아이디어"]] : []),
    ["risks", "리스크·일정"],
    ...(note.review.length ? [["review", "어제 복기"]] : []),
  ] as [string, string][];

  return (
    <div className="space-y-12">
      {/* 결론 */}
      <section id="call" className="scroll-mt-28">
        <div className="rounded-xl border border-line-strong p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-3">
            <span className={cn("inline-flex items-baseline gap-2 rounded-lg px-3.5 py-2", st.cls)}>
              <span className="text-[12.5px] font-semibold opacity-80">오늘 시장 판단</span>
              <span className="text-[22px] font-extrabold leading-none tracking-tight">{st.label}</span>
            </span>
            <span className="text-[12.5px] font-medium text-fg-subtle">{CONF[note.marketCall.confidence]}</span>
          </div>
          <p className="mt-3.5 text-[19px] font-bold leading-snug text-fg">{note.marketCall.headline}</p>
          {(note.strategy.overweight.length > 0 || note.strategy.underweight.length > 0) && (
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-[13.5px]">
              {(
                [
                  ["비중확대", note.strategy.overweight, "bg-up text-white", "▲"],
                  ["비중축소", note.strategy.underweight, "bg-down text-white", "▼"],
                ] as const
              ).map(([label, list, cls, icon]) =>
                list.length ? (
                  <span key={label} className="inline-flex flex-wrap items-center gap-1.5">
                    <span className={cn("rounded-md px-2 py-0.5 text-[12px] font-bold", cls)}>
                      <span aria-hidden className="mr-0.5 text-[9px]">{icon}</span>
                      {label}
                    </span>
                    <b className="font-semibold text-fg">{list.map((x) => x.sector).join(" · ")}</b>
                  </span>
                ) : null,
              )}
            </div>
          )}
          <p className="mt-2.5 text-[15px] leading-[1.75] text-fg-muted">{note.marketCall.summary}</p>
          {note.marketCall.kospiBias && (
            <div className="mt-4 border-l-2 border-fg pl-3">
              <Label>코스피, 이렇게 봅니다</Label>
              <p className="text-[14.5px] leading-relaxed text-fg">{note.marketCall.kospiBias}</p>
            </div>
          )}
          {note.marketCall.keyLevels.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-1.5">
              <span className="text-[12px] font-semibold text-fg-subtle">판단이 바뀌는 선</span>
              {note.marketCall.keyLevels.map((k) => (
                <span key={k} className="num rounded-full border border-line px-2.5 py-0.5 text-[12.5px] text-fg">
                  {k}
                </span>
              ))}
            </div>
          )}
        </div>
        <nav aria-label="노트 목차" className="mt-4 flex flex-wrap gap-1.5">
          {toc.map(([id, t]) => (
            <a key={id} href={`#${id}`} className="rounded-full bg-surface-2 px-3 py-1 text-[12.5px] font-medium text-fg-muted hover:text-fg">
              {t}
            </a>
          ))}
        </nav>
      </section>

      {marketBlock}

      {/* 이슈 */}
      <section>
        <H2 id="issues" aside={<span className="text-[12px] text-fg-subtle">파급력 순</span>}>
          오늘의 핵심 이슈
        </H2>
        <div className="space-y-7">
          {note.issues.map((i, k) => (
            <Issue key={i.id} i={i} n={k + 1} />
          ))}
        </div>
      </section>

      {/* 전략 */}
      <section>
        <H2 id="strategy">오늘의 포트폴리오 전략</H2>
        {note.strategy.summary && <p className="text-[15.5px] font-medium leading-[1.75] text-fg">{note.strategy.summary}</p>}
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {(
            [
              ["비중확대", note.strategy.overweight, "text-up"],
              ["비중축소", note.strategy.underweight, "text-down"],
            ] as const
          ).map(([t, list, cls]) =>
            list.length ? (
              <div key={t} className="rounded-lg border border-line p-4">
                <p className={cn("text-[13px] font-bold", cls)}>{t}</p>
                <ul className="mt-2 space-y-2">
                  {list.map((x) => (
                    <li key={x.sector} className="text-[13.5px] leading-relaxed">
                      <span className="font-semibold text-fg">{x.sector}</span>
                      <span className="text-fg-muted"> — {x.why}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null,
          )}
        </div>
        {note.strategy.cash && (
          <p className="mt-4 text-[14px] leading-relaxed text-fg-muted">
            <span className="font-semibold text-fg">현금·채권 </span>
            {note.strategy.cash}
          </p>
        )}
        {note.strategy.tactics.length > 0 && (
          <div className="mt-4">
            <Label>오늘 장 실전 대응</Label>
            <ol className="space-y-1.5">
              {note.strategy.tactics.map((t, k) => (
                <li key={t} className="flex gap-2 text-[14px] leading-relaxed text-fg">
                  <span className="num shrink-0 font-bold text-fg-subtle">{k + 1}</span>
                  {t}
                </li>
              ))}
            </ol>
          </div>
        )}
      </section>

      {/* 아이디어 */}
      {note.ideas.length > 0 && (
        <section>
          <H2 id="ideas" aside={<span className="text-[12px] text-fg-subtle">조건이 확인될 때의 관점</span>}>
            PB 아이디어
          </H2>
          <div className="grid gap-3 sm:grid-cols-2">
            {note.ideas.map((x) => (
              <Link key={x.ticker} href={`/pb/${x.ticker}/`} className="group rounded-lg border border-line p-4 hover:border-fg-subtle">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-[16px] font-bold text-fg group-hover:underline">{x.name}</p>
                  <span className="shrink-0 text-[12px] text-fg-subtle">
                    {x.style} · {x.horizon}
                  </span>
                </div>
                <p className="mt-2 text-[13.5px] leading-relaxed text-fg">{x.thesis}</p>
                <p className="mt-2 text-[13px] leading-relaxed text-fg-muted">
                  <span className="font-semibold text-fg">접근 조건 </span>
                  {x.condition}
                </p>
                <p className="mt-1 text-[13px] leading-relaxed text-fg-muted">
                  <span className="font-semibold text-fg">틀리는 경우 </span>
                  {x.risk}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 리스크·일정 */}
      <section>
        <H2 id="risks">리스크와 일정</H2>
        {note.risks.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-[13.5px]">
              <thead>
                <tr className="border-b border-line text-[12px] text-fg-subtle">
                  <th className="py-2 pr-3 font-semibold">리스크</th>
                  <th className="py-2 pr-3 font-semibold">현실화 신호</th>
                  <th className="py-2 font-semibold">그때의 대응</th>
                </tr>
              </thead>
              <tbody>
                {note.risks.map((r) => (
                  <tr key={r.risk} className="border-b border-line align-top">
                    <td className="py-2.5 pr-3 font-medium text-fg">{r.risk}</td>
                    <td className="py-2.5 pr-3 text-fg-muted">{r.trigger}</td>
                    <td className="py-2.5 text-fg-muted">{r.response}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {note.calendar.length > 0 && (
          <div className="mt-6">
            <Label>
              챙겨 볼 일정 ·{" "}
              <Link href="/calendar/" className="underline">
                전체 경제 일정
              </Link>
            </Label>
            <ul className="divide-y divide-line">
              {note.calendar.map((c) => (
                <li key={`${c.when}-${c.event}`} className="flex gap-3 py-2 text-[13.5px]">
                  <span className="num w-20 shrink-0 font-semibold text-fg">{c.when}</span>
                  <span>
                    <span className="font-medium text-fg">{c.event}</span>
                    <span className="text-fg-muted"> — {c.why}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* 복기 */}
      {note.review.length > 0 && (
        <section>
          <H2 id="review">어제 판단 복기</H2>
          <ul className="space-y-3">
            {note.review.map((r) => (
              <li key={r.call} className="rounded-lg border border-line p-3.5">
                <div className="flex items-start gap-2">
                  <span
                    className={cn(
                      "shrink-0 rounded px-1.5 py-0.5 text-[11.5px] font-bold",
                      r.verdict === "적중" ? "bg-up-soft text-up" : r.verdict === "빗나감" ? "bg-down-soft text-down" : "bg-surface-2 text-fg-muted",
                    )}
                  >
                    {r.verdict}
                  </span>
                  <p className="text-[14px] font-medium leading-snug text-fg">{r.call}</p>
                </div>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-fg-muted">{r.outcome}</p>
                {r.lesson && <p className="mt-1 text-[13px] leading-relaxed text-fg">→ {r.lesson}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {extra}

      {note.closing && (
        <section className="rounded-xl bg-fg px-5 py-5 text-bg sm:px-6">
          <p className="text-[12px] font-semibold opacity-70">오늘 꼭 기억할 것</p>
          <p className="mt-1.5 text-[16px] font-semibold leading-relaxed">{note.closing}</p>
        </section>
      )}
    </div>
  );
}
