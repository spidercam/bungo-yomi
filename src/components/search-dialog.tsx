"use client";

import type * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { RotateCw, Search, X } from "lucide-react";
import {
  loadBsbSearchBucket,
  loadMeijiNtSearch,
  loadNtReadingsSearch,
  loadSearchBucket,
  type SearchBookTuple,
  type SearchBsbBookTuple,
  type SearchBucketKey,
  type SearchJaBookTuple,
} from "@/lib/assets";
import {
  bookNames,
  chapterHref,
  findMatchingJaVerse,
  normalizeJapaneseSearch,
  verseHash,
  type BookName,
  type Translation,
} from "@/lib/chapter";
import { cn } from "@/lib/utils";

type Scope = "all" | "nt" | "ot";
type SearchJaEdition = "taisho" | "meiji";

type SearchHit = {
  book: BookName;
  chapter: number;
  verse: number;
  endVerse?: number;
  ja: string;
  en: string;
  readingMatch?: string;
  matchedIn: "ja" | "en" | "reading";
  openInMeiji: boolean;
};

const ALL_BUCKETS: SearchBucketKey[] = ["nt", "ot1", "ot2", "ot3", "ot4"];
const NT_BUCKETS: SearchBucketKey[] = ["nt"];
const OT_BUCKETS: SearchBucketKey[] = ["ot1", "ot2", "ot3", "ot4"];
const MAX_RESULTS = 60;

function hasJapanese(text: string): boolean {
  return /[\u3040-\u30ff\u3400-\u9fff\uF900-\uFAFF]/.test(text);
}

function hasKana(text: string): boolean {
  return /[\u3040-\u30ff]/.test(text);
}

export function SearchDialog({
  open,
  onClose,
  triggerRef,
  currentBook,
  currentChapter,
  preferMeiji,
  activeTranslation,
  onSelectVerse,
}: {
  open: boolean;
  onClose: () => void;
  triggerRef: React.RefObject<HTMLElement | null>;
  currentBook: BookName;
  currentChapter: number;
  preferMeiji: boolean;
  activeTranslation: Translation;
  onSelectVerse: (verse: number) => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<Scope>("all");
  const [searchTranslation, setSearchTranslation] =
    useState<Translation>(activeTranslation);
  const [searchJaEdition, setSearchJaEdition] = useState<SearchJaEdition>(
    preferMeiji ? "meiji" : "taisho",
  );

  const [buckets, setBuckets] = useState<
    Partial<Record<SearchBucketKey, SearchBookTuple[]>>
  >({});
  const [bsbBuckets, setBsbBuckets] = useState<
    Partial<Record<SearchBucketKey, SearchBsbBookTuple[]>>
  >({});
  const [meijiNtBooks, setMeijiNtBooks] = useState<SearchJaBookTuple[] | null>(
    null,
  );
  const [ntReadingBooks, setNtReadingBooks] = useState<
    SearchJaBookTuple[] | null
  >(null);

  const [loadError, setLoadError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const loadedKeysRef = useRef(new Set<SearchBucketKey>());
  const loadedBsbKeysRef = useRef(new Set<SearchBucketKey>());
  const loadedMeijiRef = useRef(false);
  const loadedReadingsRef = useRef(false);

  // Sync default search filters to the reader's active translation/edition on open
  useEffect(() => {
    if (open) {
      setSearchTranslation(activeTranslation);
      setSearchJaEdition(preferMeiji ? "meiji" : "taisho");
    }
  }, [open, activeTranslation, preferMeiji]);

  const requiredBuckets =
    scope === "nt" ? NT_BUCKETS : scope === "ot" ? OT_BUCKETS : ALL_BUCKETS;
  const trimmedQuery = query.trim();
  const isJaQuery = hasJapanese(trimmedQuery);
  const needsMeijiNt = searchJaEdition === "meiji" && scope !== "ot";
  const needsBsb = searchTranslation === "BSB";
  const needsReadings =
    isJaQuery &&
    hasKana(trimmedQuery) &&
    searchJaEdition === "taisho" &&
    scope !== "ot";

  // Load core search buckets progressively without cancelling in-flight requests
  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoadError(false);

    for (const key of requiredBuckets) {
      if (loadedKeysRef.current.has(key)) continue;
      loadSearchBucket(key)
        .then((data) => {
          loadedKeysRef.current.add(key);
          if (active) {
            setBuckets((prev) => (prev[key] ? prev : { ...prev, [key]: data }));
          }
        })
        .catch(() => {
          if (active) setLoadError(true);
        });
    }
    return () => {
      active = false;
    };
  }, [open, requiredBuckets, retryCount]);

  // Lazy-load BSB search buckets only when BSB search is selected
  useEffect(() => {
    if (!open || !needsBsb) return;
    let active = true;
    setLoadError(false);

    for (const key of requiredBuckets) {
      if (loadedBsbKeysRef.current.has(key)) continue;
      loadBsbSearchBucket(key)
        .then((data) => {
          loadedBsbKeysRef.current.add(key);
          if (active) {
            setBsbBuckets((prev) =>
              prev[key] ? prev : { ...prev, [key]: data },
            );
          }
        })
        .catch(() => {
          if (active) setLoadError(true);
        });
    }
    return () => {
      active = false;
    };
  }, [open, needsBsb, requiredBuckets, retryCount]);

  // Lazy-load Meiji NT search index only when Meiji NT is selected
  useEffect(() => {
    if (!open || !needsMeijiNt || loadedMeijiRef.current) return;
    let active = true;
    setLoadError(false);

    loadMeijiNtSearch()
      .then((data) => {
        loadedMeijiRef.current = true;
        if (active) setMeijiNtBooks(data);
      })
      .catch(() => {
        if (active) setLoadError(true);
      });
    return () => {
      active = false;
    };
  }, [open, needsMeijiNt, retryCount]);

  // Lazy-load NT furigana reading index only when the query contains kana
  useEffect(() => {
    if (!open || !needsReadings || loadedReadingsRef.current) return;
    let active = true;

    loadNtReadingsSearch()
      .then((data) => {
        loadedReadingsRef.current = true;
        if (active) setNtReadingBooks(data);
      })
      .catch(() => {
        // Non-fatal: plain text search still works even if readings fail
      });
    return () => {
      active = false;
    };
  }, [open, needsReadings, retryCount]);

  const coreLoaded = requiredBuckets.filter((k) => Boolean(buckets[k])).length;
  const bsbLoaded = needsBsb
    ? requiredBuckets.filter((k) => Boolean(bsbBuckets[k])).length
    : 0;
  const totalExpected =
    requiredBuckets.length +
    (needsBsb ? requiredBuckets.length : 0) +
    (needsMeijiNt ? 1 : 0);
  const totalLoaded =
    coreLoaded + bsbLoaded + (needsMeijiNt && meijiNtBooks ? 1 : 0);
  const loading = !loadError && totalLoaded < totalExpected;

  const meijiByBook = useMemo(() => {
    if (!meijiNtBooks) return null;
    return new Map(meijiNtBooks);
  }, [meijiNtBooks]);

  const readingsByBook = useMemo(() => {
    if (!ntReadingBooks) return null;
    return new Map(ntReadingBooks);
  }, [ntReadingBooks]);

  const bsbByBook = useMemo(() => {
    const map = new Map<number, string[][]>();
    for (const key of requiredBuckets) {
      const books = bsbBuckets[key];
      if (!books) continue;
      for (const [bookIndex, chapters] of books) {
        map.set(bookIndex, chapters);
      }
    }
    return map;
  }, [bsbBuckets, requiredBuckets]);

  const { hits, truncated } = useMemo(() => {
    if (!trimmedQuery) return { hits: [] as SearchHit[], truncated: false };
    if (!isJaQuery && trimmedQuery.length < 2) {
      return { hits: [] as SearchHit[], truncated: false };
    }

    const needle = isJaQuery ? trimmedQuery : trimmedQuery.toLowerCase();
    const kanaNeedle = needsReadings
      ? normalizeJapaneseSearch(trimmedQuery)
      : "";
    const results: SearchHit[] = [];
    let more = false;

    outer: for (const key of requiredBuckets) {
      const books = buckets[key];
      if (!books) continue;
      for (const [bookIndex, chapters] of books) {
        const book = bookNames[bookIndex];
        const isNt = key === "nt";
        const meijiChapters =
          isNt && searchJaEdition === "meiji" ? meijiByBook?.get(bookIndex) : undefined;
        const readingChapters =
          isNt && needsReadings ? readingsByBook?.get(bookIndex) : undefined;
        const bsbBookChapters = needsBsb ? bsbByBook.get(bookIndex) : undefined;

        for (let chIdx = 0; chIdx < chapters.length; chIdx++) {
          const [defaultJaVerses, kjvTexts] = chapters[chIdx];
          const jaVerses = meijiChapters?.[chIdx] ?? defaultJaVerses;
          const enTexts = bsbBookChapters?.[chIdx] ?? kjvTexts;
          const readingVerses = readingChapters?.[chIdx];

          if (isJaQuery) {
            for (let vPos = 0; vPos < jaVerses.length; vPos++) {
              const [verseNum, jaText, endVerse] = jaVerses[vPos];
              const surfaceHit = jaText.includes(needle);
              let readingTextMatch: string | undefined;

              if (!surfaceHit && kanaNeedle && readingVerses) {
                const readingEntry = readingVerses[vPos];
                if (
                  readingEntry &&
                  normalizeJapaneseSearch(readingEntry[1]).includes(kanaNeedle)
                ) {
                  readingTextMatch = readingEntry[1];
                }
              }

              if (surfaceHit || readingTextMatch) {
                results.push({
                  book,
                  chapter: chIdx + 1,
                  verse: verseNum,
                  endVerse,
                  ja: jaText,
                  en: enTexts[verseNum - 1] ?? "",
                  readingMatch: readingTextMatch,
                  matchedIn: surfaceHit ? "ja" : "reading",
                  openInMeiji: isNt && searchJaEdition === "meiji",
                });
                if (results.length >= MAX_RESULTS) {
                  more = true;
                  break outer;
                }
              }
            }
          } else {
            for (let vIdx = 0; vIdx < enTexts.length; vIdx++) {
              const enText = enTexts[vIdx];
              if (enText?.toLowerCase().includes(needle)) {
                const verseNum = vIdx + 1;
                const jaEntry = findMatchingJaVerse(jaVerses, verseNum);
                results.push({
                  book,
                  chapter: chIdx + 1,
                  verse: verseNum,
                  ja: jaEntry?.[1] ?? "",
                  en: enText,
                  matchedIn: "en",
                  openInMeiji: isNt && searchJaEdition === "meiji",
                });
                if (results.length >= MAX_RESULTS) {
                  more = true;
                  break outer;
                }
              }
            }
          }
        }
      }
    }

    return { hits: results, truncated: more };
  }, [
    bsbByBook,
    buckets,
    isJaQuery,
    meijiByBook,
    needsBsb,
    needsReadings,
    readingsByBook,
    requiredBuckets,
    searchJaEdition,
    trimmedQuery,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, scope, searchTranslation, searchJaEdition]);

  const navigateToHit = useCallback(
    (hit: SearchHit) => {
      onClose();
      if (
        hit.book === currentBook &&
        hit.chapter === currentChapter &&
        hit.openInMeiji === preferMeiji
      ) {
        onSelectVerse(hit.verse);
        return;
      }
      router.push(
        chapterHref(hit.book, hit.chapter, hit.openInMeiji) +
          verseHash(hit.verse),
      );
    },
    [currentBook, currentChapter, onClose, onSelectVerse, preferMeiji, router],
  );

  const handleInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || hits.length === 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      const next = (activeIndex + 1) % hits.length;
      setActiveIndex(next);
      listRef.current?.children[next]?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      const next = (activeIndex - 1 + hits.length) % hits.length;
      setActiveIndex(next);
      listRef.current?.children[next]?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "Enter") {
      event.preventDefault();
      const selected = hits[activeIndex];
      if (selected) navigateToHit(selected);
    }
  };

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
          initialFocus={inputRef}
          finalFocus={triggerRef}
          aria-label="Search scripture"
          className="fixed top-[min(10vh,4.5rem)] left-1/2 z-50 flex max-h-[min(80dvh,40rem)] w-[min(44rem,calc(100vw-1.5rem))] -translate-x-1/2 flex-col overflow-hidden rounded-2xl border border-border bg-popover text-popover-foreground shadow-2xl outline-none transition-all duration-150 data-ending-style:scale-98 data-ending-style:opacity-0 data-starting-style:scale-98 data-starting-style:opacity-0"
        >
          <Dialog.Title className="sr-only">Search scripture</Dialog.Title>

          <div className="flex items-center gap-2 border-b border-border px-3.5 py-2.5 sm:px-4">
            <Search
              aria-hidden
              className="size-4 shrink-0 text-muted-foreground"
            />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder={`Search Japanese (e.g. 太初, はじめ) or English (${searchTranslation})…`}
              aria-label="Search Japanese or English scripture"
              aria-controls="search-results-list"
              className="h-9 w-full min-w-0 bg-transparent text-base outline-none placeholder:text-muted-foreground sm:text-sm"
            />
            <Dialog.Close
              aria-label="Close search"
              className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              <X aria-hidden className="size-4" />
            </Dialog.Close>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-muted/35 px-3.5 py-2 text-xs sm:px-4">
            <div className="flex flex-wrap items-center gap-2">
              <div
                className="inline-flex gap-0.5 rounded-lg bg-muted p-0.5"
                role="group"
                aria-label="Search scope"
              >
                {(
                  [
                    ["all", "All"],
                    ["nt", "NT"],
                    ["ot", "OT"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={scope === id}
                    onClick={() => setScope(id)}
                    className={cn(
                      "rounded-md px-2 py-1 font-medium transition-colors",
                      scope === id
                        ? "bg-popover text-primary shadow-xs"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {scope !== "ot" && (
                <div
                  className="inline-flex gap-0.5 rounded-lg bg-muted p-0.5"
                  role="group"
                  aria-label="New Testament Japanese edition"
                >
                  {(
                    [
                      ["taisho", "Taishō"],
                      ["meiji", "Meiji"],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={searchJaEdition === id}
                      onClick={() => setSearchJaEdition(id)}
                      className={cn(
                        "rounded-md px-2 py-1 font-medium transition-colors",
                        searchJaEdition === id
                          ? "bg-popover text-primary shadow-xs"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}

              <div
                className="inline-flex gap-0.5 rounded-lg bg-muted p-0.5"
                role="group"
                aria-label="English translation"
              >
                {(["KJV", "BSB"] as const).map((id) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={searchTranslation === id}
                    onClick={() => setSearchTranslation(id)}
                    className={cn(
                      "rounded-md px-2 py-1 font-medium transition-colors",
                      searchTranslation === id
                        ? "bg-popover text-primary shadow-xs"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {id}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 text-muted-foreground tabular-nums">
              {loadError ? (
                <>
                  <span>Index failed</span>
                  <button
                    type="button"
                    onClick={() => setRetryCount((n) => n + 1)}
                    className="inline-flex items-center gap-1 rounded border border-border bg-popover px-2 py-0.5 font-medium text-foreground hover:bg-muted"
                  >
                    <RotateCw aria-hidden className="size-3" />
                    Retry
                  </button>
                </>
              ) : loading ? (
                <span>
                  Loading ({totalLoaded}/{totalExpected})…
                </span>
              ) : trimmedQuery ? (
                <span>
                  {hits.length}
                  {truncated ? "+" : ""} matches
                </span>
              ) : (
                <span>31,102 verses</span>
              )}
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2 sm:p-3">
            {!trimmedQuery ? (
              <p className="px-2 py-8 text-center text-sm text-muted-foreground">
                Search kanji, NT furigana readings (e.g.{" "}
                <span lang="ja" className="font-serif text-foreground/85">
                  はじめ
                </span>
                ), or {searchTranslation} English across the Bible. Use{" "}
                <kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono text-[0.7rem]">
                  ↑
                </kbd>{" "}
                /{" "}
                <kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono text-[0.7rem]">
                  ↓
                </kbd>{" "}
                and{" "}
                <kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono text-[0.7rem]">
                  Enter
                </kbd>{" "}
                to jump.
              </p>
            ) : !isJaQuery && trimmedQuery.length < 2 ? (
              <p className="px-2 py-8 text-center text-sm text-muted-foreground">
                Type at least 2 characters for English search.
              </p>
            ) : hits.length === 0 ? (
              <p className="px-2 py-8 text-center text-sm text-muted-foreground">
                {loading ? "Searching…" : "No matching verses found."}
              </p>
            ) : (
              <ul
                id="search-results-list"
                ref={listRef}
                aria-label="Search results"
                className="space-y-1"
              >
                {hits.map((hit, idx) => {
                  const isSameChapter =
                    hit.book === currentBook &&
                    hit.chapter === currentChapter &&
                    hit.openInMeiji === preferMeiji;
                  const verseLabel = hit.endVerse
                    ? `${hit.verse}–${hit.endVerse}`
                    : String(hit.verse);
                  const selected = idx === activeIndex;

                  return (
                    <li
                      key={`${hit.book}-${hit.chapter}-${hit.verse}`}
                      id={`search-hit-${idx}`}
                    >
                      <Link
                        href={
                          chapterHref(hit.book, hit.chapter, hit.openInMeiji) +
                          verseHash(hit.verse)
                        }
                        prefetch={false}
                        aria-current={selected ? "true" : undefined}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onNavigate={(event) => {
                          onClose();
                          if (isSameChapter) {
                            event.preventDefault();
                            onSelectVerse(hit.verse);
                          }
                        }}
                        className={cn(
                          "block rounded-xl px-3 py-2.5 transition-colors focus-visible:outline-none",
                          selected
                            ? "bg-muted/90 ring-1 ring-primary/30"
                            : "hover:bg-muted/75 focus-visible:bg-muted/80",
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-primary">
                            {hit.book} {hit.chapter}:{verseLabel}
                          </span>
                          {hit.matchedIn === "reading" && (
                            <span className="rounded bg-secondary px-1.5 py-0.5 text-[0.65rem] font-medium text-secondary-foreground">
                              Reading match
                            </span>
                          )}
                        </div>
                        <p
                          lang="ja"
                          className="mt-1 line-clamp-2 font-serif text-sm leading-relaxed text-foreground"
                        >
                          <HighlightedText
                            text={hit.ja}
                            query={hit.matchedIn === "ja" ? trimmedQuery : ""}
                          />
                        </p>
                        {hit.readingMatch && (
                          <p
                            lang="ja"
                            className="mt-0.5 line-clamp-1 font-serif text-xs text-muted-foreground"
                          >
                            <HighlightedText
                              text={hit.readingMatch}
                              query={trimmedQuery}
                            />
                          </p>
                        )}
                        <p
                          lang="en"
                          className="mt-0.5 line-clamp-2 font-en-serif text-xs leading-relaxed text-muted-foreground"
                        >
                          <HighlightedText
                            text={hit.en}
                            query={hit.matchedIn === "en" ? trimmedQuery : ""}
                          />
                        </p>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function HighlightedText({ text, query }: { text: string; query: string }) {
  if (!query) return text;
  const lower = text.toLowerCase();
  const needle = query.toLowerCase();
  const firstIdx = lower.indexOf(needle);
  if (firstIdx === -1) return text;

  // If the first match is deep into a long verse, excerpt around it so
  // line-clamp-2 never clips the matched phrase out of view.
  const WINDOW_BEFORE = 36;
  let displayText = text;
  let prefix = "";
  if (firstIdx > 72) {
    const start = Math.max(0, firstIdx - WINDOW_BEFORE);
    displayText = text.slice(start);
    prefix = "…";
  }

  const displayLower = displayText.toLowerCase();
  const parts: React.ReactNode[] = [];
  let cursor = 0;
  let matchIdx = displayLower.indexOf(needle, cursor);
  let key = 0;

  while (matchIdx !== -1) {
    if (matchIdx > cursor) {
      parts.push(displayText.slice(cursor, matchIdx));
    }
    parts.push(
      <mark
        key={key++}
        className="rounded-xs bg-secondary px-0.5 text-secondary-foreground"
      >
        {displayText.slice(matchIdx, matchIdx + query.length)}
      </mark>,
    );
    cursor = matchIdx + query.length;
    matchIdx = displayLower.indexOf(needle, cursor);
  }
  if (cursor < displayText.length) {
    parts.push(displayText.slice(cursor));
  }

  return (
    <>
      {prefix}
      {parts}
    </>
  );
}
