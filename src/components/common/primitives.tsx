import { universeByTicker } from "@/lib/kr-universe";
import Link from "next/link";
import { AlertTriangle, Database, Inbox, RotateCw } from "lucide-react";
import type { DataMeta, Impact, Importance } from "@/lib/types";
import { changeTone, cn, fmtAsOf, fmtPct, fmtSigned, IMPACT_LABEL, IMPORTANCE_LABEL } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { hasStockPage, stockName } from "@/lib/services/registry";

/* ───────── Panel: 페이지 내 정보 블록 ───────── */

export function Panel({
  title,
  en,
  actions,
  meta,
  children,
  className,
  bodyClassName,
  id,
  flush,
}: {
  title?: React.ReactNode;
  en?: string;
  actions?: React.ReactNode;
  meta?: DataMeta;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  id?: string;
  flush?: boolean;
}) {
  return (
    <section id={id} className={cn("min-w-0 rounded-lg border border-line bg-surface", className)} aria-label={typeof title === "string" ? title : undefined}>
      {(title || actions) && (
        <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-line px-4 py-3">
          <div className="flex min-w-0 items-baseline gap-2">
            {title && <h2 className="text-[15px] font-semibold text-fg">{title}</h2>}
            {en && <span className="hidden text-xs text-fg-subtle sm:inline">{en}</span>}
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={cn(!flush && "p-4", bodyClassName)}>{children}</div>
      {meta && <MetaLine meta={meta} className="border-t border-line px-4 py-2" />}
    </section>
  );
}

/* ───────── 등락 표시 ───────── */

export function Change({
  value,
  pct,
  decimals = 2,
  className,
  showArrow = true,
  unit,
}: {
  value?: number;
  pct?: number;
  decimals?: number;
  className?: string;
  showArrow?: boolean;
  unit?: "bp";
}) {
  const basis = pct ?? value ?? 0;
  const tone = changeTone(basis);
  const arrow = tone === "up" ? "▲" : tone === "down" ? "▼" : "–";
  return (
    <span className={cn("num inline-flex items-baseline gap-1", tone === "up" ? "text-up" : tone === "down" ? "text-down" : "text-flat", className)}>
      {showArrow && <span className="text-[0.7em] leading-none" aria-hidden>{arrow}</span>}
      {value !== undefined && <span>{unit === "bp" ? `${fmtSigned(value, 1)}bp` : fmtSigned(value, decimals)}</span>}
      {pct !== undefined && unit !== "bp" && <span>{value !== undefined ? `(${fmtPct(pct)})` : fmtPct(pct)}</span>}
      <span className="sr-only">{tone === "up" ? "상승" : tone === "down" ? "하락" : "보합"}</span>
    </span>
  );
}

/* ───────── 미니 차트 ───────── */

export function Sparkline({ data, tone, width = 96, height = 28, className }: { data: number[]; tone?: "up" | "down" | "flat"; width?: number; height?: number; className?: string }) {
  if (!data.length) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const pts = data.map((v, i) => [(i / (data.length - 1)) * width, height - 2 - ((v - min) / range) * (height - 4)]);
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join("");
  const t = tone ?? changeTone(data[data.length - 1] - data[0]);
  const color = t === "up" ? "var(--up)" : t === "down" ? "var(--down)" : "var(--flat)";
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className={cn("overflow-visible", className)} aria-hidden>
      <path d={d} fill="none" stroke={color} strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r={2} fill={color} />
    </svg>
  );
}

/* ───────── 메타·데모 표기 ───────── */

export function DemoBadge({ className }: { className?: string }) {
  return (
    <Badge tone="warn" className={className} title="실제 데이터가 아닌 시연용 예시 데이터입니다">
      Demo
    </Badge>
  );
}

/** 데이터 기준 시각 (출처는 내부 검증용으로만 보관하고 화면에는 표시하지 않음) */
export function MetaLine({ meta, className }: { meta: DataMeta; className?: string; compact?: boolean }) {
  return (
    <p className={cn("text-2xs text-fg-subtle", className)}>
      <time className="num" dateTime={meta.updatedAt}>
        {fmtAsOf(meta.updatedAt)}
      </time>{" "}
      기준
    </p>
  );
}

/* ───────── 상태 화면 ───────── */

export function EmptyState({
  title,
  description,
  action,
  icon = "inbox",
  className,
}: {
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  icon?: "inbox" | "data";
  className?: string;
}) {
  const Icon = icon === "data" ? Database : Inbox;
  return (
    <div className={cn("flex flex-col items-center justify-center gap-2 px-4 py-10 text-center", className)}>
      <Icon className="size-6 text-fg-subtle" aria-hidden />
      <p className="text-sm font-medium text-fg">{title}</p>
      {description && <p className="max-w-sm text-[13px] leading-relaxed text-fg-muted">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

/** 데이터 미보유 항목 — 임의 생성 대신 명시적으로 표시 */
export function NoData({ label = "데이터 없음", reason, className }: { label?: string; reason?: string; className?: string }) {
  return (
    <EmptyState
      icon="data"
      title={label}
      description={reason ?? "아직 연동되지 않았거나 제공되지 않는 데이터입니다. 임의의 값을 생성하지 않습니다."}
      className={className}
    />
  );
}

export function ErrorState({ error, onRetry, className }: { error?: Error | null; onRetry?: () => void; className?: string }) {
  return (
    <div role="alert" className={cn("flex flex-col items-center justify-center gap-2 px-4 py-10 text-center", className)}>
      <AlertTriangle className="size-6 text-warn" aria-hidden />
      <p className="text-sm font-medium text-fg">데이터를 불러오지 못했습니다</p>
      <p className="max-w-sm text-[13px] leading-relaxed text-fg-muted">
        {error?.message ?? "네트워크 상태를 확인한 뒤 다시 시도하세요."}
      </p>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry} className="mt-2">
          <RotateCw /> 다시 불러오기
        </Button>
      )}
    </div>
  );
}

/* ───────── 영향·중요도 ───────── */

export function ImpactBadge({ impact, className }: { impact: Impact; className?: string }) {
  return (
    <Badge tone={impact === "positive" ? "up" : impact === "negative" ? "down" : "neutral"} className={className}>
      {impact === "positive" ? "＋" : impact === "negative" ? "－" : "○"} {IMPACT_LABEL[impact]}
    </Badge>
  );
}

export function Importance({ level, className }: { level: Importance; className?: string }) {
  const n = level === "high" ? 3 : level === "medium" ? 2 : 1;
  return (
    <span className={cn("inline-flex items-center gap-1 text-2xs text-fg-subtle", className)} title={`중요도 ${IMPORTANCE_LABEL[level]}`}>
      <span className="inline-flex gap-[2px]" aria-hidden>
        {[1, 2, 3].map((i) => (
          <span key={i} className={cn("h-2.5 w-[3px] rounded-[1px]", i <= n ? (n === 3 ? "bg-fg" : "bg-fg-muted") : "bg-line-strong")} />
        ))}
      </span>
      <span className="sr-only sm:not-sr-only">중요도 {IMPORTANCE_LABEL[level]}</span>
    </span>
  );
}

/* ───────── 기타 ───────── */

export function StockChip({ ticker, name, className }: { ticker: string; name?: string; className?: string }) {
  const kr = universeByTicker.get(ticker);
  const label = name ?? kr?.name ?? stockName(ticker) ?? ticker;
  const cls = cn("inline-flex items-center gap-1 rounded-sm border border-line px-1.5 py-0.5 text-xs text-fg-muted", className);
  // 국내 주요 종목은 매일 갱신되는 종목 PB 화면으로
  if (kr)
    return (
      <Link href={`/pb/${ticker}/`} className={cn(cls, "hover:border-accent hover:text-accent")}>
        {label}
      </Link>
    );
  if (!hasStockPage(ticker))
    return (
      <span className={cls} title="상세 페이지 미제공 종목">
        {label}
      </span>
    );
  return (
    <Link href={`/stocks/${ticker}/`} className={cn(cls, "hover:border-accent hover:text-accent")}>
      {label}
    </Link>
  );
}

export function PageHeader({ title, en, description, actions, children }: { title: string; en: string; description?: string; actions?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-col gap-3 border-b border-line pb-5 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        <p className="text-xs font-medium text-accent">{en}</p>
        <h1 className="mt-1 text-[26px] font-bold leading-tight tracking-[-0.02em] text-fg md:text-[30px]">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-fg-muted">{description}</p>}
        {children}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Disclaimer({ className }: { className?: string }) {
  return (
    <p className={cn("text-2xs leading-relaxed text-fg-subtle", className)}>
      AI 분석은 정보 제공 목적이며 특정 종목의 매수·매도 권유나 수익 보장이 아닙니다. 투자 판단과 그 결과의 책임은 투자자 본인에게 있습니다.
    </p>
  );
}
