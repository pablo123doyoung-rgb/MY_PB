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

/** 모닝 브리핑 팟캐스트 플레이어 — 홈·모닝 노트 맨 위 */
export function PodcastPlayer({ p, compact = false }: { p: PodcastData; compact?: boolean }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const [dur, setDur] = useState(p.durationSec);
  const [speed, setSpeed] = useState(1);
  const [showScript, setShowScript] = useState(false);

  useEffect(() => {
    try {
      const v = Number(localStorage.getItem("mypb-podcast-speed"));
      if (SPEEDS.includes(v)) setSpeed(v);
    } catch {}
  }, []);
  useEffect(() => {
    if (audio.current) audio.current.playbackRate = speed;
  }, [speed]);

  const toggle = () => {
    const a = audio.current;
    if (!a) return;
    if (a.paused) void a.play();
    else a.pause();
  };
  const skip = (d: number) => {
    const a = audio.current;
    if (a) a.currentTime = Math.max(0, Math.min(a.duration || dur, a.currentTime + d));
  };
  const cycleSpeed = () => {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
    setSpeed(next);
    try {
      localStorage.setItem("mypb-podcast-speed", String(next));
    } catch {}
  };
  const pct = dur ? Math.min(100, (t / dur) * 100) : 0;

  return (
    <section aria-label="모닝 브리핑 듣기" className={cn("rounded-xl bg-navy text-navy-fg", compact ? "p-4" : "p-4 sm:p-5")}>
      <audio
        ref={audio}
        src={p.url}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => setT(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          if (Number.isFinite(e.currentTarget.duration)) setDur(e.currentTarget.duration);
          e.currentTarget.playbackRate = speed;
        }}
        onEnded={() => setPlaying(false)}
      />
      <div className="flex items-center gap-4">
        <button
          onClick={toggle}
          aria-label={playing ? "일시정지" : "재생"}
          className="grid size-12 shrink-0 place-items-center rounded-full bg-white text-navy transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 sm:size-14"
        >
          {playing ? <Pause className="size-5 fill-current sm:size-6" /> : <Play className="ml-0.5 size-5 fill-current sm:size-6" />}
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-semibold text-navy-muted">오늘의 모닝 브리핑 듣기 · 알파 매니저·베타 매니저</p>
          <p className="truncate text-[15.5px] font-bold sm:text-[17px]">{p.title}</p>
          <div
            className="group mt-2 h-1.5 cursor-pointer rounded-full bg-white/15"
            role="slider"
            aria-label="재생 위치"
            aria-valuemin={0}
            aria-valuemax={Math.round(dur)}
            aria-valuenow={Math.round(t)}
            tabIndex={0}
            onKeyDown={(e) => (e.key === "ArrowRight" ? skip(10) : e.key === "ArrowLeft" ? skip(-10) : null)}
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              const a = audio.current;
              if (a && dur) a.currentTime = ((e.clientX - r.left) / r.width) * dur;
            }}
          >
            <div className="h-full rounded-full bg-white" style={{ width: `${pct}%` }} />
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[11.5px] text-navy-muted">
            <span className="num">
              {mmss(t)} / {mmss(dur)}
            </span>
            <span className="flex items-center gap-1">
              <button onClick={() => skip(-15)} aria-label="15초 뒤로" className="rounded p-1 hover:text-navy-fg">
                <RotateCcw className="size-3.5" />
              </button>
              <button onClick={() => skip(15)} aria-label="15초 앞으로" className="rounded p-1 hover:text-navy-fg">
                <RotateCw className="size-3.5" />
              </button>
              <button onClick={cycleSpeed} aria-label="재생 속도" className="num rounded px-1.5 py-0.5 font-semibold hover:text-navy-fg">
                {speed}x
              </button>
              <button onClick={() => setShowScript((v) => !v)} aria-expanded={showScript} className="rounded px-1.5 py-0.5 font-semibold hover:text-navy-fg">
                {showScript ? "대본 닫기" : "대본"}
              </button>
            </span>
          </div>
        </div>
      </div>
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
