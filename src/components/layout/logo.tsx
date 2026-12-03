import Link from "next/link";
import { cn } from "@/lib/utils";

/** 워드마크: 'MY' 는 잉크, 'PB' 는 블록 안에 반전 — 개인 금고/명패를 은유 */
export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("group inline-flex items-center gap-1 font-bold tracking-[-0.03em]", className)} aria-label="MY PB 홈">
      <span className="text-[19px] leading-none text-fg">MY</span>
      <span className="rounded-[3px] bg-fg px-[5px] py-[3px] text-[15px] leading-none text-bg">PB</span>
    </Link>
  );
}
