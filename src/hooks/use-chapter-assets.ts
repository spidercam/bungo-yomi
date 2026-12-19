"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  loadBookBsb,
  loadChapterGlosses,
  loadMeijiEdition,
} from "@/lib/assets";
import {
  type BookName,
  type ChapterTarget,
  type CompactEdition,
  type Gloss,
  testamentFor,
  testaments,
} from "@/lib/chapter";

export function useChapterAssets({
  book,
  chapterNumber,
  hasEditions,
  hasStudyAids,
  next,
  prefetchMeiji,
}: {
  book: BookName;
  chapterNumber: number;
  hasEditions: boolean;
  hasStudyAids: boolean;
  next?: ChapterTarget;
  prefetchMeiji?: boolean;
}) {
  const chapterKey = `${book}:${chapterNumber}`;
  const currentKeyRef = useRef(chapterKey);
  currentKeyRef.current = chapterKey;

  const [meijiEdition, setMeijiEdition] = useState<CompactEdition | null>(null);
  const [editionLoading, setEditionLoading] = useState(false);
  const [editionError, setEditionError] = useState(false);

  const [bsbChapter, setBsbChapter] = useState<string[] | null>(null);
  const [bsbLoading, setBsbLoading] = useState(false);
  const [bsbError, setBsbError] = useState(false);

  const [glosses, setGlosses] = useState<Record<string, Gloss> | null>(null);
  const [glossLoading, setGlossLoading] = useState(false);
  const [glossError, setGlossError] = useState(false);

  // Reset chapter-scoped lazy state when navigating between chapters
  useEffect(() => {
    setMeijiEdition(null);
    setEditionLoading(false);
    setEditionError(false);
    setBsbChapter(null);
    setBsbLoading(false);
    setBsbError(false);
    setGlosses(null);
    setGlossLoading(false);
    setGlossError(false);
  }, [chapterKey]);

  const ensureGlosses = useCallback(() => {
    if (!hasStudyAids) return;
    const requestKey = chapterKey;
    setGlossLoading(true);
    setGlossError(false);
    loadChapterGlosses(book, chapterNumber)
      .then((loaded) => {
        if (currentKeyRef.current !== requestKey) return;
        setGlosses(loaded);
        setGlossLoading(false);
      })
      .catch(() => {
        if (currentKeyRef.current !== requestKey) return;
        setGlossError(true);
        setGlossLoading(false);
      });
  }, [book, chapterKey, chapterNumber, hasStudyAids]);

  const ensureMeiji = useCallback(() => {
    if (!hasEditions) return;
    const requestKey = chapterKey;
    setEditionLoading(true);
    setEditionError(false);
    loadMeijiEdition(book, chapterNumber)
      .then((loaded) => {
        if (currentKeyRef.current !== requestKey) return;
        setMeijiEdition(loaded);
        setEditionLoading(false);
      })
      .catch(() => {
        if (currentKeyRef.current !== requestKey) return;
        setEditionError(true);
        setEditionLoading(false);
      });
  }, [book, chapterKey, chapterNumber, hasEditions]);

  const ensureBsb = useCallback(() => {
    const requestKey = chapterKey;
    setBsbLoading(true);
    setBsbError(false);
    loadBookBsb(book)
      .then((chapters) => {
        if (currentKeyRef.current !== requestKey) return;
        setBsbChapter(chapters[chapterNumber - 1] ?? null);
        setBsbLoading(false);
      })
      .catch(() => {
        if (currentKeyRef.current !== requestKey) return;
        setBsbError(true);
        setBsbLoading(false);
      });
  }, [book, chapterKey, chapterNumber]);

  // Warm chapter glosses during idle time so first word tap is instant
  useEffect(() => {
    if (!hasStudyAids) return;
    const requestKey = chapterKey;
    let cancelled = false;
    const warm = () => {
      if (cancelled || currentKeyRef.current !== requestKey) return;
      loadChapterGlosses(book, chapterNumber)
        .then((loaded) => {
          if (!cancelled && currentKeyRef.current === requestKey) {
            setGlosses(loaded);
          }
        })
        .catch(() => {});
    };
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(warm, { timeout: 2000 });
      return () => {
        cancelled = true;
        window.cancelIdleCallback(id);
      };
    }
    const timer = window.setTimeout(warm, 800);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [book, chapterKey, chapterNumber, hasStudyAids]);

  // Warm the next NT chapter's Meiji edition on idle when Meiji or Compare is active
  useEffect(() => {
    if (!prefetchMeiji || !next) return;
    if (testamentFor(next.book) !== testaments[1]) return;
    let cancelled = false;
    const warmNext = () => {
      if (cancelled) return;
      loadMeijiEdition(next.book, next.chapter).catch(() => {});
    };
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(warmNext, { timeout: 3000 });
      return () => {
        cancelled = true;
        window.cancelIdleCallback(id);
      };
    }
    const timer = window.setTimeout(warmNext, 1500);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [next, prefetchMeiji]);

  return {
    meijiEdition,
    editionLoading,
    editionError,
    ensureMeiji,
    bsbChapter,
    bsbLoading,
    bsbError,
    ensureBsb,
    glosses,
    glossLoading,
    glossError,
    ensureGlosses,
  };
}
