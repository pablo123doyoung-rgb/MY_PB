import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva("inline-flex items-center gap-1 rounded-sm px-1.5 py-px text-2xs font-medium whitespace-nowrap", {
  variants: {
    tone: {
      neutral: "bg-surface-2 text-fg-muted",
      outline: "border border-line-strong text-fg-muted",
      accent: "bg-accent-soft text-accent",
      up: "bg-up-soft text-up",
      down: "bg-down-soft text-down",
      warn: "bg-warn-soft text-warn",
      ok: "bg-ok-soft text-ok",
      navy: "bg-navy text-navy-fg dark:bg-surface-3",
    },
  },
  defaultVariants: { tone: "neutral" },
});

export function Badge({ className, tone, ...props }: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
