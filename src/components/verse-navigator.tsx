"use client";

import Link from "next/link";
import { useState } from "react";
import { BookOpen, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { bookNames, type BookName, type Edition } from "@/lib/chapter";
import { cn } from "@/lib/utils";

export function chapterHref(
  book: BookName,
  chapterNumber: number,
  editionId: Edition["id"],
): string {
  const pathname = book !== "John"
    ? `/${book.toLowerCase()}/${chapterNumber}/`
    : chapterNumber === 1 ? "/" : `/${chapterNumber}/`;
  return editionId === "meiji" ? `${pathname}?ed=meiji` : pathname;
}

export function VerseNavigator({
  book,
  chapterNumber,
  verseCounts,
  activeVerse,
  editionId,
  onSelectVerse,
}: {
  book: BookName;
  chapterNumber: number;
  verseCounts: Record<BookName, number[]>;
  activeVerse: number;
  editionId: Edition["id"];
  onSelectVerse: (verse: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const [selectedBook, setSelectedBook] = useState(book);
  const [collapsed, setCollapsed] = useState(false);
  const [selectedChapter, setSelectedChapter] = useState<number | null>(null);
  const current = selectedBook === book && selectedChapter === chapterNumber;
  const cell = "flex h-10 items-center justify-center rounded-lg bg-muted/60 font-medium tabular-nums hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring [&[aria-current]]:bg-primary [&[aria-current]]:text-primary-foreground";

  return (
    <Popover open={open} onOpenChange={(next) => {
      if (next) {
        setSelectedBook(book);
        setCollapsed(false);
        setSelectedChapter(null);
      }
      setOpen(next);
    }}>
      <PopoverTrigger
        className={cn(
          buttonVariants({ variant: "ghost", size: "sm" }),
          "h-8.5 gap-1.5 rounded-full data-popup-open:bg-muted border border-border/75 bg-card/75 px-2.5 text-foreground hover:bg-muted/80",
        )}
        aria-label={`Jump to book, chapter or verse, currently ${book} ${chapterNumber}:${activeVerse}`}
      >
        <BookOpen className="hidden size-3.5 text-primary min-[420px]:block" />
        <span className="font-serif text-sm font-medium">
          {book === "Matthew" ? (
            <>
              <span className="min-[380px]:hidden">Matt.</span>
              <span className="hidden min-[380px]:inline">Matthew</span>
            </>
          ) : book}{" "}
          {chapterNumber}
          <span className="text-muted-foreground">:</span>
          <span className="inline-block min-w-[2ch] text-left text-primary tabular-nums">
            {activeVerse}
          </span>
        </span>
        <ChevronDown className="size-3.5 text-muted-foreground transition-transform in-data-popup-open:rotate-180" />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={8}
        aria-label="Choose a passage"
        className="max-h-[min(75dvh,var(--available-height))] w-[min(22rem,100vw-2rem)] gap-0 overflow-hidden rounded-2xl p-0 shadow-xl"
      >
        {selectedChapter === null ? (
          <>
            <div className="flex items-center justify-between border-b px-4 py-2">
              <h2 className="font-serif text-lg font-semibold">Books</h2>
              <button
                className="flex h-9 items-center gap-1 rounded-full bg-primary/10 px-3 text-xs font-medium text-primary hover:bg-primary/15"
                onClick={() => {
                  setCollapsed(false);
                  setSelectedBook(book);
                  setSelectedChapter(chapterNumber);
                }}
              >
                {book} {chapterNumber} verses <ChevronRight className="size-3.5" />
              </button>
            </div>
            <div className="overflow-y-auto overscroll-contain p-2">
              {bookNames.map((name) => {
                const expanded = !collapsed && selectedBook === name;
                return (
                  <div key={name}>
                    <button
                      aria-expanded={expanded}
                      className="flex h-11 w-full items-center gap-2 rounded-lg px-2 font-medium hover:bg-muted aria-expanded:text-primary"
                      onClick={() => {
                        setSelectedBook(name);
                        setCollapsed(expanded);
                      }}
                    >
                      {name}
                      <span className="ml-auto text-xs font-normal text-muted-foreground">
                        {verseCounts[name].length} chapters
                      </span>
                      <ChevronDown className={cn("size-4 transition-transform", expanded && "rotate-180")} />
                    </button>
                    {expanded && (
                      <div className="grid grid-cols-6 gap-1.5 px-2 pt-1 pb-3">
                        {verseCounts[name].map((_, index) => (
                          <button
                            key={index}
                            className={cell}
                            aria-label={`Chapter ${index + 1}`}
                            aria-current={name === book && index + 1 === chapterNumber ? "page" : undefined}
                            onClick={() => setSelectedChapter(index + 1)}
                          >
                            {index + 1}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2 border-b p-2">
              <button
                aria-label="Back to books and chapters"
                className="grid size-9 place-items-center rounded-full hover:bg-muted"
                onClick={() => setSelectedChapter(null)}
              >
                <ChevronLeft className="size-5" />
              </button>
              <h2 aria-live="polite" className="font-serif text-lg font-semibold">
                {selectedBook} {selectedChapter}
              </h2>
              <Link
                className="ml-auto rounded-full px-3 py-2 text-xs font-medium text-primary hover:bg-muted"
                href={chapterHref(selectedBook, selectedChapter, editionId)}
                onNavigate={(event) => {
                  setOpen(false);
                  if (current) {
                    event.preventDefault();
                    onSelectVerse(1);
                  }
                }}
              >
                Read chapter
              </Link>
            </div>
            <div className="overflow-y-auto overscroll-contain p-4">
              <h3 className="mb-3 text-xs font-medium tracking-wider text-muted-foreground uppercase">
                Verse
              </h3>
              <div className="grid grid-cols-6 gap-1.5">
                {Array.from({ length: verseCounts[selectedBook][selectedChapter - 1] }, (_, i) => {
                  const verse = i + 1;
                  return (
                    <Link
                      key={verse}
                      prefetch={false}
                      className={cell}
                      aria-label={`Verse ${verse}`}
                      aria-current={current && verse === activeVerse ? "location" : undefined}
                      href={`${chapterHref(selectedBook, selectedChapter, editionId)}#v${verse}`}
                      onNavigate={(event) => {
                        setOpen(false);
                        if (current) {
                          event.preventDefault();
                          onSelectVerse(verse);
                        }
                      }}
                    >
                      {verse}
                    </Link>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}
