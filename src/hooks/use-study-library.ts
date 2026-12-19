"use client";

import { useCallback, useEffect, useState } from "react";
import { type BookName, bookNames, type Gloss } from "@/lib/chapter";
import type { SavedWord, VerseBookmark } from "@/lib/study-export";

export type { SavedWord, VerseBookmark };

export const BOOKMARKS_KEY = "seisho-study-bookmarks-v1";
export const VOCAB_KEY = "seisho-study-vocab-v1";

const listeners = new Set<() => void>();

function notifyListeners() {
  for (const listener of listeners) listener();
}

function isValidBook(name: unknown): name is BookName {
  return (
    typeof name === "string" && (bookNames as readonly string[]).includes(name)
  );
}

export function bookmarkId(
  book: BookName,
  chapter: number,
  verse: number,
): string {
  return `${book}:${chapter}:${verse}`;
}

export function readBookmarks(): VerseBookmark[] {
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is VerseBookmark =>
        typeof item === "object" &&
        item !== null &&
        isValidBook((item as VerseBookmark).book) &&
        Number.isInteger((item as VerseBookmark).chapter) &&
        (item as VerseBookmark).chapter >= 1 &&
        Number.isInteger((item as VerseBookmark).verse) &&
        (item as VerseBookmark).verse >= 1,
    );
  } catch {
    return [];
  }
}

export function readSavedWords(): SavedWord[] {
  try {
    const raw = localStorage.getItem(VOCAB_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedWord =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as SavedWord).key === "string" &&
        typeof (item as SavedWord).lemma === "string" &&
        Array.isArray((item as SavedWord).senses) &&
        isValidBook((item as SavedWord).book),
    );
  } catch {
    return [];
  }
}

function writeBookmarks(next: VerseBookmark[]) {
  try {
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
  } catch {
    // Storage unavailable
  }
  notifyListeners();
}

function writeSavedWords(next: SavedWord[]) {
  try {
    localStorage.setItem(VOCAB_KEY, JSON.stringify(next));
  } catch {
    // Storage unavailable
  }
  notifyListeners();
}

export function useStudyLibrary() {
  const [bookmarks, setBookmarks] = useState<VerseBookmark[]>([]);
  const [savedWords, setSavedWords] = useState<SavedWord[]>([]);

  useEffect(() => {
    const sync = () => {
      setBookmarks(readBookmarks());
      setSavedWords(readSavedWords());
    };
    sync();
    listeners.add(sync);
    window.addEventListener("storage", sync);
    return () => {
      listeners.delete(sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const toggleBookmark = useCallback(
    (entry: Omit<VerseBookmark, "savedAt">) => {
      const current = readBookmarks();
      const targetId = bookmarkId(entry.book, entry.chapter, entry.verse);
      const exists = current.some(
        (item) => bookmarkId(item.book, item.chapter, item.verse) === targetId,
      );
      const next = exists
        ? current.filter(
            (item) =>
              bookmarkId(item.book, item.chapter, item.verse) !== targetId,
          )
        : [{ ...entry, savedAt: Date.now() }, ...current];
      writeBookmarks(next);
    },
    [],
  );

  const removeBookmark = useCallback(
    (book: BookName, chapter: number, verse: number) => {
      const targetId = bookmarkId(book, chapter, verse);
      const next = readBookmarks().filter(
        (item) => bookmarkId(item.book, item.chapter, item.verse) !== targetId,
      );
      writeBookmarks(next);
    },
    [],
  );

  const toggleSavedWord = useCallback(
    (
      key: string,
      gloss: Gloss,
      context: { book: BookName; chapter: number; verse: number },
    ) => {
      const current = readSavedWords();
      const exists = current.some((word) => word.key === key);
      const next = exists
        ? current.filter((word) => word.key !== key)
        : [
            {
              key,
              lemma: gloss.lemma,
              reading: gloss.reading,
              pos: gloss.pos,
              senses: gloss.senses,
              source: gloss.source,
              note: gloss.note,
              book: context.book,
              chapter: context.chapter,
              verse: context.verse,
              savedAt: Date.now(),
            },
            ...current,
          ];
      writeSavedWords(next);
    },
    [],
  );

  const removeSavedWord = useCallback((key: string) => {
    const next = readSavedWords().filter((word) => word.key !== key);
    writeSavedWords(next);
  }, []);

  return {
    bookmarks,
    savedWords,
    toggleBookmark,
    removeBookmark,
    toggleSavedWord,
    removeSavedWord,
  };
}
