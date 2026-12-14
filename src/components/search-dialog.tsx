"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { chapterHref, verseHash } from "@/components/verse-navigator";
import {
  loadSearchBucket,
  type SearchBookTuple,
  type SearchBucketKey,
} from "@/lib/assets";
import { bookNames, type BookName, type Edition } from "@/lib/chapter";
import { cn } from "@/lib/utils";

type Scope = "all" | "nt" | "ot";

type SearchHit = {
  book: BookName;
  chapter: number;
  verse: number;
  ja: string;
  en: string;
  matchedIn: "ja" | "en";
};

const ALL_BUCKETS: SearchBucketKey[] = ["nt", "ot1", "ot2", "ot3", "ot4"];
const NT_BUCKETS: SearchBucketKey[] = ["nt"];
const OT_BUCKETS: SearchBucketKey[] = ["ot1", "ot2", "ot3", "ot4"];
const MAX_RESULTS = 60;

function hasJapanese(text: string): boolean {
  return /[\u3040-\u30ff\u3400-\u9fff\uF900-\uFAFF]/.test(text);
}

export function SearchDialog({
  open,
  onClose,
  editionId,
}: {
  open: boolean;
  onClose: () => void;
  editionId: Edition["id"];
}) {
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<Scope>("all");
  const [buckets, setBuckets] = useState<
    Partial<Record<SearchBucketKey, SearchBookTuple[]>>
  >({});
  const [loadError, setLoadError] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const requiredBuckets =
    scope === "nt" ? NT_BUCKETS : scope === "ot" ? OT_BUCKETS : ALL_BUCKETS;

  // Load search buckets progressively in parallel once opened.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoadError(false);

    for (const key of requiredBuckets) {
      if (buckets[key]) continue;
      loadSearchBucket(key)
        .then((data) => {
          if (!cancelled) {
            setBuckets((prev) => (prev[key] ? prev : { ...prev, [key]: data }));
          }
        })
        .catch(() => {
          if (!cancelled) setLoadError(true);
        });
    }
    return () => {
      cancelled = true;
    };
  }, [open, requiredBuckets, buckets]);

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  const loadedCount = requiredBuckets.filter((k) => Boolean(buckets[k])).length;
  const loading = loadedCount < requiredBuckets.length;

  const { hits, truncated } = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed) return { hits: [] as SearchHit[], truncated: false };
    const isJa = hasJapanese(trimmed);
    if (!isJa && trimmed.length < 2) {
      return { hits: [] as SearchHit[], truncated: false };
    }

    const needle = isJa ? trimmed : trimmed.toLowerCase();
    const results: SearchHit[] = [];
    let more = false;

    outer: for (const key of requiredBuckets) {
      const books = buckets[key];
      if (!books) continue;
      for (const [bookIndex, chapters] of books) {
        const book = bookNames[bookIndex];
        for (let chIdx = 0; chIdx < chapters.length; chIdx++) {
          const [jaVerses, kjvTexts] = chapters[chIdx];
          if (isJa) {
            for (const [verseNum, jaText] of jaVerses) {
              if (jaText.includes(needle)) {
                results.push({
                  book,
                  chapter: chIdx + 1,
                  verse: verseNum,
                  ja: jaText,
                  en: kjvTexts[verseNum - 1] ?? "",
                  matchedIn: "ja",
                });
                if (results.length >= MAX_RESULTS) {
                  more = true;
                  break outer;
                }
              }
            }
          } else {
            for (let vIdx = 0; vIdx < kjvTexts.length; vIdx++) {
              const enText = kjvTexts[vIdx];
              if (enText.toLowerCase().includes(needle)) {
                const verseNum = vIdx + 1;
                const jaEntry = jaVerses.find(([n]) => n === verseNum) ?? jaVerses[0];
                results.push({
                  book,
                  chapter: chIdx + 1,
                  verse: verseNum,
                  ja: jaEntry?.[1] ?? "",
                  en: enText,
                  matchedIn: "en",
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
  }, [buckets, query, requiredBuckets]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search scripture"
      className="fixed inset-0 z-50 flex items-start justify-center bg-foreground/25 p-3 pt-[min(12vh,5rem)] backdrop-blur-[2px] sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[min(78dvh,38rem)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border bg-popover text-popover-foreground shadow-2xl">
        <div className="flex items-center gap-2 border-b border-border px-3.5 py-2.5 sm:px-4">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search Japanese (e.g. 太初, 愛) or English KJV…"
            aria-label="Search Japanese or English scripture"
            className="h-9 w-full min-w-0 bg-transparent text-base outline-none placeholder:text-muted-foreground sm:text-sm"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-muted/35 px-3.5 py-2 text-xs sm:px-4">
          <div className="inline-flex gap-1 rounded-lg bg-muted p-0.5" role="group" aria-label="Search scope">
            {(
              [
                ["all", "All (66)"],
                ["nt", "New Testament"],
                ["ot", "Old Testament"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={scope === id}
                onClick={() => setScope(id)}
                className={cn(
                  "rounded-md px-2.5 py-1 font-medium transition-colors",
                  scope === id
                    ? "bg-popover text-primary shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <span className="text-muted-foreground tabular-nums">
            {loadError
              ? "Search index failed to load"
              : loading
                ? `Loading index (${loadedCount}/${requiredBuckets.length})…`
                : query.trim()
                  ? `${hits.length}${truncated ? "+" : ""} matches`
                  : "31,102 verses indexed"}
          </span>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2 sm:p-3">
          {!query.trim() ? (
            <p className="px-2 py-8 text-center text-sm text-muted-foreground">
              Type Japanese kanji/kana or an English phrase to search the entire Bible.
            </p>
          ) : !hasJapanese(query.trim()) && query.trim().length < 2 ? (
            <p className="px-2 py-8 text-center text-sm text-muted-foreground">
              Type at least 2 characters for English search.
            </p>
          ) : hits.length === 0 ? (
            <p className="px-2 py-8 text-center text-sm text-muted-foreground">
              {loading ? "Searching…" : "No matching verses found."}
            </p>
          ) : (
            <ul className="space-y-1">
              {hits.map((hit) => (
                <li key={`${hit.book}-${hit.chapter}-${hit.verse}`}>
                  <Link
                    href={
                      chapterHref(hit.book, hit.chapter, editionId) +
                      verseHash(hit.verse)
                    }
                    prefetch={false}
                    onNavigate={onClose}
                    className="block rounded-xl px-3 py-2.5 transition-colors hover:bg-muted/80 focus-visible:bg-muted/80 focus-visible:outline-none"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-primary">
                        {hit.book} {hit.chapter}:{hit.verse}
                      </span>
                    </div>
                    <p
                      lang="ja"
                      className="mt-1 line-clamp-2 font-serif text-sm leading-relaxed text-foreground"
                    >
                      <HighlightedText
                        text={hit.ja}
                        query={hit.matchedIn === "ja" ? query.trim() : ""}
                      />
                    </p>
                    <p
                      lang="en"
                      className="mt-0.5 line-clamp-2 font-en-serif text-xs leading-relaxed text-muted-foreground"
                    >
                      <HighlightedText
                        text={hit.en}
                        query={hit.matchedIn === "en" ? query.trim() : ""}
                      />
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function HighlightedText({ text, query }: { text: string; query: string }) {
  if (!query) return text;
  const lower = text.toLowerCase();
  const needle = query.toLowerCase();
  const idx = lower.indexOf(needle);
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="rounded-xs bg-secondary px-0.5 text-secondary-foreground">
        {text.slice(idx, idx + query.length)}
      </mark>
      {text.slice(idx + query.length)}
    </>
  );
}
