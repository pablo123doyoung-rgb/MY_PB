import type { Confidence, Stance } from "@/lib/types";
import { cn, STANCE_LABEL, STANCE_ORDER } from "@/lib/utils";

const SHORT: Record<Stance, string> = {
  very_negative: "매우 부정",
  negative: "부정",
  neutral: "중립",
  positive: "긍정",
  very_positive: "매우 긍정",
};

const CONF_LABEL: Record<Confidence, string> = { high: "높음", medium: "보통", low: "낮음" };

/**
 * AI 투자 스탠스 5단계 스케일 — MY PB의 시그니처 요소.
 * 상승/하락 색(빨강/파랑)과 혼동되지 않도록 잉크(네이비) 단색으로 위치만 표시합니다.
 */
export function StanceScale({ stance, confidence, className, size = "md" }: { stance: Stance; confidence?: Confidence; className?: string; size?: "md" | "lg" }) {
  const idx = STANCE_ORDER.indexOf(stance);
  return (
    <div className={cn("w-full", className)} role="img" aria-label={`AI 스탠스: ${STANCE_LABEL[stance]}`}>
      <div className="flex items-end justify-between gap-3">
        <p className={cn("font-bold tracking-[-0.02em] text-fg", size === "lg" ? "text-[28px] leading-none" : "text-xl leading-none")}>{STANCE_LABEL[stance]}</p>
        {confidence && (
          <p className="text-2xs text-fg-subtle">
            분석 확신도 <span className="font-medium text-fg-muted">{CONF_LABEL[confidence]}</span>
          </p>
        )}
      </div>
      <div className="mt-3 grid grid-cols-5 gap-[3px]">
        {STANCE_ORDER.map((s, i) => (
          <div key={s} className="relative">
            <div
              className={cn(
                "h-2 rounded-[1px]",
                i === idx ? "bg-fg" : i < idx ? "bg-line-strong" : "bg-surface-3",
                i === 0 && "rounded-l-sm",
                i === 4 && "rounded-r-sm",
              )}
            />
          </div>
        ))}
      </div>
      <div className="mt-1.5 grid grid-cols-5 gap-[3px] text-center text-[10.5px]">
        {STANCE_ORDER.map((s, i) => (
          <span key={s} className={cn(i === idx ? "font-semibold text-fg" : "text-fg-subtle")}>
            {SHORT[s]}
          </span>
        ))}
      </div>
    </div>
  );
}

/** 목록용 소형 스탠스 표기 */
export function StancePill({ stance, className }: { stance: Stance | null | undefined; className?: string }) {
  if (!stance) return <span className={cn("text-2xs text-fg-subtle", className)}>분석 없음</span>;
  const idx = STANCE_ORDER.indexOf(stance);
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium text-fg", className)} title={`AI 스탠스: ${STANCE_LABEL[stance]}`}>
      <span className="inline-flex gap-[2px]" aria-hidden>
        {STANCE_ORDER.map((s, i) => (
          <span key={s} className={cn("h-2 w-[5px] rounded-[1px]", i === idx ? "bg-fg" : "bg-line-strong/70")} />
        ))}
      </span>
      {STANCE_LABEL[stance]}
    </span>
  );
}

/** What happened / Why / So what / What's next */
export function FourQuestions({
  data,
  className,
  compact,
}: {
  data: { whatHappened: string; why: string; soWhat: string; whatsNext: string };
  className?: string;
  compact?: boolean;
}) {
  const items = [
    { en: "What happened?", ko: "무슨 일이 있었나", text: data.whatHappened },
    { en: "Why?", ko: "왜 일어났나", text: data.why },
    { en: "So what?", ko: "투자자에게 어떤 의미인가", text: data.soWhat },
    { en: "What's next?", ko: "무엇을 지켜봐야 하나", text: data.whatsNext },
  ];
  return (
    <ol className={cn("grid gap-px overflow-hidden rounded-md border border-line bg-line", compact ? "sm:grid-cols-2" : "md:grid-cols-2 xl:grid-cols-4", className)}>
      {items.map((it, i) => (
        <li key={it.en} className="bg-surface p-4">
          <p className="flex items-baseline gap-2">
            <span className="num text-xs font-semibold text-accent">{i + 1}</span>
            <span className="text-[13px] font-semibold text-fg">{it.en}</span>
            <span className="text-2xs text-fg-subtle">{it.ko}</span>
          </p>
          <p className="mt-2 text-[13.5px] leading-[1.7] text-fg-muted">{it.text}</p>
        </li>
      ))}
    </ol>
  );
}
