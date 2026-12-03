"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { MessageSquareText, Star } from "lucide-react";
import type { ChatContext } from "@/lib/types";
import { aiService } from "@/lib/services";
import { useWatchlist } from "@/hooks/use-watchlist";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

/** 관심종목 토글 — Local Storage 저장 */
export function WatchButton({ ticker, name, variant = "button", className }: { ticker: string; name?: string; variant?: "button" | "icon"; className?: string }) {
  const wl = useWatchlist();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const on = mounted && wl.has(ticker);
  const label = on ? `${name ?? ticker} 관심종목에서 빼기` : `${name ?? ticker} 관심종목에 추가`;

  if (variant === "icon") {
    return (
      <button
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          wl.toggle(ticker);
        }}
        aria-pressed={on}
        aria-label={label}
        title={label}
        className={cn("rounded-sm p-1 text-fg-subtle transition-colors hover:text-warn", on && "text-warn", className)}
      >
        <Star className={cn("size-4", on && "fill-current")} />
      </button>
    );
  }
  return (
    <Button variant={on ? "subtle" : "outline"} size="sm" onClick={() => wl.toggle(ticker)} aria-pressed={on} className={className}>
      <Star className={cn(on && "fill-warn text-warn")} />
      {on ? "관심종목 등록됨" : "관심종목 추가"}
    </Button>
  );
}

/** 현재 콘텐츠를 맥락으로 AI PB에게 질문 */
export function AskPBLink({
  context,
  question,
  label = "AI PB에게 질문",
  variant = "outline",
  size = "sm",
  className,
}: {
  context: ChatContext;
  question?: string;
  label?: string;
  variant?: "outline" | "primary" | "ghost" | "link";
  size?: "sm" | "md";
  className?: string;
}) {
  return (
    <Button asChild variant={variant} size={size} className={className}>
      <Link href={aiService.linkWithContext(context, question)}>
        <MessageSquareText />
        {label}
      </Link>
    </Button>
  );
}
