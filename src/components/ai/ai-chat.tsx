"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowUp, RotateCcw, X } from "lucide-react";
import type { ChatContext, ChatMessage } from "@/lib/types";
import { aiService } from "@/lib/services";
import { CONSULT_TOPICS, SUGGESTED_QUESTIONS } from "@/lib/mock/ai";
import { cn, fmtTime } from "@/lib/utils";
import { RichText } from "@/components/common/rich-text";
import { Disclaimer, StockChip } from "@/components/common/primitives";
import { Button } from "@/components/ui/button";

const CTX_LABEL: Record<ChatContext["type"], string> = { stock: "종목", briefing: "브리핑", news: "뉴스", idea: "투자 아이디어", general: "주제" };

/** 예시 응답을 타이핑하듯 보여줌 (LLM 스트리밍 UX 시뮬레이션) */
function useTypewriter(text: string, active: boolean) {
  const [n, setN] = useState(active ? 0 : text.length);
  useEffect(() => {
    if (!active) return setN(text.length);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setN(text.length);
    setN(0);
    const id = setInterval(() => setN((x) => (x >= text.length ? (clearInterval(id), x) : x + 6)), 16);
    return () => clearInterval(id);
  }, [text, active]);
  return { shown: text.slice(0, n), done: n >= text.length };
}

function AssistantBubble({ m, animate, onDone }: { m: ChatMessage; animate: boolean; onDone?: () => void }) {
  const { shown, done } = useTypewriter(m.content, animate);
  useEffect(() => {
    if (done) onDone?.();
  }, [done, onDone]);
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-[4px] bg-fg text-[10px] font-bold text-bg" aria-hidden>
        PB
      </span>
      <div className="min-w-0 flex-1">
        <div className={cn(!done && "typing-caret")}>
          <RichText text={shown} />
        </div>
        {done && (
          <div className="mt-3 space-y-2">
            {m.relatedTickers && m.relatedTickers.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-2xs text-fg-subtle">관련 종목</span>
                {m.relatedTickers.map((t) => (
                  <StockChip key={t} ticker={t} />
                ))}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line pt-2 text-2xs text-fg-subtle">
              {m.isDemo && <span className="rounded-sm bg-warn-soft px-1 text-warn">예시 응답 · LLM 미연동</span>}
              <span className="num">{fmtTime(m.createdAt)}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function AIChat() {
  const params = useSearchParams();
  const router = useRouter();
  const [ctx, setCtx] = useState<ChatContext | undefined>();
  const [msgs, setMsgs] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [animId, setAnimId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const initRef = useRef(false);

  const send = async (text: string, context = ctx) => {
    const q = text.trim();
    if (!q || busy) return;
    const user: ChatMessage = { id: `u-${Date.now()}`, role: "user", content: q, createdAt: new Date().toISOString(), context };
    setMsgs((m) => [...m, user]);
    setInput("");
    setBusy(true);
    try {
      const a = await aiService.ask([...msgs, user], q, context);
      setAnimId(a.id);
      setMsgs((m) => [...m, a]);
    } catch (e) {
      setMsgs((m) => [
        ...m,
        { id: `e-${Date.now()}`, role: "assistant", content: `응답을 받지 못했습니다. ${(e as Error).message}\n\n잠시 후 다시 질문해 주세요.`, createdAt: new Date().toISOString() },
      ]);
    } finally {
      setBusy(false);
    }
  };

  // URL로 전달된 맥락·질문 처리
  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;
    const t = params.get("ctx") as ChatContext["type"] | null;
    const context = t ? { type: t, id: params.get("id") ?? "", label: params.get("label") ?? "" } : undefined;
    if (context) setCtx(context);
    const q = params.get("q");
    if (q) send(q, context);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs, busy]);

  const reset = () => {
    setMsgs([]);
    setCtx(undefined);
    router.replace("/ai-pb/");
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside className="order-2 space-y-5 lg:order-1" aria-label="상담 분야">
        <div>
          <p className="mb-2 text-xs font-semibold text-fg">상담 분야</p>
          <ul className="grid grid-cols-2 gap-1 lg:grid-cols-1">
            {CONSULT_TOPICS.map((t) => (
              <li key={t.id}>
                <button onClick={() => send(t.prompt)} className="w-full rounded-md px-2.5 py-2 text-left text-[13px] text-fg-muted hover:bg-surface-2 hover:text-fg" title={t.prompt}>
                  {t.label}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <Disclaimer />
      </aside>

      <section className="order-1 flex min-h-[calc(100vh-220px)] flex-col rounded-lg border border-line bg-surface lg:order-2" aria-label="AI PB 대화">
        <header className="flex items-center gap-2 border-b border-line px-4 py-3">
          <p className="text-sm font-semibold text-fg">AI Personal PB</p>
          {ctx && (
            <span className="inline-flex max-w-[60%] items-center gap-1 rounded-sm bg-accent-soft px-2 py-0.5 text-xs text-accent">
              <span className="shrink-0 font-medium">{CTX_LABEL[ctx.type]} 맥락</span>
              <span className="truncate">{ctx.label}</span>
              <button onClick={() => setCtx(undefined)} aria-label="맥락 해제" className="ml-0.5">
                <X className="size-3" />
              </button>
            </span>
          )}
          {msgs.length > 0 && (
            <Button variant="ghost" size="sm" className="ml-auto" onClick={reset}>
              <RotateCcw /> 새 대화
            </Button>
          )}
        </header>

        <div className="flex-1 overflow-y-auto px-4 py-6 md:px-8" aria-live="polite">
          {msgs.length === 0 ? (
            <div className="mx-auto max-w-xl py-6">
              <p className="text-[26px] font-bold leading-tight tracking-[-0.025em] text-fg">무엇이든 물어보세요.</p>
              <p className="mt-2 text-[14px] leading-relaxed text-fg-muted">
                시장에서 무슨 일이 있었고, 왜 일어났으며, 투자자에게 어떤 의미인지, 그리고 앞으로 무엇을 지켜봐야 하는지. 실제 PB와 대화하듯 설명해 드립니다.
              </p>
              {ctx && (
                <p className="mt-3 rounded-md bg-surface-2 p-3 text-[13px] text-fg-muted">
                  <span className="font-medium text-fg">‘{ctx.label}’</span> {CTX_LABEL[ctx.type]}을(를) 맥락으로 질문할 수 있습니다.
                </p>
              )}
              <p className="mb-2 mt-6 text-xs font-semibold text-fg-subtle">추천 질문</p>
              <ul className="divide-y divide-line border-y border-line">
                {SUGGESTED_QUESTIONS.map((q) => (
                  <li key={q}>
                    <button onClick={() => send(q)} className="w-full py-2.5 text-left text-[14px] text-fg hover:text-accent">
                      {q}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl space-y-7">
              {msgs.map((m) =>
                m.role === "user" ? (
                  <div key={m.id} className="flex justify-end">
                    <p className="max-w-[85%] whitespace-pre-wrap rounded-lg bg-navy px-3.5 py-2.5 text-[14px] leading-relaxed text-navy-fg dark:bg-surface-3">{m.content}</p>
                  </div>
                ) : (
                  <AssistantBubble key={m.id} m={m} animate={m.id === animId} onDone={m.id === animId ? () => setAnimId(null) : undefined} />
                ),
              )}
              {busy && (
                <div className="flex items-center gap-3" role="status">
                  <span className="flex size-7 items-center justify-center rounded-[4px] bg-fg text-[10px] font-bold text-bg">PB</span>
                  <span className="flex gap-1">
                    {[0, 1, 2].map((i) => (
                      <span key={i} className="size-1.5 animate-pulse rounded-full bg-fg-subtle" style={{ animationDelay: `${i * 150}ms` }} />
                    ))}
                  </span>
                  <span className="text-xs text-fg-subtle">시장 데이터와 뉴스를 살펴보는 중…</span>
                </div>
              )}
              <div ref={endRef} />
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
          className="border-t border-line p-3 md:p-4"
        >
          <div className="relative mx-auto max-w-3xl">
            <label htmlFor="pb-input" className="sr-only">
              질문 입력
            </label>
            <textarea
              id="pb-input"
              ref={taRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  send(input);
                }
              }}
              rows={2}
              placeholder={ctx ? `${ctx.label}에 대해 질문하세요` : "예: 금리 인하가 국내 증시에 어떤 영향을 미치나요?"}
              className="w-full resize-none rounded-lg border border-line-strong bg-surface p-3 pr-14 text-[14px] placeholder:text-fg-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
            <button type="submit" disabled={!input.trim() || busy} className="absolute bottom-3.5 right-2.5 inline-flex size-9 items-center justify-center rounded-md bg-accent text-accent-fg disabled:opacity-40" aria-label="질문 보내기">
              <ArrowUp className="size-4" />
            </button>
          </div>
          <p className="mx-auto mt-1.5 max-w-3xl text-[10.5px] text-fg-subtle">Enter 전송 · Shift+Enter 줄바꿈 · 현재는 예시 응답으로 동작하며, 개인별 구체적인 매수·매도 권고는 제공하지 않습니다.</p>
        </form>
      </section>
    </div>
  );
}
