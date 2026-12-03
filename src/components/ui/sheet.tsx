"use client";

import * as React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export const Sheet = Dialog.Root;
export const SheetTrigger = Dialog.Trigger;
export const SheetClose = Dialog.Close;
export const SheetTitle = Dialog.Title;

export function SheetContent({
  side = "left",
  className,
  children,
  title,
}: {
  side?: "left" | "right" | "top";
  className?: string;
  children: React.ReactNode;
  title: string;
}) {
  return (
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-50 bg-navy/40 backdrop-blur-[1px] data-[state=open]:animate-in" />
      <Dialog.Content
        className={cn(
          "fixed z-50 flex flex-col bg-surface shadow-xl focus:outline-none",
          side === "left" && "inset-y-0 left-0 w-[86vw] max-w-sm border-r border-line",
          side === "right" && "inset-y-0 right-0 w-[86vw] max-w-sm border-l border-line",
          side === "top" && "inset-x-0 top-0 max-h-[90vh] border-b border-line",
          className,
        )}
      >
        <Dialog.Title className="sr-only">{title}</Dialog.Title>
        <Dialog.Description className="sr-only">{title}</Dialog.Description>
        {children}
        <Dialog.Close className="absolute right-3 top-3 rounded-md p-1.5 text-fg-muted hover:bg-surface-2" aria-label="닫기">
          <X className="size-5" />
        </Dialog.Close>
      </Dialog.Content>
    </Dialog.Portal>
  );
}
