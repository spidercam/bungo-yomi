"use client";

import { lazy, Suspense, useRef, useState, useSyncExternalStore } from "react";
import { BookOpen, ChevronDown } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { loadVerseCounts } from "@/lib/assets";
import { chapterPath, type BookName, type Edition } from "@/lib/chapter";
import { cn } from "@/lib/utils";

const VerseNavigatorPanel = lazy(() =>
  import("@/components/verse-navigator-panel").then((mod) => ({
    default: mod.VerseNavigatorPanel,
  })),
);

export function chapterHref(
  book: BookName,
  chapterNumber: number,
  editionId: Edition["id"],
): string {
  const pathname = chapterPath(book, chapterNumber);
  return editionId === "meiji" ? `${pathname}?ed=meiji` : pathname;
}

export function verseHash(verse: number): string {
  return verse === 1 ? "" : `#v${verse}`;
}

export const shortNames: Partial<Record<BookName, string>> = {
  Deuteronomy: "Deut.",
  "1 Chronicles": "1 Chron.",
  "2 Chronicles": "2 Chron.",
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

export type ActiveVerseStore = {
  get: () => number;
  subscribe: (listener: () => void) => () => void;
};

export function VerseNavigator({
  book,
  chapterNumber,
  activeVerseStore,
  editionId,
  onSelectVerse,
}: {
  book: BookName;
  chapterNumber: number;
  activeVerseStore: ActiveVerseStore;
  editionId: Edition["id"];
  onSelectVerse: (verse: number) => void;
}) {
  const activeVerse = useSyncExternalStore(
    activeVerseStore.subscribe,
    activeVerseStore.get,
    () => 1,
  );
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const warm = () => {
    setMounted(true);
    void loadVerseCounts();
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        data-popup-open={open ? "" : undefined}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={cn(
          buttonVariants({ variant: "ghost", size: "sm" }),
          "h-8.5 max-[360px]:gap-0 max-[360px]:px-1 gap-1.5 rounded-full data-popup-open:bg-muted border border-border/75 bg-card/75 px-2.5 text-foreground hover:bg-muted/80",
        )}
        aria-label={`Jump to book, chapter or verse, currently ${book} ${chapterNumber}:${activeVerse}`}
        onPointerEnter={warm}
        onFocus={warm}
        onClick={() => {
          warm();
          setOpen((prev) => !prev);
        }}
      >
        <BookOpen className="hidden size-3.5 text-primary min-[420px]:block" />
        <span className="font-serif text-sm max-[360px]:text-xs font-medium">
          <BookLabel book={book} /> {chapterNumber}
          <span className="text-muted-foreground">:</span>
          <span className="inline-block min-w-[2ch] text-left text-primary tabular-nums">
            {activeVerse}
          </span>
        </span>
        <ChevronDown
          className={cn(
            "size-3.5 max-[360px]:hidden text-muted-foreground transition-transform",
            open && "rotate-180",
          )}
        />
      </button>

      {mounted && (
        <Suspense fallback={null}>
          <VerseNavigatorPanel
            open={open}
            onOpenChange={setOpen}
            anchor={triggerRef.current}
            book={book}
            chapterNumber={chapterNumber}
            activeVerse={activeVerse}
            editionId={editionId}
            onSelectVerse={onSelectVerse}
          />
        </Suspense>
      )}
    </>
  );
}
