"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, RotateCw } from "lucide-react";
import { cn } from "@/lib/utils";

export interface PodcastData {
  date: string;
  title: string;
  url: string;
  durationSec: number;
  lines: { speaker: string; text: string }[];
}

const SPEEDS = [1, 1.25, 1.5, 1.75];
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const KST = "Asia/Seoul";
const todayKst = () => new Date().toLocaleDateString("sv-SE", { timeZone: KST });
/** 2026-12-05 → 12월 5일(토) */
const shortDate = (d: string) => {
  const t = new Date(`${d}T00:00:00+09:00`);
  const md = t.toLocaleDateString("ko-KR", { timeZone: KST, month: "long", day: "numeric" });
  const wd = t.toLocaleDateString("ko-KR", { timeZone: KST, weekday: "short" });
  return `${md}(${wd})`;
};
const posKey = (d: string) => `mypb-podcast-pos-${d}`;

/** 모닝 브리핑 팟캐스트 플레이어 — 홈·모닝 노트 맨 위 */
export function PodcastPlayer({ p, compact = false }: { p: PodcastData; compact?: boolean }) {
  const audio = useRef<HTMLAudioElement>(null);
  const lastSaved = useRef(0);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [t, setT] = useState(0);
  const [dur, setDur] = useState(p.durationSec);
  const [speed, setSpeed] = useState(1);
  const [showScript, setShowScript] = useState(false);
  const [failed, setFailed] = useState(false);
  const [isToday, setIsToday] = useState(true);

  useEffect(() => {
    setIsToday(p.date === todayKst());
    try {
      const v = Number(localStorage.getItem("mypb-podcast-speed"));
      if (SPEEDS.includes(v)) setSpeed(v);
    } catch {}
  }, [p.date]);
  useEffect(() => {
    if (audio.current) audio.current.playbackRate = speed;
  }, [speed]);

  // 잠금 화면·이어폰 버튼으로도 조작할 수 있게 (지원하는 브라우저만)
  useEffect(() => {
    if (!playing || typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: p.title,
        artist: "MY PB 모닝 브리핑",
        album: shortDate(p.date),
        artwork: [{ src: "/og.png", sizes: "1200x630", type: "image/png" }],
      });
      const a = () => audio.current;
      navigator.mediaSession.setActionHandler("play", () => void a()?.play());
      navigator.mediaSession.setActionHandler("pause", () => a()?.pause());
      navigator.mediaSession.setActionHandler("seekbackward", () => skip(-15));
      navigator.mediaSession.setActionHandler("seekforward", () => skip(15));
      navigator.mediaSession.setActionHandler("seekto", (d) => {
        const el = a();
        if (el && d.seekTime != null) el.currentTime = d.seekTime;
      });
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, p.title, p.date]);

  const savePos = (sec: number, force = false) => {
    if (!force && Math.abs(sec - lastSaved.current) < 5) return;
    lastSaved.current = sec;
    try {
      if (sec < 10) localStorage.removeItem(posKey(p.date));
      else localStorage.setItem(posKey(p.date), String(Math.floor(sec)));
    } catch {}
  };

  const toggle = () => {
    const a = audio.current;
    if (!a) return;
    if (failed) {
      setFailed(false);
      a.load();
    }
    if (a.paused) void a.play().catch(() => setFailed(true));
    else a.pause();
  };
  const skip = (d: number) => {
    const a = audio.current;
    if (a) a.currentTime = Math.max(0, Math.min(a.duration || dur, a.currentTime + d));
  };
  const restart = () => {
    const a = audio.current;
    if (!a) return;
    a.currentTime = 0;
    savePos(0, true);
    void a.play().catch(() => setFailed(true));
  };
  const cycleSpeed = () => {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
    setSpeed(next);
    try {
      localStorage.setItem("mypb-podcast-speed", String(next));
    } catch {}
  };
  const pct = dur ? Math.min(100, (t / dur) * 100) : 0;
  const resumable = !started && t > 0;

  const btn = "grid size-9 place-items-center rounded-full text-navy-muted transition-colors hover:bg-white/10 hover:text-navy-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50";

  return (
    <section aria-label="모닝 브리핑 듣기" className={cn("rounded-xl bg-navy text-navy-fg", compact ? "p-4" : "p-4 sm:p-5")}>
      <audio
        ref={audio}
        src={p.url}
        preload="metadata"
        onPlay={() => {
          setPlaying(true);
          setStarted(true);
          setFailed(false);
        }}
        onPause={(e) => {
          setPlaying(false);
          savePos(e.currentTarget.currentTime, true);
        }}
        onTimeUpdate={(e) => {
          setT(e.currentTarget.currentTime);
          savePos(e.currentTarget.currentTime);
        }}
        onLoadedMetadata={(e) => {
          const a = e.currentTarget;
          const d = Number.isFinite(a.duration) ? a.duration : dur;
          setDur(d);
          a.playbackRate = speed;
          // 지난번에 듣다 만 곳에서 이어 듣기 (거의 끝까지 들었으면 처음부터)
          try {
            const saved = Number(localStorage.getItem(posKey(p.date)));
            if (saved > 10 && saved < d - 20) {
              a.currentTime = saved;
              setT(saved);
            }
          } catch {}
        }}
        onEnded={() => {
          setPlaying(false);
          savePos(0, true);
        }}
        onError={() => {
          setPlaying(false);
          setFailed(true);
        }}
      />
      <div className="flex items-center gap-3.5 sm:gap-4">
        <button
          onClick={toggle}
          aria-label={playing ? "일시정지" : resumable ? `${mmss(t)}부터 이어 듣기` : "재생"}
          className="grid size-12 shrink-0 place-items-center rounded-full bg-white text-navy transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 sm:size-14"
        >
          {playing ? <Pause className="size-5 fill-current sm:size-6" /> : <Play className="ml-0.5 size-5 fill-current sm:size-6" />}
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-semibold text-navy-muted">
            {isToday ? "오늘의 모닝 브리핑" : `${shortDate(p.date)} 모닝 브리핑`} · 알파 매니저·베타 매니저
          </p>
          <p className="truncate text-[15.5px] font-bold sm:text-[17px]">{p.title}</p>
          <div className="relative mt-2.5 h-4">
            <div className="pointer-events-none absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-white/15">
              <div className="h-full rounded-full bg-white" style={{ width: `${pct}%` }} />
            </div>
            <input
              type="range"
              min={0}
              max={Math.max(1, Math.round(dur))}
              step={1}
              value={Math.round(t)}
              aria-label="재생 위치"
              aria-valuetext={`${mmss(t)} / ${mmss(dur)}`}
              onChange={(e) => {
                const v = Number(e.currentTarget.value);
                setT(v);
                if (audio.current) audio.current.currentTime = v;
              }}
              className="podcast-range absolute inset-0 h-4 w-full cursor-pointer appearance-none bg-transparent"
            />
          </div>
        </div>
      </div>
      <div className="mt-1 flex items-center justify-between gap-2 pl-[3.875rem] text-[12px] text-navy-muted sm:pl-[4.5rem]">
        <span className="num flex min-w-0 items-center gap-2">
          <span>
            {mmss(t)} / {mmss(dur)}
          </span>
          {resumable && (
            <button onClick={restart} className="truncate rounded px-1 font-semibold text-navy-fg/80 underline-offset-2 hover:underline">
              처음부터
            </button>
          )}
        </span>
        <span className="flex shrink-0 items-center">
          <button onClick={() => skip(-15)} aria-label="15초 뒤로" className={btn}>
            <RotateCcw className="size-4" />
          </button>
          <button onClick={() => skip(15)} aria-label="15초 앞으로" className={btn}>
            <RotateCw className="size-4" />
          </button>
          <button onClick={cycleSpeed} aria-label={`재생 속도 ${speed}배`} className={cn(btn, "num w-11 text-[12.5px] font-semibold")}>
            {speed}x
          </button>
          <button
            onClick={() => setShowScript((v) => !v)}
            aria-expanded={showScript}
            className="h-9 rounded-full px-2.5 text-[12.5px] font-semibold text-navy-muted transition-colors hover:bg-white/10 hover:text-navy-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
          >
            {showScript ? "대본 닫기" : "대본"}
          </button>
        </span>
      </div>
      {failed && (
        <p role="alert" className="mt-2 text-[12.5px] text-[#ffb3c0]">
          음성을 불러오지 못했어요. 재생 버튼을 다시 누르면 다시 시도합니다.
        </p>
      )}
      {showScript && (
        <ol className="mt-4 max-h-[420px] space-y-2.5 overflow-y-auto rounded-lg bg-white/5 p-3.5 text-[13.5px] leading-relaxed">
          {p.lines.map((l, i) => (
            <li key={i} className="flex gap-2.5">
              <span className={cn("w-9 shrink-0 font-bold", l.speaker === "알파" || l.speaker === "지훈" ? "text-[#9cc4ff]" : "text-[#ffb3c0]")}>{l.speaker}</span>
              <span className="text-navy-fg/90">{l.text}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
