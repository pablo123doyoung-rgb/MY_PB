"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { KR_UNIVERSE, type UniverseStock } from "@/lib/kr-universe";

const POPULAR = ["삼성전자", "SK하이닉스", "현대차", "HD한국조선해양", "KB금융"];

/** 매일 투자의견을 내는 국내 주요 종목에서만 찾는다 (예시 데이터 종목은 검색되지 않음) */
function searchUniverse(q: string, limit: number): UniverseStock[] {
  const k = q.trim().toLowerCase();
  if (!k) return [];
  const hit = KR_UNIVERSE.filter((s) => s.name.toLowerCase().includes(k) || s.ticker.includes(k) || s.sector.toLowerCase().includes(k));
  return hit.sort((a, b) => Number(!a.name.toLowerCase().startsWith(k)) - Number(!b.name.toLowerCase().startsWith(k))).slice(0, limit);
}

/**
 * 국내외 종목 통합 검색 + 자동완성 (WAI-ARIA combobox 패턴).
 * ↑↓ 이동, Enter 이동/검색, Esc 닫기.
 */
export function GlobalSearch({ className, autoFocus, onNavigate }: { className?: string; autoFocus?: boolean; onNavigate?: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<UniverseStock[]>([]);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(-1);
  const listId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!q.trim()) {
      setResults([]);
      setLoading(false);
      return;
    }
    const r = searchUniverse(q, 8);
    setResults(r);
    setActive(r.length ? 0 : -1);
    setLoading(false);
  }, [q]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "/" && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const go = (href: string) => {
    setOpen(false);
    setQ("");
    inputRef.current?.blur();
    onNavigate?.();
    router.push(href);
  };

  const submit = () => {
    if (active >= 0 && results[active]) go(`/pb/${results[active].ticker}/`);
    else if (q.trim()) go(`/pb/?sector=${encodeURIComponent(q.trim())}`);
  };

  const showPanel = open;

  return (
    <div ref={wrapRef} className={cn("relative", className)}>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-subtle" aria-hidden />
        <input
          ref={inputRef}
          autoFocus={autoFocus}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(a + 1, results.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            } else if (e.key === "Enter") {
              e.preventDefault();
              submit();
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
          role="combobox"
          aria-expanded={showPanel}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          placeholder="종목명·종목코드 검색 (예: 삼성전자, 005930)"
          className="h-9 w-full rounded-md border border-line bg-surface-2 pl-9 pr-14 text-sm text-fg placeholder:text-fg-subtle focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20"
        />
        {q ? (
          <button onClick={() => setQ("")} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-fg-subtle hover:text-fg" aria-label="검색어 지우기">
            <X className="size-4" />
          </button>
        ) : (
          <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-line px-1.5 text-[11px] text-fg-subtle md:block">/</kbd>
        )}
      </div>

      {showPanel && (
        <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 overflow-hidden rounded-lg border border-line bg-surface shadow-lg">
          {!q.trim() ? (
            <div className="p-3">
              <p className="mb-2 text-2xs font-medium text-fg-subtle">인기 검색</p>
              <div className="flex flex-wrap gap-1.5">
                {POPULAR.map((p) => (
                  <button key={p} onClick={() => setQ(p)} className="rounded-sm border border-line px-2 py-1 text-xs text-fg-muted hover:border-accent hover:text-accent">
                    {p}
                  </button>
                ))}
              </div>
            </div>
          ) : loading && !results.length ? (
            <p className="px-4 py-5 text-center text-sm text-fg-subtle">검색 중…</p>
          ) : results.length === 0 ? (
            <div className="px-4 py-6 text-center">
              <p className="text-sm font-medium text-fg">‘{q}’와 일치하는 종목이 없습니다</p>
              <p className="mt-1 text-xs text-fg-subtle">투자의견을 내는 국내 주요 종목 126개 안에서 찾습니다. 종목명이나 종목코드(예: 005930)로 검색해 보세요.</p>
            </div>
          ) : (
            <ul id={listId} role="listbox" aria-label="종목 검색 결과" className="max-h-[360px] overflow-y-auto py-1">
              {results.map((r, i) => (
                <li
                  key={r.ticker}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    go(`/pb/${r.ticker}/`);
                  }}
                  className={cn("flex cursor-pointer items-center gap-3 px-3 py-2", i === active && "bg-surface-2")}
                >

                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-fg">{r.name}</span>
                    <span className="num block truncate text-2xs text-fg-subtle">
                      {r.ticker} · {r.sector}
                    </span>
                  </span>
                  <span className="text-2xs text-fg-subtle">투자의견 보기</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
