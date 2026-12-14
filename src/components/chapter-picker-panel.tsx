"use client";

import Link from "next/link";
import { useRef } from "react";
import { Popover, PopoverContent, PopoverTitle } from "@/components/ui/popover";
import { chapterHref } from "@/components/verse-navigator";
import type { BookName, Edition } from "@/lib/chapter";

export function ChapterPickerPanel({
  open,
  onOpenChange,
  anchor,
  book,
  chapter,
  count,
  editionId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  anchor: HTMLElement | null;
  book: BookName;
  chapter: number;
  count: number;
  editionId: Edition["id"];
}) {
  const current = useRef<HTMLButtonElement>(null);

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverContent
        anchor={anchor}
        initialFocus={() => current.current}
        className="max-h-[var(--available-height)] w-[min(20rem,100vw-2rem)] overflow-y-auto overscroll-contain rounded-2xl p-4 shadow-xl"
      >
        <PopoverTitle>{book} chapters</PopoverTitle>
        <div className="grid grid-cols-5 gap-1.5">
          {Array.from({ length: count }, (_, index) => {
            const number = index + 1;
            return number === chapter ? (
              <button
                key={number}
                type="button"
                ref={current}
                aria-current="page"
                aria-label={`Chapter ${number}`}
                className="h-11 rounded-lg bg-primary font-medium text-primary-foreground"
                onClick={() => onOpenChange(false)}
              >
                {number}
              </button>
            ) : (
              <Link
                key={number}
                href={chapterHref(book, number, editionId)}
                prefetch={false}
                aria-label={`Chapter ${number}`}
                onNavigate={() => onOpenChange(false)}
                className="grid h-11 place-items-center rounded-lg bg-muted/50 font-medium transition-colors hover:bg-primary/15 hover:text-primary"
              >
                {number}
              </Link>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
