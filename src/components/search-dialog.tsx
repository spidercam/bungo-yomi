"use client";

import { Dialog } from "@base-ui/react/dialog";
import { ArrowRight, RotateCw, Search, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type * as React from "react";
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import japaneseNames from "@/data/japanese-book-names.json";
import {
  loadBsbSearchBucket,
  loadMeijiNtSearch,
  loadNtReadingsSearch,
  loadSearchBucket,
  loadVerseCounts,
  type SearchBookTuple,
  type SearchBsbBookTuple,
  type SearchBucketKey,
  type SearchJaBookTuple,
} from "@/lib/assets";
import {
  type BookName,
  bookNames,
  chapterHref,
  findMatchingJaVerse,
  normalizeForHighlight,
  normalizeJapaneseSearch,
  type ParsedReference,
  parseVerseReference,
  splitSearchTerms,
  type Translation,
  testamentFor,
  testaments,
  verseHash,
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
const RESULTS_PAGE_SIZE = 60;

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
  const [resultLimit, setResultLimit] = useState(RESULTS_PAGE_SIZE);
  const [verseCounts, setVerseCounts] = useState<Record<
    BookName,
    number[]
  > | null>(null);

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
      loadVerseCounts()
        .then(setVerseCounts)
        .catch(() => {});
    }
  }, [open, activeTranslation, preferMeiji]);

  const requiredBuckets =
    scope === "nt" ? NT_BUCKETS : scope === "ot" ? OT_BUCKETS : ALL_BUCKETS;
  const trimmedQuery = query.trim();
  const deferredQuery = useDeferredValue(trimmedQuery);
  const isJaQuery = hasJapanese(deferredQuery);
  const needsMeijiNt = searchJaEdition === "meiji" && scope !== "ot";
  const needsBsb = searchTranslation === "BSB";
  const needsReadings =
    isJaQuery &&
    hasKana(deferredQuery) &&
    searchJaEdition === "taisho" &&
    scope !== "ot";

  const referenceJump = useMemo<ParsedReference | null>(() => {
    if (!trimmedQuery || !verseCounts) return null;
    return parseVerseReference(trimmedQuery, verseCounts, japaneseNames);
  }, [trimmedQuery, verseCounts]);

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

  const searchTerms = useMemo(
    () => splitSearchTerms(deferredQuery),
    [deferredQuery],
  );

  const { hits, truncated } = useMemo(() => {
    if (!deferredQuery || searchTerms.length === 0) {
      return { hits: [] as SearchHit[], truncated: false };
    }
    if (!isJaQuery && deferredQuery.length < 2) {
      return { hits: [] as SearchHit[], truncated: false };
    }

    const enNeedles = isJaQuery
      ? []
      : searchTerms.map((term) => term.toLowerCase());
    const jaNeedles = isJaQuery
      ? searchTerms.map((term) => normalizeForHighlight(term))
      : [];
    const kanaNeedles = needsReadings
      ? searchTerms.map((term) => normalizeJapaneseSearch(term))
      : [];
    const results: SearchHit[] = [];
    let more = false;

    outer: for (const key of requiredBuckets) {
      const books = buckets[key];
      if (!books) continue;
      for (const [bookIndex, chapters] of books) {
        const book = bookNames[bookIndex];
        const isNt = key === "nt";
        const meijiChapters =
          isNt && searchJaEdition === "meiji"
            ? meijiByBook?.get(bookIndex)
            : undefined;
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
              const normalizedSurface = normalizeForHighlight(jaText);
              const surfaceHit = jaNeedles.every((needle) =>
                normalizedSurface.includes(needle),
              );
              let readingTextMatch: string | undefined;

              if (!surfaceHit && kanaNeedles.length > 0 && readingVerses) {
                const readingEntry = readingVerses[vPos];
                if (readingEntry) {
                  const normalizedReading = normalizeJapaneseSearch(
                    readingEntry[1],
                  );
                  if (
                    kanaNeedles.every((needle) =>
                      normalizedReading.includes(needle),
                    )
                  ) {
                    readingTextMatch = readingEntry[1];
                  }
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
                if (results.length >= resultLimit) {
                  more = true;
                  break outer;
                }
              }
            }
          } else {
            for (let vIdx = 0; vIdx < enTexts.length; vIdx++) {
              const enText = enTexts[vIdx];
              if (!enText) continue;
              const lower = enText.toLowerCase();
              if (enNeedles.every((needle) => lower.includes(needle))) {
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
                if (results.length >= resultLimit) {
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
    deferredQuery,
    isJaQuery,
    meijiByBook,
    needsBsb,
    needsReadings,
    readingsByBook,
    requiredBuckets,
    resultLimit,
    searchJaEdition,
    searchTerms,
  ]);

  useEffect(() => {
    setActiveIndex(0);
    setResultLimit(RESULTS_PAGE_SIZE);
  }, [query, scope, searchTranslation, searchJaEdition]);

  const navigateToReference = useCallback(
    (ref: ParsedReference) => {
      onClose();
      const targetVerse = ref.verse ?? 1;
      const openInMeiji =
        searchJaEdition === "meiji" && testamentFor(ref.book) === testaments[1];
      if (
        ref.book === currentBook &&
        ref.chapter === currentChapter &&
        openInMeiji === preferMeiji
      ) {
        onSelectVerse(targetVerse);
        return;
      }
      router.push(
        chapterHref(ref.book, ref.chapter, openInMeiji) +
          verseHash(targetVerse),
      );
    },
    [
      currentBook,
      currentChapter,
      onClose,
      onSelectVerse,
      preferMeiji,
      router,
      searchJaEdition,
    ],
  );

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

  const totalNavigable = hits.length + (referenceJump ? 1 : 0);

  const handleInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || totalNavigable === 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      const next = (activeIndex + 1) % totalNavigable;
      setActiveIndex(next);
      listRef.current?.children[next]?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      const next = (activeIndex - 1 + totalNavigable) % totalNavigable;
      setActiveIndex(next);
      listRef.current?.children[next]?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (referenceJump && activeIndex === 0) {
        navigateToReference(referenceJump);
        return;
      }
      const hitIdx = referenceJump ? activeIndex - 1 : activeIndex;
      const selected = hits[hitIdx];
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
              placeholder={`Jump to verse (John 3:16, 創世記 1:1) or search Japanese / ${searchTranslation}…`}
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
                Jump directly to a passage (e.g.{" "}
                <span className="font-medium text-foreground/85">
                  John 3:16
                </span>
                ,{" "}
                <span lang="ja" className="font-serif text-foreground/85">
                  創世記 1:1
                </span>
                ) or search kanji, kana readings (
                <span lang="ja" className="font-serif text-foreground/85">
                  はじめ
                </span>
                ), or {searchTranslation} English (multi-word supported). Use{" "}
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
            ) : !referenceJump && !isJaQuery && trimmedQuery.length < 2 ? (
              <p className="px-2 py-8 text-center text-sm text-muted-foreground">
                Type at least 2 characters for English search.
              </p>
            ) : !referenceJump && hits.length === 0 ? (
              <p className="px-2 py-8 text-center text-sm text-muted-foreground">
                {loading ? "Searching…" : "No matching verses found."}
              </p>
            ) : (
              <>
                <ul
                  id="search-results-list"
                  ref={listRef}
                  aria-label="Search results"
                  className="space-y-1"
                >
                  {referenceJump && (
                    <li id="search-hit-ref">
                      <Link
                        href={
                          chapterHref(
                            referenceJump.book,
                            referenceJump.chapter,
                            searchJaEdition === "meiji" &&
                              testamentFor(referenceJump.book) ===
                                testaments[1],
                          ) + verseHash(referenceJump.verse ?? 1)
                        }
                        prefetch={false}
                        aria-current={activeIndex === 0 ? "true" : undefined}
                        onMouseEnter={() => setActiveIndex(0)}
                        onNavigate={(event) => {
                          onClose();
                          const openInMeiji =
                            searchJaEdition === "meiji" &&
                            testamentFor(referenceJump.book) === testaments[1];
                          if (
                            referenceJump.book === currentBook &&
                            referenceJump.chapter === currentChapter &&
                            openInMeiji === preferMeiji
                          ) {
                            event.preventDefault();
                            onSelectVerse(referenceJump.verse ?? 1);
                          }
                        }}
                        className={cn(
                          "flex items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary/5 px-3 py-2.5 transition-colors focus-visible:outline-none",
                          activeIndex === 0
                            ? "bg-primary/10 ring-1 ring-primary/40"
                            : "hover:bg-primary/10",
                        )}
                      >
                        <div className="min-w-0">
                          <span className="text-[0.65rem] font-semibold tracking-wider text-primary uppercase">
                            Jump to passage
                          </span>
                          <p className="mt-0.5 text-sm font-semibold text-foreground">
                            {referenceJump.book} {referenceJump.chapter}
                            {referenceJump.verse !== undefined
                              ? `:${referenceJump.verse}`
                              : ""}
                            <span
                              lang="ja"
                              className="ml-2 font-serif text-xs font-normal text-muted-foreground"
                            >
                              {japaneseNames[referenceJump.book]}
                            </span>
                          </p>
                        </div>
                        <ArrowRight
                          aria-hidden
                          className="size-4 shrink-0 text-primary"
                        />
                      </Link>
                    </li>
                  )}

                  {hits.map((hit, idx) => {
                    const navIdx = referenceJump ? idx + 1 : idx;
                    const isSameChapter =
                      hit.book === currentBook &&
                      hit.chapter === currentChapter &&
                      hit.openInMeiji === preferMeiji;
                    const verseLabel = hit.endVerse
                      ? `${hit.verse}–${hit.endVerse}`
                      : String(hit.verse);
                    const selected = navIdx === activeIndex;

                    return (
                      <li
                        key={`${hit.book}-${hit.chapter}-${hit.verse}`}
                        id={`search-hit-${idx}`}
                      >
                        <Link
                          href={
                            chapterHref(
                              hit.book,
                              hit.chapter,
                              hit.openInMeiji,
                            ) + verseHash(hit.verse)
                          }
                          prefetch={false}
                          aria-current={selected ? "true" : undefined}
                          onMouseEnter={() => setActiveIndex(navIdx)}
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
                              terms={hit.matchedIn === "ja" ? searchTerms : []}
                            />
                          </p>
                          {hit.readingMatch && (
                            <p
                              lang="ja"
                              className="mt-0.5 line-clamp-1 font-serif text-xs text-muted-foreground"
                            >
                              <HighlightedText
                                text={hit.readingMatch}
                                terms={searchTerms}
                              />
                            </p>
                          )}
                          <p
                            lang="en"
                            className="mt-0.5 line-clamp-2 font-en-serif text-xs leading-relaxed text-muted-foreground"
                          >
                            <HighlightedText
                              text={hit.en}
                              terms={hit.matchedIn === "en" ? searchTerms : []}
                            />
                          </p>
                        </Link>
                      </li>
                    );
                  })}
                </ul>

                {truncated && (
                  <div className="mt-2 flex justify-center pb-1">
                    <button
                      type="button"
                      onClick={() =>
                        setResultLimit((prev) => prev + RESULTS_PAGE_SIZE)
                      }
                      className="rounded-lg border border-border bg-card px-3.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/50 hover:bg-muted"
                    >
                      Show more matches
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function HighlightedText({ text, terms }: { text: string; terms: string[] }) {
  if (terms.length === 0) return text;
  const normalized = normalizeForHighlight(text);
  const needles = terms
    .map((term) => normalizeForHighlight(term))
    .filter(Boolean);
  if (needles.length === 0) return text;

  const findNext = (
    haystack: string,
    from: number,
  ): { idx: number; len: number } | null => {
    let bestIdx = -1;
    let bestLen = 0;
    for (const needle of needles) {
      const idx = haystack.indexOf(needle, from);
      if (
        idx !== -1 &&
        (bestIdx === -1 ||
          idx < bestIdx ||
          (idx === bestIdx && needle.length > bestLen))
      ) {
        bestIdx = idx;
        bestLen = needle.length;
      }
    }
    return bestIdx === -1 ? null : { idx: bestIdx, len: bestLen };
  };

  const firstMatch = findNext(normalized, 0);
  if (!firstMatch) return text;

  // If the first match is deep into a long verse, excerpt around it so
  // line-clamp-2 never clips the matched phrase out of view.
  const WINDOW_BEFORE = 36;
  let displayText = text;
  let displayNorm = normalized;
  let prefix = "";
  if (firstMatch.idx > 72) {
    const start = Math.max(0, firstMatch.idx - WINDOW_BEFORE);
    displayText = text.slice(start);
    displayNorm = normalized.slice(start);
    prefix = "…";
  }

  const parts: React.ReactNode[] = [];
  let cursor = 0;
  let match = findNext(displayNorm, cursor);
  let key = 0;

  while (match) {
    if (match.idx > cursor) {
      parts.push(displayText.slice(cursor, match.idx));
    }
    parts.push(
      <mark
        key={key++}
        className="rounded-xs bg-secondary px-0.5 text-secondary-foreground"
      >
        {displayText.slice(match.idx, match.idx + match.len)}
      </mark>,
    );
    cursor = match.idx + match.len;
    match = findNext(displayNorm, cursor);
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
