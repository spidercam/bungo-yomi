"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  lazy,
  memo,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Heart,
  Search,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DEFAULT_SCRIPTURE_STEP,
  FontSettings,
  SCRIPTURE_SIZES,
  type ScriptureFace,
} from "@/components/font-size";
import type { ActiveGloss } from "@/components/gloss-popover";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  BookLabel,
  chapterHref,
  verseHash,
  VerseNavigator,
  type ActiveVerseStore,
} from "@/components/verse-navigator";
import {
  loadBookBsb,
  loadChapterGlosses,
  loadMeijiEdition,
} from "@/lib/assets";
import {
  bookTitle,
  testamentFor,
  translations,
  type ChapterPageData,
  type ChapterTarget,
  type CompactEdition,
  type CompactToken,
  type CompactVerse,
  type Edition,
  type Gloss,
  type Translation,
} from "@/lib/chapter";
import { cn } from "@/lib/utils";

const GlossPopover = lazy(() =>
  import("@/components/gloss-popover").then((mod) => ({
    default: mod.GlossPopover,
  })),
);

const ChapterPickerPanel = lazy(() =>
  import("@/components/chapter-picker-panel").then((mod) => ({
    default: mod.ChapterPickerPanel,
  })),
);

const SearchDialog = lazy(() =>
  import("@/components/search-dialog").then((mod) => ({
    default: mod.SearchDialog,
  })),
);

const editionMeta = {
  taisho: {
    title: "Taishō Revision",
    shortTitle: "Taishō",
    year: "1917",
    label: "大正改訳",
  },
  meiji: {
    title: "Meiji Translation",
    shortTitle: "Meiji",
    year: "1880",
    label: "明治元訳",
  },
} as const;

const selectorClass =
  "inline-flex rounded-lg border border-border/70 bg-muted/80 p-0.5";
const optionClass =
  "min-h-9 rounded-md px-3 text-sm font-medium transition-colors text-muted-foreground hover:text-foreground aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:shadow-xs";

const FONT_STEP_KEY = "seisho-study-font-step-v2";
const FONT_FACE_KEY = "seisho-study-font-face";
const TRANSLATION_KEY = "seisho-study-translation";
const SHOW_ENGLISH_KEY = "seisho-study-show-english";
const SHOW_FURIGANA_KEY = "seisho-study-show-furigana";
const SHOW_GLOSS_HINTS_KEY = "seisho-study-show-gloss-hints";

function nearestVerse(): number | undefined {
  if (window.scrollY <= 100) return undefined;
  const anchors = [
    ...document.querySelectorAll<HTMLElement>("[data-verse-anchor]"),
  ];
  if (!anchors.length) return undefined;
  const goal = 112;
  if (anchors[0].getBoundingClientRect().top > goal) return undefined;
  const best = anchors.reduce((closest, el) => {
    const dist = Math.abs(el.getBoundingClientRect().top - goal);
    const closestDist = Math.abs(closest.getBoundingClientRect().top - goal);
    return dist < closestDist ? el : closest;
  });
  const parsed = Number(best.dataset.verseAnchor);
  return Number.isInteger(parsed) ? parsed : undefined;
}

function findVerseAnchor(verse: number): HTMLElement | null {
  const direct = document.querySelector<HTMLElement>(
    `[data-verse-anchor="${verse}"]`,
  );
  if (direct) return direct;
  const anchors = document.querySelectorAll<HTMLElement>("[data-verse-anchor]");
  for (const el of anchors) {
    const start = Number(el.dataset.verseAnchor);
    const end = Number(el.dataset.verseEnd ?? el.dataset.verseAnchor);
    if (verse >= start && verse <= end) return el;
  }
  return null;
}

function restoreVerseInstant(verse: number | undefined) {
  if (!verse) return;
  findVerseAnchor(verse)?.scrollIntoView({ block: "start", behavior: "instant" });
}

function setRootDataset(key: string, value: string) {
  document.documentElement.dataset[key] = value;
}

export function Reader({ data }: { data: ChapterPageData }) {
  const {
    book,
    chapterNumber,
    chapterCount,
    hasEditions,
    hasStudyAids,
    previous,
    next,
  } = data;
  const router = useRouter();

  const [editionId, setEditionId] = useState<Edition["id"]>(data.edition.id);
  const [meijiEdition, setMeijiEdition] = useState<CompactEdition | null>(null);
  const [editionLoading, setEditionLoading] = useState(false);

  const [fontStep, setFontStep] = useState(DEFAULT_SCRIPTURE_STEP);
  const [fontFace, setFontFace] = useState<ScriptureFace>("serif");
  const [translation, setTranslation] = useState<Translation>("KJV");
  const [bsbChapter, setBsbChapter] = useState<string[] | null>(null);
  const [showEnglish, setShowEnglish] = useState(true);
  const [animationsReady, setAnimationsReady] = useState(false);
  const [furiganaEnabled, setShowFurigana] = useState(true);
  const [showGlossHints, setShowGlossHints] = useState(true);

  const [glosses, setGlosses] = useState<Record<string, Gloss> | null>(null);
  const [glossLoading, setGlossLoading] = useState(false);
  const [glossError, setGlossError] = useState(false);
  const [activeGloss, setActiveGloss] = useState<ActiveGloss | null>(null);
  const [glossPopoverMounted, setGlossPopoverMounted] = useState(false);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchMounted, setSearchMounted] = useState(false);

  const pendingVerse = useRef<number | undefined>(undefined);
  const jumpLockUntil = useRef<number>(0);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const activeVerseRef = useRef(1);
  const activeRowRef = useRef<HTMLElement | null>(null);
  const verseListenersRef = useRef(new Set<() => void>());

  const edition =
    editionId === "meiji" && meijiEdition ? meijiEdition : data.edition;

  const hasFurigana = useMemo(
    () =>
      edition.paragraphs.some((paragraph) =>
        paragraph.some((verse) =>
          verse.t.some((token) => Array.isArray(token) && token.length === 3),
        ),
      ),
    [edition],
  );
  const showFurigana = hasFurigana && furiganaEnabled;

  const verseRanges = useMemo(
    () =>
      edition.paragraphs.flatMap((paragraph) =>
        paragraph.map((verse) => ({
          start: verse.n,
          end: verse.end ?? verse.n,
        })),
      ),
    [edition.paragraphs],
  );

  const english =
    translation === "BSB" && bsbChapter ? bsbChapter : data.kjv;
  const totalVerses = data.kjv.length;

  // Imperative active-verse store: updates DOM [data-active] + VerseNavigator
  // badge directly so scrolling causes ZERO re-renders of Reader or VerseRow.
  const setActiveVerseImperative = useCallback((nextVerse: number) => {
    if (activeVerseRef.current !== nextVerse) {
      activeVerseRef.current = nextVerse;
      for (const listener of verseListenersRef.current) listener();
    }
    const nextRow = findVerseAnchor(nextVerse);
    if (activeRowRef.current !== nextRow) {
      activeRowRef.current?.removeAttribute("data-active");
      nextRow?.setAttribute("data-active", "true");
      activeRowRef.current = nextRow;
    }
  }, []);

  const activeVerseStore = useMemo<ActiveVerseStore>(
    () => ({
      get: () => activeVerseRef.current,
      subscribe: (listener) => {
        verseListenersRef.current.add(listener);
        return () => {
          verseListenersRef.current.delete(listener);
        };
      },
    }),
    [],
  );

  const ensureGlosses = useCallback(() => {
    if (!hasStudyAids) return;
    setGlossLoading(true);
    setGlossError(false);
    loadChapterGlosses(book, chapterNumber)
      .then((loaded) => {
        setGlosses(loaded);
        setGlossLoading(false);
      })
      .catch(() => {
        setGlossError(true);
        setGlossLoading(false);
      });
  }, [book, chapterNumber, hasStudyAids]);

  const ensureMeiji = useCallback(() => {
    if (!hasEditions) return;
    setEditionLoading(true);
    loadMeijiEdition(book, chapterNumber)
      .then((loaded) => {
        setMeijiEdition(loaded);
        setEditionLoading(false);
      })
      .catch(() => {
        setEditionLoading(false);
      });
  }, [book, chapterNumber, hasEditions]);

  const ensureBsb = useCallback(() => {
    loadBookBsb(book)
      .then((chapters) => {
        setBsbChapter(chapters[chapterNumber - 1] ?? null);
      })
      .catch(() => {
        // Fallback to KJV if offline and BSB is not cached yet
      });
  }, [book, chapterNumber]);

  // Reset chapter-scoped lazy state when navigating between chapters
  useEffect(() => {
    setMeijiEdition(null);
    setGlosses(null);
    setGlossError(false);
    setActiveGloss(null);
    setBsbChapter(null);
    activeRowRef.current = null;
  }, [book, chapterNumber]);

  // Warm chapter glosses during idle time so first word tap is instant
  useEffect(() => {
    if (!hasStudyAids) return;
    let cancelled = false;
    const warm = () => {
      if (cancelled) return;
      loadChapterGlosses(book, chapterNumber)
        .then((loaded) => {
          if (!cancelled) setGlosses(loaded);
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
  }, [book, chapterNumber, hasStudyAids]);

  const jumpToVerse = useCallback(
    (verseNumber: number, updateHash = false) => {
      const clamped = Math.max(1, Math.min(totalVerses, verseNumber));
      if (clamped === 1) {
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        const target = findVerseAnchor(clamped);
        if (!target) return;
        target.scrollIntoView({ block: "start", behavior: "smooth" });
      }
      setActiveVerseImperative(clamped);
      jumpLockUntil.current = performance.now() + 550;
      if (updateHash) {
        const url = new URL(window.location.href);
        url.hash = verseHash(clamped);
        window.history.replaceState(
          null,
          "",
          url.pathname + url.search + url.hash,
        );
      }
    },
    [setActiveVerseImperative, totalVerses],
  );

  // Sync React controls with preferences already applied pre-paint on <html>
  useEffect(() => {
    const ds = document.documentElement.dataset;
    if (ds.fontStep !== undefined) {
      const parsed = Number(ds.fontStep);
      if (
        Number.isInteger(parsed) &&
        parsed >= 0 &&
        parsed < SCRIPTURE_SIZES.length
      ) {
        setFontStep(parsed);
      }
    }
    if (ds.fontFace === "sans" || ds.fontFace === "serif") {
      setFontFace(ds.fontFace);
    }
    if (ds.english === "false") setShowEnglish(false);
    if (ds.furigana === "false") setShowFurigana(false);
    if (ds.glossHints === "false") setShowGlossHints(false);

    try {
      if (localStorage.getItem(TRANSLATION_KEY) === "BSB") {
        setTranslation("BSB");
      }
    } catch {
      // Storage unavailable
    }

    let innerRaf = 0;
    const outerRaf = requestAnimationFrame(() => {
      innerRaf = requestAnimationFrame(() => setAnimationsReady(true));
    });
    return () => {
      cancelAnimationFrame(outerRaf);
      if (innerRaf) cancelAnimationFrame(innerRaf);
    };
  }, []);

  // Load BSB whenever translation is BSB (including across chapter navigations)
  useEffect(() => {
    if (translation === "BSB") ensureBsb();
  }, [translation, ensureBsb]);

  // Sync edition query param, verse hash, and popover state across chapters & history
  useEffect(() => {
    let hashRaf = 0;

    const syncFromLocation = () => {
      const requestedEdition = new URLSearchParams(window.location.search).get(
        "ed",
      );
      if (hasEditions && requestedEdition === "meiji") {
        setEditionId("meiji");
        ensureMeiji();
      } else {
        setEditionId(data.edition.id);
      }

      const hashMatch = window.location.hash.match(/^#v(\d+)$/);
      if (hashMatch) {
        const requestedVerse = Number(hashMatch[1]);
        if (requestedVerse >= 1 && requestedVerse <= totalVerses) {
          pendingVerse.current = requestedVerse;
          setActiveVerseImperative(requestedVerse);
          if (hashRaf) cancelAnimationFrame(hashRaf);
          hashRaf = requestAnimationFrame(() => {
            hashRaf = 0;
            if (pendingVerse.current === requestedVerse) {
              pendingVerse.current = undefined;
              restoreVerseInstant(requestedVerse);
            }
          });
          return;
        }
      }

      setActiveVerseImperative(1);
    };

    setActiveGloss(null);
    syncFromLocation();
    window.addEventListener("popstate", syncFromLocation);
    window.addEventListener("hashchange", syncFromLocation);
    return () => {
      if (hashRaf) cancelAnimationFrame(hashRaf);
      window.removeEventListener("popstate", syncFromLocation);
      window.removeEventListener("hashchange", syncFromLocation);
    };
  }, [
    book,
    chapterNumber,
    data.edition.id,
    ensureMeiji,
    hasEditions,
    setActiveVerseImperative,
    totalVerses,
  ]);

  // Preserve reading position across typography/edition/layout changes
  useLayoutEffect(() => {
    const verse = pendingVerse.current;
    if (!verse) return;
    pendingVerse.current = undefined;
    restoreVerseInstant(verse);
  }, [fontStep, fontFace, edition.id, showFurigana, showEnglish]);

  // Keep active row highlighted when edition DOM changes
  useLayoutEffect(() => {
    setActiveVerseImperative(activeVerseRef.current);
  }, [book, chapterNumber, edition.id, setActiveVerseImperative]);

  // Track active verse with IntersectionObserver + rAF progress bar (zero layout thrashing)
  useEffect(() => {
    const anchors = [
      ...document.querySelectorAll<HTMLElement>("[data-verse-anchor]"),
    ];
    if (!anchors.length) return;

    const visibleVerses = new Map<HTMLElement, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const el = entry.target as HTMLElement;
          if (entry.isIntersecting) {
            visibleVerses.set(el, Number(el.dataset.verseAnchor));
          } else {
            visibleVerses.delete(el);
          }
        }
        if (performance.now() < jumpLockUntil.current) return;
        if (window.scrollY <= 48) {
          setActiveVerseImperative(1);
          return;
        }
        if (visibleVerses.size > 0) {
          let best = Infinity;
          for (const verseNum of visibleVerses.values()) {
            if (verseNum < best) best = verseNum;
          }
          if (Number.isInteger(best)) setActiveVerseImperative(best);
        }
      },
      { rootMargin: "-14% 0px -72% 0px", threshold: 0 },
    );

    for (const el of anchors) observer.observe(el);

    let maxScroll = Math.max(
      1,
      document.documentElement.scrollHeight - window.innerHeight,
    );
    const updateMaxScroll = () => {
      maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight,
      );
    };

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(updateMaxScroll)
        : null;
    resizeObserver?.observe(document.documentElement);

    let rafId = 0;
    const updateProgress = () => {
      rafId = 0;
      const y = window.scrollY;
      const progress = Math.min(1, Math.max(0, y / maxScroll));
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${progress})`;
      }
      if (performance.now() < jumpLockUntil.current) return;
      if (y <= 48) {
        setActiveVerseImperative(1);
      } else if (y >= maxScroll - 28) {
        setActiveVerseImperative(totalVerses);
      }
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateProgress);
    };

    updateProgress();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", updateMaxScroll, { passive: true });
    return () => {
      observer.disconnect();
      resizeObserver?.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", updateMaxScroll);
    };
  }, [
    book,
    chapterNumber,
    edition.id,
    setActiveVerseImperative,
    totalVerses,
  ]);

  const chooseEdition = useCallback(
    (nextId: Edition["id"]) => {
      if (nextId === editionId) return;
      pendingVerse.current = nearestVerse();
      setActiveGloss(null);
      setEditionId(nextId);
      if (nextId === "meiji" && !meijiEdition) ensureMeiji();
      const url = new URL(window.location.href);
      if (nextId === "taisho") {
        url.searchParams.delete("ed");
      } else {
        url.searchParams.set("ed", nextId);
      }
      window.history.replaceState(
        null,
        "",
        url.pathname + url.search + url.hash,
      );
    },
    [editionId, ensureMeiji, meijiEdition],
  );

  const changeFontStep = useCallback(
    (nextStep: number) => {
      if (
        nextStep === fontStep ||
        nextStep < 0 ||
        nextStep >= SCRIPTURE_SIZES.length
      ) {
        return;
      }
      pendingVerse.current = nearestVerse();
      setActiveGloss(null);
      setFontStep(nextStep);
      setRootDataset("fontStep", String(nextStep));
      try {
        localStorage.setItem(FONT_STEP_KEY, String(nextStep));
      } catch {
        // Storage unavailable
      }
    },
    [fontStep],
  );

  const changeFontFace = useCallback(
    (nextFace: ScriptureFace) => {
      if (nextFace === fontFace) return;
      pendingVerse.current = nearestVerse();
      setActiveGloss(null);
      setFontFace(nextFace);
      setRootDataset("fontFace", nextFace);
      try {
        localStorage.setItem(FONT_FACE_KEY, nextFace);
      } catch {
        // Storage unavailable
      }
    },
    [fontFace],
  );

  const toggleEnglish = useCallback(() => {
    setActiveGloss(null);
    setAnimationsReady(true);
    setShowEnglish((prev) => {
      const nextVal = !prev;
      setRootDataset("english", String(nextVal));
      try {
        localStorage.setItem(SHOW_ENGLISH_KEY, String(nextVal));
      } catch {
        // Storage unavailable
      }
      return nextVal;
    });
  }, []);

  const chooseTranslation = useCallback(
    (nextTr: Translation) => {
      if (nextTr === "BSB") ensureBsb();
      if (nextTr === translation) {
        if (!showEnglish) toggleEnglish();
        return;
      }
      setTranslation(nextTr);
      if (!showEnglish) toggleEnglish();
      try {
        localStorage.setItem(TRANSLATION_KEY, nextTr);
      } catch {
        // Storage unavailable
      }
    },
    [ensureBsb, showEnglish, toggleEnglish, translation],
  );

  const toggleFurigana = useCallback(() => {
    pendingVerse.current = nearestVerse();
    setShowFurigana((prev) => {
      const nextVal = !prev;
      setRootDataset("furigana", String(nextVal));
      try {
        localStorage.setItem(SHOW_FURIGANA_KEY, String(nextVal));
      } catch {
        // Storage unavailable
      }
      return nextVal;
    });
  }, []);

  const toggleGlossHints = useCallback(() => {
    setShowGlossHints((prev) => {
      const nextVal = !prev;
      setRootDataset("glossHints", String(nextVal));
      try {
        localStorage.setItem(SHOW_GLOSS_HINTS_KEY, String(nextVal));
      } catch {
        // Storage unavailable
      }
      return nextVal;
    });
  }, []);

  // Single delegated click handler for all clickable kanji tokens in the chapter
  const handleArticleClick = useCallback(
    (event: React.MouseEvent<HTMLElement>) => {
      // Allow text selection/copying without opening a gloss popover
      const selection = window.getSelection();
      if (selection && !selection.isCollapsed && selection.toString().trim()) {
        return;
      }
      const target = (event.target as HTMLElement | null)?.closest<HTMLElement>(
        ".gloss-token[data-g]",
      );
      if (!target) return;
      const glossKey = target.dataset.g;
      if (!glossKey) return;

      setGlossPopoverMounted(true);
      if (!glosses && !glossLoading) ensureGlosses();

      setActiveGloss((prev) =>
        prev?.anchor === target
          ? null
          : { anchor: target, glossKey, ruby: target.dataset.r || undefined },
      );
    },
    [ensureGlosses, glossLoading, glosses],
  );

  // Keyboard shortcuts for verse-by-verse and chapter-by-chapter reading
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable ||
          target.closest('[data-slot="popover-content"]') ||
          target.closest('[role="dialog"]'))
      ) {
        return;
      }

      if (event.key === "j" || event.key === "k") {
        event.preventDefault();
        setActiveGloss(null);
        const current = activeVerseRef.current;
        const currentIndex = verseRanges.findIndex(
          (range) => current >= range.start && current <= range.end,
        );
        const delta = event.key === "j" ? 1 : -1;
        const targetIndex =
          currentIndex === -1
            ? 0
            : Math.max(0, Math.min(verseRanges.length - 1, currentIndex + delta));
        const targetRange = verseRanges[targetIndex];
        if (targetRange) jumpToVerse(targetRange.start);
      } else if (event.key === "[" && previous) {
        event.preventDefault();
        router.push(chapterHref(previous.book, previous.chapter, editionId));
      } else if (event.key === "]" && next) {
        event.preventDefault();
        router.push(chapterHref(next.book, next.chapter, editionId));
      } else if (event.key === "/") {
        event.preventDefault();
        setSearchMounted(true);
        setSearchOpen(true);
      } else if (event.key === "p") {
        event.preventDefault();
        toggleEnglish();
      } else if (hasFurigana && event.key === "f") {
        event.preventDefault();
        toggleFurigana();
      } else if (hasEditions && event.key === "e") {
        event.preventDefault();
        chooseEdition(editionId === "taisho" ? "meiji" : "taisho");
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    chooseEdition,
    editionId,
    hasEditions,
    hasFurigana,
    jumpToVerse,
    next,
    previous,
    router,
    toggleEnglish,
    toggleFurigana,
    verseRanges,
  ]);

  const currentEditionMeta = editionMeta[edition.id];
  const handleSelectVerse = useCallback(
    (v: number) => jumpToVerse(v, true),
    [jumpToVerse],
  );

  return (
    <div className="min-h-screen">
      {/* Sticky editorial header */}
      <header className="sticky top-0 z-30 border-b border-border/75 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-2 min-[400px]:px-4 sm:px-6">
          {/* Left: Title + live synced chapter/verse navigator */}
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <Link
              href={chapterHref(book, 1, editionId)}
              className="hidden shrink-0 items-baseline gap-2 whitespace-nowrap transition-opacity hover:opacity-80 sm:flex"
              title={`${edition.book} — ${bookTitle(book)}`}
            >
              <span className="font-en-serif text-base font-medium text-foreground">
                Seisho Study
              </span>
              <span className="text-border" aria-hidden>
                /
              </span>
            </Link>

            <VerseNavigator
              book={book}
              chapterNumber={chapterNumber}
              activeVerseStore={activeVerseStore}
              editionId={editionId}
              onSelectVerse={handleSelectVerse}
            />
          </div>

          {/* Right: Search + Parallel view + typography + theme */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <Button
              variant="outline"
              size="icon"
              className="size-8.5"
              aria-label="Search Japanese or English scripture"
              title="Search scripture (/)"
              onPointerEnter={() => setSearchMounted(true)}
              onClick={() => {
                setSearchMounted(true);
                setSearchOpen(true);
              }}
            >
              <Search className="size-3.5" />
            </Button>

            <Button
              variant={showEnglish ? "secondary" : "outline"}
              size="sm"
              aria-pressed={showEnglish}
              aria-label={`${showEnglish ? "Hide" : "Show"} ${translations[translation]} parallel column`}
              title={`${showEnglish ? "Hide" : "Show"} ${translation} parallel column (P)`}
              className={cn(
                "h-8.5 gap-1.5 px-2.5 text-xs font-medium",
                showEnglish &&
                  "border-gloss/40 bg-secondary text-secondary-foreground hover:bg-accent hover:text-accent-foreground",
              )}
              onClick={toggleEnglish}
            >
              <Columns2 className="size-3.5" />
              <span className="hidden sm:inline">Parallel</span>
            </Button>

            <FontSettings
              hasStudyAids={hasStudyAids}
              hasFurigana={hasFurigana}
              hasEditions={hasEditions}
              step={fontStep}
              onStep={changeFontStep}
              face={fontFace}
              onFace={changeFontFace}
              showFurigana={showFurigana}
              onToggleFurigana={toggleFurigana}
              showGlossHints={showGlossHints}
              onToggleGlossHints={toggleGlossHints}
            />

            <ThemeToggle />
          </div>
        </div>

        {/* Reading progress hairline */}
        <div className="h-[2px] w-full bg-transparent" aria-hidden>
          <div
            ref={progressBarRef}
            className="h-full w-full origin-left bg-primary/70 will-change-transform"
            style={{ transform: "scaleX(0)" }}
          />
        </div>
      </header>

      <div className="reader-stage">
        <main
          data-animate={animationsReady ? "true" : "false"}
          className="reader-main mx-auto px-4 pt-8 pb-24 sm:px-6 sm:pt-10"
        >
          <section className="text-center">
            <p className="mb-3 text-xs font-medium tracking-widest text-muted-foreground uppercase">
              {testamentFor(book).name}
            </p>
            <h1 className="flex flex-col items-center gap-3">
              <span
                lang="ja"
                className="scripture-heading flex items-center gap-3 text-base tracking-[0.16em] text-primary before:h-px before:w-8 before:bg-primary/40 after:h-px after:w-8 after:bg-primary/40 sm:text-lg"
              >
                {edition.book}
              </span>
              <span className="max-w-full min-[961px]:max-w-[43cqi] font-en-serif text-4xl leading-[1.06] tracking-tight text-balance sm:text-5xl">
                {bookTitle(book)}
              </span>
              <span className="sr-only">Chapter {chapterNumber}</span>
            </h1>

            <nav
              aria-label="Choose a chapter"
              className="mt-6 flex items-center justify-center gap-2 sm:gap-3"
            >
              <ChapterArrow
                direction="previous"
                target={previous}
                editionId={editionId}
              />
              <ChapterPicker
                book={book}
                chapter={chapterNumber}
                count={chapterCount}
                editionId={editionId}
              />
              <ChapterArrow
                direction="next"
                target={next}
                editionId={editionId}
              />
            </nav>
            {hasStudyAids && (
              <p className="mt-5 text-xs leading-relaxed text-balance text-muted-foreground">
                Tap a kanji for its English gloss
              </p>
            )}
          </section>

          <div className="mt-8">
            <div className="reader-controls-bar flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-3 md:pl-9">
                {hasEditions ? (
                  <div
                    className={selectorClass}
                    role="group"
                    aria-label="Japanese Bible edition"
                  >
                    {(["taisho", "meiji"] as const).map((id) => (
                      <button
                        key={id}
                        type="button"
                        className={optionClass}
                        aria-pressed={id === editionId}
                        aria-label={`${editionMeta[id].title} (${editionMeta[id].label}), ${editionMeta[id].year}`}
                        onPointerEnter={id === "meiji" ? ensureMeiji : undefined}
                        onClick={() => chooseEdition(id)}
                      >
                        {editionMeta[id].shortTitle}
                      </button>
                    ))}
                  </div>
                ) : (
                  <span className="text-sm font-medium">
                    {currentEditionMeta.shortTitle} {edition.year}
                  </span>
                )}
                <span
                  className="hidden text-sm text-muted-foreground sm:inline"
                  lang="ja"
                >
                  {editionLoading ? "読み込み中…" : edition.label}
                  {hasEditions && !editionLoading && ` (${edition.year})`}
                </span>
              </div>

              <div className="reader-en-controls flex items-center gap-3">
                <div
                  className={selectorClass}
                  role="group"
                  aria-label="English translation"
                >
                  {(Object.keys(translations) as Translation[]).map((id) => (
                    <button
                      key={id}
                      type="button"
                      className={optionClass}
                      aria-pressed={showEnglish && translation === id}
                      title={translations[id]}
                      onPointerEnter={id === "BSB" ? ensureBsb : undefined}
                      onClick={() => chooseTranslation(id)}
                    >
                      {id}
                    </button>
                  ))}
                </div>
                {showEnglish && (
                  <span className="hidden text-sm text-muted-foreground sm:inline">
                    {translations[translation]}
                  </span>
                )}
              </div>
            </div>

            {/* Verse-by-Verse Reader (delegated gloss clicks, continuous DOM) */}
            <article
              className={cn(
                "mt-2 sm:mt-3",
                !hasFurigana && "edition-no-furigana",
              )}
              onPointerDown={() => {
                if (!glosses && !glossLoading) ensureGlosses();
              }}
              onClick={handleArticleClick}
            >
              {edition.paragraphs.map((paragraph, paragraphIndex) => (
                <section
                  key={`${edition.id}-p-${paragraphIndex}`}
                  className={cn(
                    paragraphIndex > 0 && "mt-6 border-t border-border/45 pt-5",
                  )}
                >
                  <div className="space-y-1">
                    {paragraph.map((verse) => (
                      <VerseRow
                        key={verse.n}
                        verse={verse}
                        showEnglish={showEnglish}
                        translation={translation}
                        english={english}
                        onJumpToVerse={jumpToVerse}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </article>
          </div>

          {/* Bottom Chapter Navigation (spans across book boundaries) */}
          <nav
            aria-label="Chapter navigation"
            className="mt-14 flex items-center justify-between gap-1 border-t border-border/80 pt-8"
          >
            {previous ? (
              <Link
                href={chapterHref(previous.book, previous.chapter, editionId)}
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "h-11 gap-1 px-2 sm:gap-2 sm:px-4",
                )}
              >
                <ChevronLeft className="size-4 text-muted-foreground" />
                <span className="flex items-baseline gap-1.5">
                  <span className="max-[420px]:sr-only text-[0.65rem] tracking-wider text-muted-foreground uppercase">
                    Previous
                  </span>
                  <span className="font-serif text-sm font-medium">
                    <BookLabel book={previous.book} /> {previous.chapter}
                  </span>
                </span>
              </Link>
            ) : (
              <div />
            )}

            <span className="hidden text-xs tracking-[0.18em] text-muted-foreground uppercase md:inline">
              Chapter {chapterNumber} / {chapterCount}
            </span>

            {next ? (
              <Link
                href={chapterHref(next.book, next.chapter, editionId)}
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "h-11 gap-1 px-2 sm:gap-2 sm:px-4",
                )}
              >
                <span className="flex items-baseline gap-1.5">
                  <span className="max-[420px]:sr-only text-[0.65rem] tracking-wider text-muted-foreground uppercase">
                    Next
                  </span>
                  <span className="font-serif text-sm font-medium">
                    <BookLabel book={next.book} /> {next.chapter}
                  </span>
                </span>
                <ChevronRight className="size-4 text-muted-foreground" />
              </Link>
            ) : (
              <div />
            )}
          </nav>

          {/* Lazy-Loaded Delegated Gloss Popover */}
          {glossPopoverMounted && (
            <Suspense fallback={null}>
              <GlossPopover
                active={activeGloss}
                gloss={
                  activeGloss && glosses
                    ? glosses[activeGloss.glossKey]
                    : undefined
                }
                loading={glossLoading || !glosses}
                error={glossError}
                fontFace={fontFace}
                onClose={() => setActiveGloss(null)}
              />
            </Suspense>
          )}

          {/* Lazy-Loaded Full-Text Search Dialog */}
          {searchMounted && (
            <Suspense fallback={null}>
              <SearchDialog
                open={searchOpen}
                onClose={() => setSearchOpen(false)}
                editionId={editionId}
              />
            </Suspense>
          )}

          {/* Scholarly Colophon Footer */}
          <footer className="mt-14 space-y-3 border-t border-border/70 pt-6 text-xs leading-relaxed text-muted-foreground sm:text-[0.8125rem]">
            <p>
              {hasEditions ? (
                <>
                  The Meiji New Testament (<span lang="ja">明治元訳</span>) is
                  from 1880 (the Old Testament was completed in 1887). The Taishō
                  Revision (<span lang="ja">大正改訳</span>) is from 1917. Both
                  Japanese texts and the {translations[translation]} are in the
                  public domain. The Meiji wording follows the public
                  transcription of the 1904 New Testament (
                  <span lang="ja">新約全書</span>). Furigana is rendered in
                  modern kana while the base characters remain unchanged.
                </>
              ) : (
                <>
                  The Meiji Old Testament (<span lang="ja">明治元訳</span>, 1887)
                  and the {translations[translation]} are in the public domain.
                  Glosses show dictionary readings. The source text has no
                  inline furigana.
                </>
              )}
            </p>
            <p>
              Typefaces:{" "}
              <a
                className="underline decoration-border underline-offset-4 hover:text-foreground"
                href="https://furifont.antfu.me/"
              >
                Furifont
              </a>{" "}
              serif and sans (SIL Open Font License, built from Source Han;
              built-in furigana disabled so readings match this edition).
              English dictionary glosses are shortened from{" "}
              <a
                className="underline decoration-border underline-offset-4 hover:text-foreground"
                href="https://www.edrdg.org/jmdict/j_jmdict.html"
              >
                JMdict
              </a>{" "}
              and JMnedict (EDRDG) under CC BY-SA 4.0. Notes marked{" "}
              <span lang="ja">文語の注</span> are study notes for literary
              Japanese.
            </p>
            <div className="flex justify-center pt-1">
              <Link
                href="/support/"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-border/70 px-4 py-2 font-medium text-primary transition-colors hover:border-primary/60 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:translate-y-px"
              >
                <Heart aria-hidden className="size-4" />
                Support Seisho Study
              </Link>
            </div>
          </footer>
        </main>
      </div>
    </div>
  );
}

function ChapterPicker({
  book,
  chapter,
  count,
  editionId,
}: {
  book: ChapterPageData["book"];
  chapter: number;
  count: number;
  editionId: Edition["id"];
}) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        data-popup-open={open ? "" : undefined}
        aria-label={`Choose chapter, currently chapter ${chapter} of ${count}`}
        className="flex h-11 items-center gap-2 rounded-full border bg-card px-4 text-sm font-medium shadow-xs transition-colors hover:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring data-popup-open:border-primary"
        onPointerEnter={() => setMounted(true)}
        onFocus={() => setMounted(true)}
        onClick={() => {
          setMounted(true);
          setOpen((prev) => !prev);
        }}
      >
        <span>
          Chapter {chapter}{" "}
          <span className="font-normal text-muted-foreground">of {count}</span>
        </span>
        <ChevronDown
          className={cn(
            "size-4 text-primary transition-transform",
            open && "rotate-180",
          )}
        />
      </button>
      {mounted && (
        <Suspense fallback={null}>
          <ChapterPickerPanel
            open={open}
            onOpenChange={setOpen}
            anchor={triggerRef.current}
            book={book}
            chapter={chapter}
            count={count}
            editionId={editionId}
          />
        </Suspense>
      )}
    </>
  );
}

function ChapterArrow({
  direction,
  target,
  editionId,
}: {
  direction: "previous" | "next";
  target?: ChapterTarget;
  editionId: Edition["id"];
}) {
  const Icon = direction === "previous" ? ChevronLeft : ChevronRight;
  const label = target
    ? `${direction === "previous" ? "Previous" : "Next"} chapter (${target.book} ${target.chapter})`
    : `No ${direction} chapter`;

  if (!target) {
    return (
      <Button
        variant="ghost"
        size="icon"
        className="size-11 shrink-0 rounded-full border bg-card/50"
        disabled
        aria-label={label}
      >
        <Icon />
      </Button>
    );
  }

  return (
    <Link
      href={chapterHref(target.book, target.chapter, editionId)}
      aria-label={label}
      title={`${target.book} ${target.chapter} (${direction === "previous" ? "[" : "]"})`}
      className={cn(
        buttonVariants({ variant: "outline", size: "icon" }),
        "size-11 shrink-0 rounded-full bg-card text-primary hover:border-primary/60 hover:bg-primary hover:text-primary-foreground",
      )}
    >
      <Icon />
    </Link>
  );
}

const VerseRow = memo(function VerseRow({
  verse,
  showEnglish,
  translation,
  english,
  onJumpToVerse,
}: {
  verse: CompactVerse;
  showEnglish: boolean;
  translation: Translation;
  english: string[];
  onJumpToVerse: (verseNumber: number, updateHash?: boolean) => void;
}) {
  const verseEnd = verse.end ?? verse.n;
  const verseLabel = verse.end ? `${verse.n}–${verse.end}` : String(verse.n);
  const englishNumbers = Array.from(
    { length: verseEnd - verse.n + 1 },
    (_, idx) => verse.n + idx,
  );

  return (
    <div
      id={`v${verse.n}`}
      data-verse-anchor={verse.n}
      data-verse-end={verse.end}
      data-active={verse.n === 1 ? "true" : undefined}
      className="verse-row parallel-grid group relative rounded-lg"
    >
      {/* Active / hover vertical accent indicator */}
      <span
        aria-hidden
        className="pointer-events-none absolute top-2 bottom-2 left-0 w-[2.5px] rounded-full bg-transparent transition-colors duration-200 group-hover:bg-primary/35 group-data-[active=true]:bg-primary"
      />

      {/* Left column: Japanese Bungo verse */}
      <div className="ja-cell flex items-start gap-2.5 py-2.5 pr-3 pl-3.5 transition-[padding] duration-300 md:gap-3 md:py-3 md:pl-4">
        <button
          type="button"
          onClick={() => onJumpToVerse(verse.n, true)}
          aria-label={`Verse ${verseLabel}`}
          className="verse-mark ja-verse-mark min-w-6 shrink-0 cursor-pointer text-right text-xs font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground group-data-[active=true]:font-semibold group-data-[active=true]:text-primary sm:min-w-7"
        >
          {verseLabel}
        </button>
        <p lang="ja" className="scripture min-w-0 flex-1">
          {verse.t.map((token, tokenIndex) => (
            <CompactTokenView key={tokenIndex} token={token} />
          ))}
        </p>
      </div>

      {/* Right column: English verse (collapses smoothly on toggle) */}
      <div
        lang="en"
        className="english-cell"
        aria-hidden={!showEnglish}
        inert={!showEnglish}
      >
        <div className="english-cell-clip">
          <div className="english-cell-inner pb-3 pr-3 pl-11 md:py-3 md:pr-4 md:pl-7">
            <div className="en-verse-offset border-l-2 border-border/65 pl-3.5 md:border-l-0 md:pl-0">
              <p className="scripture-en text-foreground/88">
                {englishNumbers.map((num, idx) => (
                  <span key={num}>
                    {idx > 0 ? " " : null}
                    <button
                      type="button"
                      tabIndex={showEnglish ? 0 : -1}
                      onClick={() => onJumpToVerse(num, true)}
                      aria-label={`${translation} verse ${num}`}
                      className={cn(
                        "verse-mark mr-1.5 cursor-pointer align-super text-[0.68em] font-medium text-muted-foreground transition-colors hover:text-foreground group-data-[active=true]:font-semibold group-data-[active=true]:text-primary",
                        idx === 0 && "hidden md:inline",
                      )}
                    >
                      {num}
                    </button>
                    <span>{english[num - 1] || "[Omitted in BSB]"}</span>
                  </span>
                ))}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

function CompactTokenView({ token }: { token: CompactToken }) {
  if (typeof token === "string") return token;
  const [surface, glossKey, ruby] = token;

  return (
    <button
      type="button"
      className="gloss-token"
      data-g={glossKey}
      data-r={ruby}
      aria-haspopup="dialog"
    >
      {ruby ? (
        <ruby>
          {surface}
          <rt>{ruby}</rt>
        </ruby>
      ) : (
        surface
      )}
    </button>
  );
}
