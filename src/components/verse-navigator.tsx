"use client";

import Link from "next/link";
import { useState } from "react";
import { BookOpen, ChevronDown } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { Edition } from "@/lib/chapter";
import { cn } from "@/lib/utils";

export function chapterHref(
  chapterNumber: number,
  editionId: Edition["id"],
): string {
  const pathname = chapterNumber === 1 ? "/" : `/${chapterNumber}/`;
  return editionId === "meiji" ? `${pathname}?ed=meiji` : pathname;
}

export function VerseNavigator({
  chapterNumber,
  chapterCount,
  verseCount,
  activeVerse,
  editionId,
  onSelectVerse,
}: {
  chapterNumber: number;
  chapterCount: number;
  verseCount: number;
  activeVerse: number;
  editionId: Edition["id"];
  onSelectVerse: (verse: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const chapters = Array.from({ length: chapterCount }, (_, i) => i + 1);
  const verses = Array.from({ length: verseCount }, (_, i) => i + 1);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        className={cn(
          buttonVariants({ variant: "ghost", size: "sm" }),
          "h-8.5 gap-1.5 rounded-lg border border-border/75 bg-card/75 px-2.5 text-foreground hover:bg-muted/80",
        )}
        aria-label={`Jump to chapter or verse, currently John ${chapterNumber}:${activeVerse}`}
      >
        <BookOpen className="size-3.5 text-primary" />
        <span className="font-serif text-sm font-medium">
          John {chapterNumber}
          <span className="text-muted-foreground">:</span>
          <span className="inline-block min-w-[2ch] text-left text-primary tabular-nums">
            {activeVerse}
          </span>
        </span>
        <ChevronDown className="size-3.5 text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent align="start" sideOffset={8} className="w-76 gap-3 p-3.5">
        <div>
          <div className="flex items-center justify-between">
            <p className="text-[0.7rem] font-medium tracking-wider text-muted-foreground uppercase">
              Chapter
            </p>
            <span className="text-[0.7rem] tabular-nums text-muted-foreground">
              1–{chapterCount}
            </span>
          </div>
          <div className="mt-2 grid grid-cols-7 gap-1">
            {chapters.map((num) => {
              const current = num === chapterNumber;
              return current ? (
                <span
                  key={num}
                  aria-current="page"
                  aria-label={`Chapter ${num}`}
                  className="flex h-8 items-center justify-center rounded-md bg-primary text-xs font-medium tabular-nums text-primary-foreground shadow-xs"
                >
                  {num}
                </span>
              ) : (
                <Link
                  key={num}
                  href={chapterHref(num, editionId)}
                  onClick={() => setOpen(false)}
                  aria-label={`Chapter ${num}`}
                  className="flex h-8 items-center justify-center rounded-md text-xs font-medium tabular-nums text-foreground/85 transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
                >
                  {num}
                </Link>
              );
            })}
          </div>
        </div>

        <div className="border-t border-border/70 pt-3">
          <div className="flex items-center justify-between">
            <p className="text-[0.7rem] font-medium tracking-wider text-muted-foreground uppercase">
              Jump to verse
            </p>
            <span className="text-[0.7rem] tabular-nums text-muted-foreground">
              1–{verseCount}
            </span>
          </div>
          <div className="mt-2 grid max-h-56 grid-cols-7 gap-1 overflow-y-auto pr-0.5">
            {verses.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => {
                  setOpen(false);
                  onSelectVerse(v);
                }}
                aria-current={v === activeVerse ? "location" : undefined}
                className={cn(
                  "flex h-8 items-center justify-center rounded-md text-xs font-medium tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
                  v === activeVerse
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-foreground/85 hover:bg-muted hover:text-foreground",
                )}
              >
                {v}
              </button>
            ))}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
