"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { Bookmark, LocateFixed, Search, BookOpen, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { bookNames, bookSlug, testamentFor, testaments, type BookName, type Edition } from "@/lib/chapter";
import { cn } from "@/lib/utils";

export function chapterHref(
  book: BookName,
  chapterNumber: number,
  editionId: Edition["id"],
): string {
  const pathname = book !== "John"
    ? `/${bookSlug(book)}/${chapterNumber}/`
    : chapterNumber === 1 ? "/" : `/${chapterNumber}/`;
  return editionId === "meiji" ? `${pathname}?ed=meiji` : pathname;
}

export function verseHash(verse: number): string {
  return verse === 1 ? "" : `#v${verse}`;
}

const shortNames: Partial<Record<BookName, string>> = {
  Psalms: "Ps.",
  Proverbs: "Prov.",
  Ecclesiastes: "Eccl.",
  "Song of Solomon": "Song",
  Jeremiah: "Jer.",
  Lamentations: "Lam.",
  Habakkuk: "Hab.",
  Zephaniah: "Zeph.",
  Zechariah: "Zech.",
  Matthew: "Matt.",
  "1 Corinthians": "1 Cor.",
  "2 Corinthians": "2 Cor.",
  Galatians: "Gal.",
  Ephesians: "Eph.",
  Philippians: "Phil.",
  Colossians: "Col.",
  "1 Thessalonians": "1 Thes.",
  "2 Thessalonians": "2 Thes.",
  "1 Timothy": "1 Tim.",
  "2 Timothy": "2 Tim.",
  Philemon: "Philem.",
  Hebrews: "Heb.",
  "1 Peter": "1 Pet.",
  "2 Peter": "2 Pet.",
  Revelation: "Rev.",
};

export function BookLabel({ book }: { book: BookName }) {
  const short = shortNames[book];
  if (!short) return book;
  return (
    <>
      <span className="sm:hidden">{short}</span>
      <span className="hidden sm:inline">{book}</span>
    </>
  );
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
  const [selectedChapter, setSelectedChapter] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const selectedBookRef = useRef<HTMLButtonElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const filter = query.toLowerCase().replace(/[\s.]/g, "");
  const testament = testamentFor(selectedBook);
  const matches = filter
    ? bookNames.filter((name) => {
        if (name.toLowerCase().replaceAll(" ", "").includes(filter)) return true;
        const short = shortNames[name];
        return short
          ? short.toLowerCase().replace(/[\s.]/g, "").includes(filter)
          : false;
      })
    : testament.books;

  const pendingFocus = useRef<number | "current" | null>(null);

  function focusGrid(target: number | "current") {
    const grid = gridRef.current;
    if (!grid) return;
    const item = target === "current" ? grid.querySelector("[aria-current]") : grid.children[target - 1];
    const cell = item ?? grid.firstElementChild;
    if (cell instanceof HTMLElement) cell.focus();
  }

  // Move focus as soon as the replacement grid is mounted, before the next keypress.
  useLayoutEffect(() => {
    if (pendingFocus.current !== null) {
      focusGrid(pendingFocus.current);
      pendingFocus.current = null;
    }
  }, [selectedBook, selectedChapter]);

  function showPassage(name: BookName, chapter: number | null, target: number | "current" = "current") {
    setQuery("");
    if (name === selectedBook && chapter === selectedChapter) {
      focusGrid(target);
      return;
    }
    pendingFocus.current = target;
    setSelectedBook(name);
    setSelectedChapter(chapter);
  }

  useLayoutEffect(() => {
    if (open && !query) selectedBookRef.current?.scrollIntoView({ block: "nearest" });
  }, [open, selectedBook, query]);

  const current = selectedBook === book && selectedChapter === chapterNumber;
  const label = "flex h-10 shrink-0 items-center px-3 pt-1 text-[11px] font-semibold tracking-widest text-muted-foreground uppercase sm:px-4";
  const cell = "flex h-10 items-center justify-center rounded-lg bg-muted/45 font-medium tabular-nums transition-colors hover:bg-primary/15 hover:text-primary focus-visible:outline-2 focus-visible:outline-ring [&[aria-current]]:bg-primary [&[aria-current]]:text-primary-foreground";

  return (
    <Popover open={open} onOpenChange={(next) => {
      if (next) {
        setSelectedBook(book);
        setQuery("");
        setSelectedChapter(null);
      }
      setOpen(next);
    }}>
      <PopoverTrigger
        className={cn(
          buttonVariants({ variant: "ghost", size: "sm" }),
          "h-8.5 max-[360px]:gap-0 max-[360px]:px-1 gap-1.5 rounded-full data-popup-open:bg-muted border border-border/75 bg-card/75 px-2.5 text-foreground hover:bg-muted/80",
        )}
        aria-label={`Jump to book, chapter or verse, currently ${book} ${chapterNumber}:${activeVerse}`}
      >
        <BookOpen className="hidden size-3.5 text-primary min-[420px]:block" />
        <span className="font-serif text-sm max-[360px]:text-xs font-medium">
          <BookLabel book={book} />{" "}
          {chapterNumber}
          <span className="text-muted-foreground">:</span>
          <span className="inline-block min-w-[2ch] text-left text-primary tabular-nums">
            {activeVerse}
          </span>
        </span>
        <ChevronDown className="size-3.5 max-[360px]:hidden text-muted-foreground transition-transform in-data-popup-open:rotate-180" />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={8}
        aria-label="Choose a passage"
        initialFocus={() => {
          gridRef.current?.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest" });
          return selectedBookRef.current;
        }}
        onKeyDown={(event) => {
          if (["j", "k", "e", "p", "f"].includes(event.key)) event.stopPropagation();
        }}
        className="max-h-[min(78dvh,var(--available-height))] w-[min(31rem,100vw-2rem)] gap-0 overflow-hidden rounded-2xl p-0 shadow-xl"
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b px-3 py-2 sm:px-4">
          <label className="flex h-10 min-w-0 flex-1 items-center gap-1.5 rounded-lg border bg-popover px-2 focus-within:ring-2 focus-within:ring-ring">
            <Search className="size-3.5 shrink-0 text-muted-foreground" />
            <input
              type="search"
              aria-label="Filter books"
              placeholder="Search all books"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.nativeEvent.isComposing && matches.length) {
                  event.preventDefault();
                  showPassage(matches[0], null);
                }
              }}
              className="w-full min-w-0 text-base outline-none placeholder:text-sm sm:text-sm"
            />
          </label>
          <button
            type="button"
            className="flex min-h-9 items-center gap-1.5 rounded-full bg-primary/10 px-3 text-xs font-medium text-primary hover:bg-primary/15"
            aria-label={`Show verses for current passage, ${book} ${chapterNumber}:${activeVerse}`}
            onClick={() => showPassage(book, chapterNumber)}
          >
            <LocateFixed className="size-4 shrink-0" />
            <span><BookLabel book={book} /> {chapterNumber}:{activeVerse}</span>
          </button>
        </div>
        <div role="group" aria-label="Testament" className="mx-3 mt-2 flex shrink-0 gap-1 rounded-xl bg-muted p-1 sm:mx-4">
          {testaments.map((group) => (
            <button
              key={group.name}
              type="button"
              aria-pressed={!filter && group === testament}
              className="min-h-10 flex-1 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-popover aria-pressed:text-primary aria-pressed:shadow-sm sm:text-sm"
              onClick={() => {
                setQuery("");
                if (group !== testament) {
                  setSelectedBook(group === testamentFor(book) ? book : group.books[0]);
                  setSelectedChapter(null);
                }
              }}
            >
              {group.name}
              <span aria-hidden="true" className="ml-1.5 text-xs tabular-nums opacity-75">{group.books.length}</span>
            </button>
          ))}
        </div>
        <div className="grid h-[24.5rem] min-h-0 grid-cols-[36%_1fr]">
          <div className="flex min-h-0 flex-col border-r bg-muted/25">
            <h3 className={label}>{filter ? "Results" : "Books"}</h3>
            <div className="overflow-y-auto overscroll-contain p-1.5" role="group" aria-label="Books">
              {matches.map((name) => (
                <button
                  key={name}
                  type="button"
                  ref={name === selectedBook ? selectedBookRef : undefined}
                  aria-label={name}
                  aria-current={name === book ? "true" : undefined}
                  aria-pressed={name === selectedBook}
                  className="flex min-h-11 w-full items-center justify-between gap-1 rounded-lg px-2 text-left text-[13px] font-medium wrap-anywhere transition-colors hover:bg-muted aria-pressed:bg-primary/12 aria-pressed:text-primary sm:px-3 sm:text-sm"
                  onClick={() => showPassage(name, null)}
                >
                  <span><BookLabel book={name} /></span>
                  {filter && <span className="text-[10px] text-muted-foreground">{testamentFor(name) === testaments[0] ? "OT" : "NT"}</span>}
                  {!filter && name === book && <Bookmark aria-label="Current book" className="size-3.5 shrink-0 fill-primary text-primary" />}
                </button>
              ))}
              {!matches.length && <p role="status" className="px-2 py-3 text-xs text-muted-foreground">No matches</p>}
            </div>
          </div>
          <div className="flex min-h-0 min-w-0 flex-col">
            {selectedChapter === null ? (
              <h3 className={label} aria-live="polite">
                <span className="mr-2 text-sm font-semibold tracking-normal text-foreground normal-case">
                  <BookLabel book={selectedBook} />
                </span>
                <span className="text-[10px] tracking-wide sm:text-[11px]">{verseCounts[selectedBook].length} {verseCounts[selectedBook].length === 1 ? "chapter" : "chapters"}</span>
              </h3>
            ) : (
              <div className="shrink-0 pt-1">
                <div className="flex items-center justify-between gap-1 px-1 sm:px-2">
                  <button
                    type="button"
                    aria-label="Back to chapters"
                    className="flex min-h-10 items-center gap-0.5 rounded-lg px-1 text-xs font-medium hover:bg-muted sm:text-sm"
                    onClick={() => showPassage(selectedBook, null, selectedChapter)}
                  >
                    <ChevronLeft className="size-4" />
                    <span><BookLabel book={selectedBook} /> {selectedChapter}</span>
                  </button>
                  <Link
                    className="flex min-h-10 items-center gap-1 rounded-lg px-1 text-xs font-medium text-primary hover:bg-primary/10 sm:px-2"
                    aria-label="Read chapter"
                    href={chapterHref(selectedBook, selectedChapter, editionId)}
                    onNavigate={(event) => {
                      setOpen(false);
                      if (current) {
                        event.preventDefault();
                        onSelectVerse(1);
                      }
                    }}
                  >
                    <span>
                      Read<span className="hidden sm:inline"> chapter</span>
                    </span>{" "}
                    <ChevronRight className="size-3.5" />
                  </Link>
                </div>
                <h3 aria-live="polite" className="px-3 pt-1 text-[11px] font-semibold tracking-widest text-muted-foreground uppercase sm:px-4">
                  <span className="sr-only">{selectedBook} {selectedChapter} </span>
                  {verseCounts[selectedBook][selectedChapter - 1]} verses
                </h3>
              </div>
            )}
            <div
              key={`${selectedBook}-${selectedChapter}`}
              ref={gridRef}
              className="grid auto-rows-max grid-cols-[repeat(auto-fill,minmax(2.35rem,1fr))] gap-1 overflow-y-auto overscroll-contain p-2 sm:gap-1.5 sm:p-3 sm:pt-2"
              onKeyDown={(event) => {
                const grid = event.currentTarget;
                if (!event.key.startsWith("Arrow")) return;
                const columns = getComputedStyle(grid).gridTemplateColumns.split(" ").length;
                const steps: Record<string, number> = {
                  ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns,
                };
                if (!(event.key in steps)) return;
                event.preventDefault();
                const index = Array.prototype.indexOf.call(grid.children, event.target);
                const next = grid.children[index + steps[event.key]] as HTMLElement | undefined;
                next?.focus();
              }}
            >
              {selectedChapter === null ? verseCounts[selectedBook].map((_, index) => (
                <button
                  key={index}
                  type="button"
                  className={cell}
                  aria-label={`Chapter ${index + 1}`}
                  aria-current={selectedBook === book && index + 1 === chapterNumber ? "page" : undefined}
                  onClick={() => showPassage(selectedBook, index + 1)}
                >
                  {index + 1}
                </button>
              )) : Array.from({ length: verseCounts[selectedBook][selectedChapter - 1] }, (_, i) => {
                const verse = i + 1;
                return (
                  <Link
                    key={verse}
                    prefetch={false}
                    className={cell}
                    aria-label={`Verse ${verse}`}
                    aria-current={current && verse === activeVerse ? "location" : undefined}
                    href={chapterHref(selectedBook, selectedChapter, editionId) + verseHash(verse)}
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
        </div>
      </PopoverContent>
    </Popover>
  );
}
