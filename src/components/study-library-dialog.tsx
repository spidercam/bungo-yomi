"use client";

import { Dialog } from "@base-ui/react/dialog";
import {
  BookMarked,
  Bookmark,
  Check,
  Download,
  HardDriveDownload,
  Search,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import type * as React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import japaneseNames from "@/data/japanese-book-names.json";
import type { SavedWord, VerseBookmark } from "@/hooks/use-study-library";
import { loadVerseCounts } from "@/lib/assets";
import {
  type BookName,
  chapterHref,
  normalizeJapaneseSearch,
  testaments,
  verseHash,
} from "@/lib/chapter";
import {
  clearAllOfflineDownloads,
  downloadBooksOffline,
  isOfflineCacheSupported,
  type OfflineProgress,
  readOfflineBooks,
  removeBookOffline,
} from "@/lib/offline";
import {
  formatVocabularyAnkiTsv,
  formatVocabularyCsv,
} from "@/lib/study-export";
import { cn } from "@/lib/utils";

type LibraryTab = "bookmarks" | "vocab" | "offline";

const GOSPELS: readonly BookName[] = ["Matthew", "Mark", "Luke", "John"];

function triggerTextDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function StudyLibraryDialog({
  open,
  onClose,
  triggerRef,
  currentBook,
  currentChapter,
  preferMeiji,
  bookmarks,
  savedWords,
  onRemoveBookmark,
  onRemoveWord,
  onSelectVerse,
}: {
  open: boolean;
  onClose: () => void;
  triggerRef: React.RefObject<HTMLElement | null>;
  currentBook: BookName;
  currentChapter: number;
  preferMeiji: boolean;
  bookmarks: VerseBookmark[];
  savedWords: SavedWord[];
  onRemoveBookmark: (book: BookName, chapter: number, verse: number) => void;
  onRemoveWord: (key: string) => void;
  onSelectVerse: (verse: number) => void;
}) {
  const [tab, setTab] = useState<LibraryTab>("bookmarks");
  const [vocabFilter, setVocabFilter] = useState("");
  const [offlineBooks, setOfflineBooks] = useState<BookName[]>([]);
  const [verseCounts, setVerseCounts] = useState<Record<
    BookName,
    number[]
  > | null>(null);
  const [downloadingLabel, setDownloadingLabel] = useState<string | null>(null);
  const [progress, setProgress] = useState<OfflineProgress | null>(null);
  const [offlineError, setOfflineError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!open) return;
    setOfflineBooks(readOfflineBooks());
    loadVerseCounts()
      .then(setVerseCounts)
      .catch(() => {});
  }, [open]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const filteredWords = useMemo(() => {
    const q = normalizeJapaneseSearch(vocabFilter.trim());
    if (!q) return savedWords;
    return savedWords.filter((word) => {
      if (normalizeJapaneseSearch(word.lemma).includes(q)) return true;
      if (normalizeJapaneseSearch(word.reading).includes(q)) return true;
      if (word.senses.some((s) => s.toLowerCase().includes(q))) return true;
      return `${word.book} ${word.chapter}:${word.verse}`
        .toLowerCase()
        .includes(q);
    });
  }, [savedWords, vocabFilter]);

  const startDownload = async (label: string, books: readonly BookName[]) => {
    if (!verseCounts || downloadingLabel) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setDownloadingLabel(label);
    setOfflineError(null);
    setProgress({ done: 0, total: 1 });
    try {
      const updated = await downloadBooksOffline(
        books,
        verseCounts,
        setProgress,
        controller.signal,
      );
      setOfflineBooks(updated);
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        setOfflineError(
          error instanceof Error ? error.message : "Download failed.",
        );
      }
    } finally {
      setDownloadingLabel(null);
      setProgress(null);
    }
  };

  const handleRemoveOffline = async (book: BookName) => {
    if (!verseCounts) return;
    const updated = await removeBookOffline(book, verseCounts[book].length);
    setOfflineBooks(updated);
  };

  const handleClearOffline = async () => {
    const updated = await clearAllOfflineDownloads();
    setOfflineBooks(updated);
  };

  const cacheSupported = isOfflineCacheSupported();
  const isCurrentBookOffline = offlineBooks.includes(currentBook);
  const allGospelsOffline = GOSPELS.every((b) => offlineBooks.includes(b));
  const allNtOffline = testaments[1].books.every((b) =>
    offlineBooks.includes(b),
  );

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-foreground/25 backdrop-blur-[2px] transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup
          finalFocus={triggerRef}
          aria-label="Study library"
          className="fixed top-[min(9vh,4rem)] left-1/2 z-50 flex max-h-[min(82dvh,42rem)] w-[min(42rem,calc(100vw-1.5rem))] -translate-x-1/2 flex-col overflow-hidden rounded-2xl border border-border bg-popover text-popover-foreground shadow-2xl outline-none transition-all duration-150 data-ending-style:scale-98 data-ending-style:opacity-0 data-starting-style:scale-98 data-starting-style:opacity-0"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
            <div className="flex items-center gap-2">
              <BookMarked aria-hidden className="size-4 text-primary" />
              <Dialog.Title className="font-en-serif text-base font-semibold">
                Study Library
              </Dialog.Title>
            </div>
            <Dialog.Close
              aria-label="Close study library"
              className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              <X aria-hidden className="size-4" />
            </Dialog.Close>
          </div>

          <div
            role="tablist"
            aria-label="Study library sections"
            className="flex gap-1 border-b border-border/70 bg-muted/35 px-4 py-2 text-xs"
          >
            {(
              [
                ["bookmarks", `Bookmarks (${bookmarks.length})`],
                ["vocab", `Vocabulary (${savedWords.length})`],
                ["offline", `Offline (${offlineBooks.length})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={cn(
                  "rounded-lg px-3 py-1.5 font-medium transition-colors",
                  tab === id
                    ? "bg-popover text-primary shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
            {tab === "bookmarks" &&
              (bookmarks.length === 0 ? (
                <div className="py-10 text-center text-sm text-muted-foreground">
                  <Bookmark
                    aria-hidden
                    className="mx-auto mb-2.5 size-6 opacity-40"
                  />
                  <p>No bookmarked verses yet.</p>
                  <p className="mt-1 text-xs">
                    Hover or focus any verse number and click the bookmark icon
                    to save it here.
                  </p>
                </div>
              ) : (
                <ul className="space-y-1.5">
                  {bookmarks.map((item) => {
                    const isSameChapter =
                      item.book === currentBook &&
                      item.chapter === currentChapter;
                    return (
                      <li
                        key={`${item.book}-${item.chapter}-${item.verse}`}
                        className="flex items-start justify-between gap-2 rounded-xl border border-border/70 bg-card/60 px-3 py-2.5"
                      >
                        <Link
                          href={
                            chapterHref(item.book, item.chapter, preferMeiji) +
                            verseHash(item.verse)
                          }
                          prefetch={false}
                          onNavigate={(event) => {
                            onClose();
                            if (isSameChapter) {
                              event.preventDefault();
                              onSelectVerse(item.verse);
                            }
                          }}
                          className="min-w-0 flex-1 hover:text-primary"
                        >
                          <div className="flex items-baseline gap-2">
                            <span className="text-sm font-semibold text-primary">
                              {item.book} {item.chapter}:{item.verse}
                            </span>
                            <span
                              lang="ja"
                              className="font-serif text-xs text-muted-foreground"
                            >
                              {japaneseNames[item.book]}
                            </span>
                          </div>
                          {item.snippet && (
                            <p
                              lang="ja"
                              className="mt-1 line-clamp-1 font-serif text-sm text-foreground/85"
                            >
                              {item.snippet}
                            </p>
                          )}
                        </Link>
                        <button
                          type="button"
                          onClick={() =>
                            onRemoveBookmark(
                              item.book,
                              item.chapter,
                              item.verse,
                            )
                          }
                          aria-label={`Remove bookmark ${item.book} ${item.chapter}:${item.verse}`}
                          className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-destructive"
                        >
                          <Trash2 aria-hidden className="size-3.5" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ))}

            {tab === "vocab" && (
              <div className="space-y-3">
                {savedWords.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="flex h-9 min-w-44 flex-1 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 focus-within:ring-2 focus-within:ring-ring">
                      <Search
                        aria-hidden
                        className="size-3.5 shrink-0 text-muted-foreground"
                      />
                      <input
                        type="search"
                        value={vocabFilter}
                        onChange={(e) => setVocabFilter(e.target.value)}
                        placeholder="Filter saved words…"
                        aria-label="Filter saved vocabulary"
                        className="w-full min-w-0 bg-transparent text-xs outline-none"
                      />
                    </label>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          triggerTextDownload(
                            "seisho-study-vocabulary.csv",
                            formatVocabularyCsv(savedWords),
                            "text/csv;charset=utf-8",
                          )
                        }
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-foreground hover:border-primary/50 hover:bg-muted"
                      >
                        <Download aria-hidden className="size-3.5" />
                        CSV
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          triggerTextDownload(
                            "seisho-study-anki.tsv",
                            formatVocabularyAnkiTsv(savedWords),
                            "text/tab-separated-values;charset=utf-8",
                          )
                        }
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/10 px-2.5 text-xs font-medium text-primary hover:bg-primary/15"
                      >
                        <Download aria-hidden className="size-3.5" />
                        Anki TSV
                      </button>
                    </div>
                  </div>
                )}

                {savedWords.length === 0 ? (
                  <div className="py-10 text-center text-sm text-muted-foreground">
                    <BookMarked
                      aria-hidden
                      className="mx-auto mb-2.5 size-6 opacity-40"
                    />
                    <p>No saved vocabulary yet.</p>
                    <p className="mt-1 text-xs">
                      Tap any underlined kanji in the reader and click{" "}
                      <span className="font-medium text-foreground">Save</span>{" "}
                      to build your classical Japanese wordbook.
                    </p>
                  </div>
                ) : filteredWords.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    No saved words match &ldquo;{vocabFilter}&rdquo;.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {filteredWords.map((word) => {
                      const isSameChapter =
                        word.book === currentBook &&
                        word.chapter === currentChapter;
                      return (
                        <li
                          key={word.key}
                          className="rounded-xl border border-border/70 bg-card/60 px-3 py-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-baseline gap-2">
                                <span
                                  lang="ja"
                                  className="font-serif text-lg font-medium text-foreground"
                                >
                                  {word.lemma}
                                </span>
                                {word.reading &&
                                  word.reading !== word.lemma && (
                                    <span
                                      lang="ja"
                                      className="font-serif text-sm text-muted-foreground"
                                    >
                                      {word.reading}
                                    </span>
                                  )}
                                <span className="rounded bg-muted px-1.5 py-0.5 text-[0.65rem] font-medium text-muted-foreground">
                                  {word.pos}
                                </span>
                              </div>
                              <p className="mt-1 text-xs leading-relaxed text-foreground/90">
                                {word.senses.join("; ")}
                              </p>
                              <Link
                                href={
                                  chapterHref(
                                    word.book,
                                    word.chapter,
                                    preferMeiji,
                                  ) + verseHash(word.verse)
                                }
                                prefetch={false}
                                onNavigate={(event) => {
                                  onClose();
                                  if (isSameChapter) {
                                    event.preventDefault();
                                    onSelectVerse(word.verse);
                                  }
                                }}
                                className="mt-1.5 inline-block text-[0.7rem] font-medium text-primary hover:underline"
                              >
                                {word.book} {word.chapter}:{word.verse}
                              </Link>
                            </div>
                            <button
                              type="button"
                              onClick={() => onRemoveWord(word.key)}
                              aria-label={`Remove ${word.lemma} from vocabulary`}
                              className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-destructive"
                            >
                              <Trash2 aria-hidden className="size-3.5" />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}

            {tab === "offline" && (
              <div className="space-y-4">
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Download books to a pinned offline cache (chapters, dictionary
                  glosses, BSB, and Meiji NT editions) so they remain available
                  even without a connection.
                </p>

                {!cacheSupported ? (
                  <p className="rounded-lg border border-border bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                    Offline cache storage is not available in this browser
                    context.
                  </p>
                ) : (
                  <>
                    <div className="grid gap-2 sm:grid-cols-3">
                      <button
                        type="button"
                        disabled={
                          Boolean(downloadingLabel) ||
                          !verseCounts ||
                          isCurrentBookOffline
                        }
                        onClick={() =>
                          void startDownload(currentBook, [currentBook])
                        }
                        className="flex flex-col items-start gap-1 rounded-xl border border-border bg-card p-3 text-left transition-colors hover:border-primary/50 hover:bg-muted/40 disabled:opacity-60"
                      >
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                          {isCurrentBookOffline ? (
                            <Check
                              aria-hidden
                              className="size-3.5 text-primary"
                            />
                          ) : (
                            <HardDriveDownload
                              aria-hidden
                              className="size-3.5 text-primary"
                            />
                          )}
                          {currentBook}
                        </span>
                        <span className="text-[0.7rem] text-muted-foreground">
                          {isCurrentBookOffline
                            ? "Saved offline"
                            : verseCounts
                              ? `${verseCounts[currentBook].length} chapters`
                              : "Current book"}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={
                          Boolean(downloadingLabel) ||
                          !verseCounts ||
                          allGospelsOffline
                        }
                        onClick={() => void startDownload("Gospels", GOSPELS)}
                        className="flex flex-col items-start gap-1 rounded-xl border border-border bg-card p-3 text-left transition-colors hover:border-primary/50 hover:bg-muted/40 disabled:opacity-60"
                      >
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                          {allGospelsOffline ? (
                            <Check
                              aria-hidden
                              className="size-3.5 text-primary"
                            />
                          ) : (
                            <HardDriveDownload
                              aria-hidden
                              className="size-3.5 text-primary"
                            />
                          )}
                          Four Gospels
                        </span>
                        <span className="text-[0.7rem] text-muted-foreground">
                          {allGospelsOffline
                            ? "Saved offline"
                            : "Matthew – John (89 ch.)"}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={
                          Boolean(downloadingLabel) ||
                          !verseCounts ||
                          allNtOffline
                        }
                        onClick={() =>
                          void startDownload(
                            "New Testament",
                            testaments[1].books,
                          )
                        }
                        className="flex flex-col items-start gap-1 rounded-xl border border-border bg-card p-3 text-left transition-colors hover:border-primary/50 hover:bg-muted/40 disabled:opacity-60"
                      >
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                          {allNtOffline ? (
                            <Check
                              aria-hidden
                              className="size-3.5 text-primary"
                            />
                          ) : (
                            <HardDriveDownload
                              aria-hidden
                              className="size-3.5 text-primary"
                            />
                          )}
                          New Testament
                        </span>
                        <span className="text-[0.7rem] text-muted-foreground">
                          {allNtOffline
                            ? "Saved offline"
                            : "All 27 books (260 ch.)"}
                        </span>
                      </button>
                    </div>

                    {downloadingLabel && progress && (
                      <div className="rounded-xl border border-primary/30 bg-primary/5 p-3">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-medium text-foreground">
                            Downloading {downloadingLabel}… ({progress.done}/
                            {progress.total})
                          </span>
                          <button
                            type="button"
                            onClick={() => abortRef.current?.abort()}
                            className="text-xs font-medium text-muted-foreground hover:text-foreground"
                          >
                            Cancel
                          </button>
                        </div>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full bg-primary transition-all"
                            style={{
                              width: `${Math.round((progress.done / Math.max(1, progress.total)) * 100)}%`,
                            }}
                          />
                        </div>
                      </div>
                    )}

                    {offlineError && (
                      <p className="text-xs text-destructive">{offlineError}</p>
                    )}

                    {offlineBooks.length > 0 && (
                      <div className="space-y-2 border-t border-border/70 pt-3">
                        <div className="flex items-center justify-between">
                          <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                            Saved Books ({offlineBooks.length})
                          </h3>
                          <button
                            type="button"
                            onClick={() => void handleClearOffline()}
                            className="text-xs font-medium text-destructive hover:underline"
                          >
                            Clear all
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {offlineBooks.map((book) => (
                            <span
                              key={book}
                              className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1 text-xs font-medium"
                            >
                              {book}
                              <button
                                type="button"
                                onClick={() => void handleRemoveOffline(book)}
                                aria-label={`Remove ${book} from offline cache`}
                                className="text-muted-foreground hover:text-destructive"
                              >
                                <X aria-hidden className="size-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
