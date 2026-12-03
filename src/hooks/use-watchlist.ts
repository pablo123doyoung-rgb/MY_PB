"use client";

import { useCallback, useSyncExternalStore } from "react";
import type { WatchlistGroup, WatchlistState } from "@/lib/types";

/**
 * 관심종목 — 브라우저 Local Storage에 저장 (회원가입 불필요).
 * 추후 로그인 도입 시 이 훅 내부만 Supabase 동기화로 교체하면 됩니다.
 */
const KEY = "mypb:watchlist:v1";

const DEFAULT_STATE: WatchlistState = {
  version: 1,
  groups: [
    { id: "default", name: "기본", tickers: ["005930", "000660", "NVDA"] },
    { id: "us-tech", name: "미국 빅테크", tickers: ["AAPL", "MSFT"] },
  ],
  activeGroupId: "default",
};

let cache: WatchlistState | null = null;
const listeners = new Set<() => void>();

function read(): WatchlistState {
  if (cache) return cache;
  if (typeof window === "undefined") return DEFAULT_STATE;
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as WatchlistState) : null;
    cache = parsed?.version === 1 && Array.isArray(parsed.groups) && parsed.groups.length ? parsed : DEFAULT_STATE;
  } catch {
    cache = DEFAULT_STATE;
  }
  return cache;
}

function write(next: WatchlistState) {
  cache = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* 저장 공간 부족·비공개 모드 등 — 메모리 상태만 유지 */
  }
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      cb();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

export function useWatchlist() {
  const state = useSyncExternalStore(subscribe, read, () => DEFAULT_STATE);

  const allTickers = Array.from(new Set(state.groups.flatMap((g) => g.tickers)));
  const has = useCallback((t: string) => state.groups.some((g) => g.tickers.includes(t)), [state]);

  const update = (fn: (s: WatchlistState) => WatchlistState) => write(fn(read()));

  return {
    state,
    groups: state.groups,
    activeGroup: state.groups.find((g) => g.id === state.activeGroupId) ?? state.groups[0],
    allTickers,
    has,
    add: (ticker: string, groupId?: string) =>
      update((s) => ({
        ...s,
        groups: s.groups.map((g) =>
          g.id === (groupId ?? s.activeGroupId) && !g.tickers.includes(ticker) ? { ...g, tickers: [...g.tickers, ticker] } : g,
        ),
      })),
    remove: (ticker: string, groupId?: string) =>
      update((s) => ({
        ...s,
        groups: s.groups.map((g) => (!groupId || g.id === groupId ? { ...g, tickers: g.tickers.filter((t) => t !== ticker) } : g)),
      })),
    toggle: (ticker: string) => {
      const s = read();
      const inAny = s.groups.some((g) => g.tickers.includes(ticker));
      update((st) => ({
        ...st,
        groups: st.groups.map((g) =>
          inAny ? { ...g, tickers: g.tickers.filter((t) => t !== ticker) } : g.id === st.activeGroupId ? { ...g, tickers: [...g.tickers, ticker] } : g,
        ),
      }));
      return !inAny;
    },
    setActive: (id: string) => update((s) => ({ ...s, activeGroupId: id })),
    addGroup: (name: string) => {
      const g: WatchlistGroup = { id: `g-${Date.now().toString(36)}`, name: name.trim() || "새 그룹", tickers: [] };
      update((s) => ({ ...s, groups: [...s.groups, g], activeGroupId: g.id }));
      return g.id;
    },
    renameGroup: (id: string, name: string) =>
      update((s) => ({ ...s, groups: s.groups.map((g) => (g.id === id ? { ...g, name: name.trim() || g.name } : g)) })),
    removeGroup: (id: string) =>
      update((s) => {
        const groups = s.groups.filter((g) => g.id !== id);
        if (!groups.length) return DEFAULT_STATE;
        return { ...s, groups, activeGroupId: s.activeGroupId === id ? groups[0].id : s.activeGroupId };
      }),
    moveTicker: (ticker: string, from: string, to: string) =>
      update((s) => ({
        ...s,
        groups: s.groups.map((g) =>
          g.id === from ? { ...g, tickers: g.tickers.filter((t) => t !== ticker) } : g.id === to && !g.tickers.includes(ticker) ? { ...g, tickers: [...g.tickers, ticker] } : g,
        ),
      })),
  };
}
