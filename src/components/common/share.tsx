"use client";

import { useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import { Check, Link2, Share2 } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * 공유 버튼 — 모바일은 기기 공유 시트, 데스크톱은 Threads 작성 화면 / 링크 복사.
 * text: Threads 본문으로 들어갈 요약 (500자 이내 권장)
 */
export function ShareButton({ text, path, label = "공유", className, size = "sm" }: { text: string; path?: string; label?: string; className?: string; size?: "sm" | "xs" }) {
  const [copied, setCopied] = useState(false);
  const url = () => (typeof window === "undefined" ? "" : new URL(path ?? window.location.pathname + window.location.search, window.location.origin).toString());
  const body = () => `${text.slice(0, 420)}\n\n${url()}`;

  const nativeShare = async (e: React.MouseEvent) => {
    if (typeof navigator !== "undefined" && "share" in navigator && window.matchMedia("(pointer: coarse)").matches) {
      e.preventDefault();
      try {
        await navigator.share({ text, url: url() });
      } catch {
        /* 사용자가 취소 */
      }
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(body());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          onClick={nativeShare}
          className={cn(
            "inline-flex items-center gap-1 rounded-md font-medium text-fg-muted hover:bg-surface-2 hover:text-fg",
            size === "sm" ? "h-8 px-2.5 text-[13px]" : "h-7 px-2 text-xs",
            className,
          )}
          aria-label={label}
        >
          <Share2 className="size-3.5" />
          {label}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={6} className="z-50 w-56 rounded-lg border border-line bg-surface p-1.5 text-sm shadow-lg">
          <a
            href={`https://www.threads.net/intent/post?text=${encodeURIComponent(body())}`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 rounded-md px-2.5 py-2 text-fg hover:bg-surface-2"
          >
            <span className="flex size-5 items-center justify-center rounded-full bg-fg text-[11px] font-bold text-bg">@</span>
            Threads에 올리기
          </a>
          <button onClick={copy} className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-fg hover:bg-surface-2">
            {copied ? <Check className="size-4 text-ok" /> : <Link2 className="size-4 text-fg-subtle" />}
            {copied ? "복사했습니다" : "요약과 링크 복사"}
          </button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
