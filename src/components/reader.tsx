"use client";

import Link from "next/link";
import {
  memo,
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
  ExternalLink,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DEFAULT_SCRIPTURE_STEP,
  ENGLISH_SIZES,
  FontSettings,
  SCRIPTURE_SIZES,
  type ScriptureFace,
} from "@/components/font-size";
import {
  createPopoverHandle,
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ThemeToggle } from "@/components/theme-toggle";
import { BookLabel, chapterHref, verseHash, VerseNavigator } from "@/components/verse-navigator";
import {
  bookTitle,
  testamentFor,
  translations,
  type Translation,
  isClickable,
  type ChapterPageData,
  type Edition,
  type Gloss,
  type Token,
  type Verse,
} from "@/lib/chapter";
import { cn } from "@/lib/utils";

const sourceLabel = {
  jmdict: "JMdict",
  jmnedict: "JMnedict",
  note: "Study note",
} as const;

const editionMeta = {
  taisho: {
    title: "Taishō Revision",
    shortTitle: "Taishō",
    year: "1917",
  },
  meiji: {
    title: "Meiji Translation",
    shortTitle: "Meiji",
    year: "1880",
  },
} as const;

const selectorClass = "inline-flex rounded-lg border border-border/70 bg-muted/80 p-0.5";
const optionClass = "min-h-9 rounded-md px-3 text-sm font-medium transition-colors text-muted-foreground hover:text-foreground aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:shadow-xs";

const FONT_STEP_KEY = "seisho-study-font-step-v2";
const FONT_FACE_KEY = "seisho-study-font-face";
const TRANSLATION_KEY = "seisho-study-translation";
const SHOW_ENGLISH_KEY = "seisho-study-show-english";
const SHOW_FURIGANA_KEY = "seisho-study-show-furigana";
const SHOW_GLOSS_HINTS_KEY = "seisho-study-show-gloss-hints";

// Preserve preferences saved under the previous repository name.
const LEGACY_KEYS: Record<string, string> = {
  [FONT_STEP_KEY]: "bungo-yomi-font-step-v2",
  [FONT_FACE_KEY]: "bungo-yomi-font-face",
  [TRANSLATION_KEY]: "bungo-yomi-translation",
  [SHOW_ENGLISH_KEY]: "bungo-yomi-show-kjv",
  [SHOW_FURIGANA_KEY]: "bungo-yomi-show-furigana",
  [SHOW_GLOSS_HINTS_KEY]: "bungo-yomi-show-gloss-hints",
};

function readPreference(key: string): string | null {
  const value = localStorage.getItem(key);
  if (value !== null) return value;
  const legacyKey = LEGACY_KEYS[key];
  return legacyKey ? localStorage.getItem(legacyKey) : null;
}

type GlossPayload = {
  gloss: Gloss;
  ruby?: string;
};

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

export function Reader({ data }: { data: ChapterPageData }) {
  const { book, chapter, chapterCount, glosses } = data;
  const [editionId, setEditionId] = useState<Edition["id"]>("taisho");
  const [fontStep, setFontStep] = useState(DEFAULT_SCRIPTURE_STEP);
  const [fontFace, setFontFace] = useState<ScriptureFace>("serif");
  const [translation, setTranslation] = useState<Translation>("KJV");
  const [showEnglish, setShowEnglish] = useState(true);
  const [animationsReady, setAnimationsReady] = useState(false);
  const [furiganaEnabled, setShowFurigana] = useState(true);
  const [showGlossHints, setShowGlossHints] = useState(true);
  const [activeVerse, setActiveVerse] = useState(1);

  const pendingVerse = useRef<number | undefined>(undefined);
  const jumpLockUntil = useRef<number>(0);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const anchorElementsRef = useRef<HTMLElement[]>([]);
  const glossHandle = useMemo(() => createPopoverHandle<GlossPayload>(), []);

  const hasEditions = chapter.editions.length > 1;
  const hasStudyAids = Object.keys(glosses).length > 0;
  const previousChapter = chapter.number > 1 ? chapter.number - 1 : undefined;
  const nextChapter =
    chapter.number < chapterCount ? chapter.number + 1 : undefined;
  const edition =
    chapter.editions.find((item) => item.id === editionId) ??
    chapter.editions[0];
  const hasFurigana = useMemo(
    () => edition.paragraphs.some((paragraph) =>
      paragraph.some((verse) => verse.tokens.some((token) => token.t === "word" && token.r)),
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

  const english = useMemo(
    () =>
      translation === "BSB"
        ? data.bsb
        : chapter.kjv.map((verse) => verse.text),
    [chapter.kjv, data.bsb, translation],
  );
  const totalVerses = chapter.kjv.length;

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
      setActiveVerse(clamped);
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
    [totalVerses],
  );

  // Restore saved browser preferences once on mount
  useEffect(() => {
    try {
      const rawStep = readPreference(FONT_STEP_KEY);
      if (rawStep !== null) {
        const savedStep = Number(rawStep);
        if (
          Number.isInteger(savedStep) &&
          savedStep >= 0 &&
          savedStep < SCRIPTURE_SIZES.length
        ) {
          setFontStep(savedStep);
        }
      }
      const face = readPreference(FONT_FACE_KEY);
      if (face === "serif" || face === "sans") setFontFace(face);

      const savedTranslation = readPreference(TRANSLATION_KEY);
      if (savedTranslation === "BSB") setTranslation(savedTranslation);

      const savedEnglish = readPreference(SHOW_ENGLISH_KEY);
      if (savedEnglish === "false") setShowEnglish(false);

      const savedFurigana = readPreference(SHOW_FURIGANA_KEY);
      if (savedFurigana === "false") setShowFurigana(false);

      const savedHints = readPreference(SHOW_GLOSS_HINTS_KEY);
      if (savedHints === "false") setShowGlossHints(false);
    } catch {
      // Private browsing can block storage; defaults remain active.
    }

    // Enable layout transitions only after initial preferences hydrate so
    // saved single-column state does not animate on page load.
    let innerRaf = 0;
    const outerRaf = requestAnimationFrame(() => {
      innerRaf = requestAnimationFrame(() => setAnimationsReady(true));
    });
    return () => {
      cancelAnimationFrame(outerRaf);
      if (innerRaf) cancelAnimationFrame(innerRaf);
    };
  }, []);

  // Sync edition query param, verse hash, and popover state across chapters & history
  useEffect(() => {
    let hashRaf = 0;

    const syncFromLocation = () => {
      const requestedEdition = new URLSearchParams(window.location.search).get(
        "ed",
      );
      setEditionId(requestedEdition === "meiji" ? "meiji" : "taisho");

      const hashMatch = window.location.hash.match(/^#v(\d+)$/);
      if (hashMatch) {
        const requestedVerse = Number(hashMatch[1]);
        if (requestedVerse >= 1 && requestedVerse <= totalVerses) {
          pendingVerse.current = requestedVerse;
          setActiveVerse(requestedVerse);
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

      setActiveVerse(1);
    };

    glossHandle.close();
    syncFromLocation();
    window.addEventListener("popstate", syncFromLocation);
    window.addEventListener("hashchange", syncFromLocation);
    return () => {
      if (hashRaf) cancelAnimationFrame(hashRaf);
      window.removeEventListener("popstate", syncFromLocation);
      window.removeEventListener("hashchange", syncFromLocation);
    };
  }, [book, chapter.number, glossHandle, totalVerses]);

  // Preserve reading position across typography/edition/layout changes
  useLayoutEffect(() => {
    const verse = pendingVerse.current;
    if (!verse) return;
    pendingVerse.current = undefined;
    restoreVerseInstant(verse);
  }, [fontStep, fontFace, editionId, showFurigana, showEnglish]);

  // Cache verse anchor nodes per chapter/edition to avoid DOM queries per scroll frame
  useLayoutEffect(() => {
    anchorElementsRef.current = [
      ...document.querySelectorAll<HTMLElement>("[data-verse-anchor]"),
    ];
  }, [book, chapter.number, edition.id]);

  // Sync active verse and reading progress bar as the user scrolls
  useEffect(() => {
    let rafId = 0;

    const updateFromScroll = () => {
      rafId = 0;
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const progress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${progress})`;
      }

      if (performance.now() < jumpLockUntil.current) return;

      if (window.scrollY <= 48) {
        setActiveVerse((prev) => (prev === 1 ? prev : 1));
        return;
      }

      if (window.innerHeight + window.scrollY >= doc.scrollHeight - 28) {
        setActiveVerse((prev) => (prev === totalVerses ? prev : totalVerses));
        return;
      }

      const anchors = anchorElementsRef.current;
      if (!anchors.length) return;

      const focusLine = Math.min(window.innerHeight * 0.28, 220);
      let candidate = anchors[0];

      for (const el of anchors) {
        const rect = el.getBoundingClientRect();
        if (rect.top <= focusLine && rect.bottom >= focusLine) {
          candidate = el;
          break;
        }
        if (rect.top <= focusLine) {
          candidate = el;
        } else {
          break;
        }
      }

      const nextVerse = Number(candidate.dataset.verseAnchor);
      if (Number.isInteger(nextVerse)) {
        setActiveVerse((prev) => (prev === nextVerse ? prev : nextVerse));
      }
    };

    const scheduleUpdate = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateFromScroll);
      }
    };

    updateFromScroll();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, [book, chapter.number, edition.id, translation, showEnglish, totalVerses]);

  const chooseEdition = useCallback(
    (next: Edition["id"]) => {
      if (next === edition.id) return;
      pendingVerse.current = nearestVerse();
      glossHandle.close();
      setEditionId(next);
      const url = new URL(window.location.href);
      if (next === "taisho") {
        url.searchParams.delete("ed");
      } else {
        url.searchParams.set("ed", next);
      }
      window.history.replaceState(
        null,
        "",
        url.pathname + url.search + url.hash,
      );
    },
    [edition.id, glossHandle],
  );

  const changeFontStep = useCallback(
    (next: number) => {
      if (next === fontStep || next < 0 || next >= SCRIPTURE_SIZES.length) {
        return;
      }
      pendingVerse.current = nearestVerse();
      glossHandle.close();
      setFontStep(next);
      try {
        localStorage.setItem(FONT_STEP_KEY, String(next));
      } catch {
        // Storage unavailable
      }
    },
    [fontStep, glossHandle],
  );

  const changeFontFace = useCallback(
    (next: ScriptureFace) => {
      if (next === fontFace) return;
      pendingVerse.current = nearestVerse();
      glossHandle.close();
      setFontFace(next);
      try {
        localStorage.setItem(FONT_FACE_KEY, next);
      } catch {
        // Storage unavailable
      }
    },
    [fontFace, glossHandle],
  );

  const toggleEnglish = useCallback(() => {
    glossHandle.close();
    setAnimationsReady(true);
    setShowEnglish((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SHOW_ENGLISH_KEY, String(next));
      } catch {
        // Storage unavailable
      }
      return next;
    });
  }, [glossHandle]);

  function chooseTranslation(next: Translation) {
    if (next === translation) {
      if (!showEnglish) toggleEnglish();
      return;
    }
    setTranslation(next);
    if (!showEnglish) toggleEnglish();
    try {
      localStorage.setItem(TRANSLATION_KEY, next);
    } catch {
      // Storage unavailable
    }
  }

  const toggleFurigana = useCallback(() => {
    pendingVerse.current = nearestVerse();
    setShowFurigana((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SHOW_FURIGANA_KEY, String(next));
      } catch {
        // Storage unavailable
      }
      return next;
    });
  }, []);

  const toggleGlossHints = useCallback(() => {
    setShowGlossHints((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SHOW_GLOSS_HINTS_KEY, String(next));
      } catch {
        // Storage unavailable
      }
      return next;
    });
  }, []);

  // Keyboard shortcuts for verse-by-verse reading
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
          target.closest('[data-slot="popover-content"]'))
      ) {
        return;
      }

      if (event.key === "j" || event.key === "k") {
        event.preventDefault();
        glossHandle.close();
        const currentIndex = verseRanges.findIndex(
          (range) => activeVerse >= range.start && activeVerse <= range.end,
        );
        const delta = event.key === "j" ? 1 : -1;
        const targetIndex =
          currentIndex === -1
            ? 0
            : Math.max(0, Math.min(verseRanges.length - 1, currentIndex + delta));
        const targetRange = verseRanges[targetIndex];
        if (targetRange) jumpToVerse(targetRange.start);
      } else if (event.key === "p") {
        event.preventDefault();
        toggleEnglish();
      } else if (hasFurigana && event.key === "f") {
        event.preventDefault();
        toggleFurigana();
      } else if (hasEditions && event.key === "e") {
        event.preventDefault();
        chooseEdition(edition.id === "taisho" ? "meiji" : "taisho");
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    activeVerse,
    chooseEdition,
    hasEditions,
    hasFurigana,
    edition.id,
    glossHandle,
    jumpToVerse,
    toggleFurigana,
    toggleEnglish,
    verseRanges,
  ]);

  const currentEditionMeta = editionMeta[edition.id];

  return (
    <div className="min-h-screen">
      {/* Sticky editorial header */}
      <header className="sticky top-0 z-30 border-b border-border/75 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-2 min-[400px]:px-4 sm:px-6">
          {/* Left: Title + live synced chapter/verse navigator */}
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <Link
              href={chapterHref(book, 1, editionId)}
              className="hidden items-baseline gap-2 transition-opacity hover:opacity-80 sm:flex"
              title={`${edition.book} — ${bookTitle(book)}`}
            >
              <span
                className="font-serif text-base font-medium tracking-wide text-foreground"
                lang="ja"
              >
                文語読み
              </span>
              <span className="text-border" aria-hidden>
                /
              </span>
            </Link>

            <VerseNavigator
              book={book}
              chapterNumber={chapter.number}
              verseCounts={data.verseCounts}
              activeVerse={activeVerse}
              editionId={editionId}
              onSelectVerse={(v) => jumpToVerse(v, true)}
            />
          </div>

          {/* Right: Parallel view + typography + theme */}
          <div className="flex items-center gap-1.5 sm:gap-2">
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
        <div
          className="h-[2px] w-full bg-transparent"
          aria-hidden
        >
          <div
            ref={progressBarRef}
            className="h-full w-full origin-left bg-primary/70 will-change-transform"
            style={{ transform: "scaleX(0)" }}
          />
        </div>
      </header>

      <div className="reader-stage">
        <main
          data-english={showEnglish ? "true" : "false"}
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
                className="flex items-center gap-3 font-['Furifont_Serif',serif] text-base tracking-[0.16em] text-primary before:h-px before:w-8 before:bg-primary/40 after:h-px after:w-8 after:bg-primary/40 sm:text-lg"
              >
                {edition.book}
              </span>
              <span className="max-w-full min-[961px]:max-w-[43cqi] font-en-serif text-4xl leading-[1.06] tracking-tight text-balance sm:text-5xl">
                {bookTitle(book)}
              </span>
              <span className="sr-only">Chapter {chapter.number}</span>
            </h1>

            <nav aria-label="Choose a chapter" className="mt-6 flex items-center justify-center gap-2 sm:gap-3">
              <ChapterArrow
                book={book}
                direction="previous"
                targetChapter={previousChapter}
                editionId={editionId}
              />
              <ChapterPicker
                book={book}
                chapter={chapter.number}
                count={chapterCount}
                editionId={editionId}
              />
              <ChapterArrow
                book={book}
                direction="next"
                targetChapter={nextChapter}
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
            <div
              className={cn(
                "flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3",
                showEnglish && "md:grid md:grid-cols-[1.28fr_1fr] md:gap-0",
              )}
            >
              <div className="flex items-center gap-3 md:pl-9">
                {hasEditions ? (
                  <div className={selectorClass} role="group" aria-label="Japanese Bible edition">
                    {chapter.editions.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={optionClass}
                        aria-pressed={item.id === edition.id}
                        aria-label={`${editionMeta[item.id].title} (${item.label}), ${item.year}`}
                        onClick={() => chooseEdition(item.id)}
                      >
                        {editionMeta[item.id].shortTitle}
                      </button>
                    ))}
                  </div>
                ) : (
                  <span className="text-sm font-medium">{currentEditionMeta.shortTitle} {edition.year}</span>
                )}
                <span className="hidden text-sm text-muted-foreground sm:inline" lang="ja">
                  {edition.label}{hasEditions && ` (${edition.year})`}
                </span>
              </div>

              <div className={cn("flex items-center gap-3", showEnglish && "md:pl-7")}>
                <div className={selectorClass} role="group" aria-label="English translation">
                  {(Object.keys(translations) as Translation[]).map((id) => (
                    <button
                      key={id}
                      type="button"
                      className={optionClass}
                      aria-pressed={showEnglish && translation === id}
                      title={translations[id]}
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

            {/* Verse-by-Verse Reader (continuous DOM across Parallel & Single Column) */}
            <article
              className={cn(
                "mt-2 sm:mt-3",
                !showGlossHints && "gloss-hints-off",
              )}
            >
              {edition.paragraphs.map((paragraph, paragraphIndex) => (
                <section
                  key={`${edition.id}-p-${paragraphIndex}`}
                  className={cn(
                    paragraphIndex > 0 &&
                      "mt-6 border-t border-border/45 pt-5",
                  )}
                >
                  <div className="space-y-1">
                    {paragraph.map((verse) => {
                      const verseEnd = verse.end ?? verse.n;
                      const isActive =
                        activeVerse >= verse.n && activeVerse <= verseEnd;
                      return (
                        <VerseRow
                          key={verse.n}
                          verse={verse}
                          editionId={edition.id}
                          isActive={isActive}
                          showEnglish={showEnglish}
                          showFurigana={showFurigana}
                          fontFace={fontFace}
                          fontStep={fontStep}
                          translation={translation}
                          english={english}
                          glosses={glosses}
                          glossHandle={glossHandle}
                          onJumpToVerse={jumpToVerse}
                        />
                      );
                    })}
                  </div>
                </section>
              ))}
            </article>
          </div>

        {/* Bottom Chapter Navigation */}
        <nav
          aria-label="Chapter navigation"
          className="mt-14 flex items-center justify-between gap-3 border-t border-border/80 pt-8"
        >
          {previousChapter ? (
            <Link
              href={chapterHref(book, previousChapter, editionId)}
              className={cn(
                buttonVariants({ variant: "outline", size: "lg" }),
                "h-auto gap-2 px-4 py-2.5",
              )}
            >
              <ChevronLeft className="size-4 text-muted-foreground" />
              <span className="text-left">
                <span className="block text-[0.65rem] tracking-wider text-muted-foreground uppercase">
                  Previous
                </span>
                <span className="font-serif text-sm font-medium">
                  <BookLabel book={book} /> {previousChapter}
                </span>
              </span>
            </Link>
          ) : (
            <div />
          )}

          <span className="hidden text-xs tracking-[0.18em] text-muted-foreground uppercase sm:inline">
            Chapter {chapter.number} / {chapterCount}
          </span>

          {nextChapter ? (
            <Link
              href={chapterHref(book, nextChapter, editionId)}
              className={cn(
                buttonVariants({ variant: "outline", size: "lg" }),
                "h-auto gap-2 px-4 py-2.5",
              )}
            >
              <span className="text-right">
                <span className="block text-[0.65rem] tracking-wider text-muted-foreground uppercase">
                  Next
                </span>
                <span className="font-serif text-sm font-medium">
                  <BookLabel book={book} /> {nextChapter}
                </span>
              </span>
              <ChevronRight className="size-4 text-muted-foreground" />
            </Link>
          ) : (
            <div />
          )}
        </nav>

        {/* Shared Interactive Gloss Popover */}
        <Popover handle={glossHandle}>
          {({ payload }) => (
            <PopoverContent
              className="w-[min(23rem,calc(100vw-1.5rem))] gap-3.5 p-4 shadow-lg"
              align="start"
              sideOffset={8}
            >
              {payload ? <GlossCard {...payload} fontFace={fontFace} /> : null}
            </PopoverContent>
          )}
        </Popover>

        {/* Scholarly Colophon Footer */}
        <footer className="mt-14 space-y-3 border-t border-border/70 pt-6 text-xs leading-relaxed text-muted-foreground sm:text-[0.8125rem]">
          <p>
            {hasEditions ? <>The Meiji New Testament (<span lang="ja">明治元訳</span>) is from
            1880 (the Old Testament was completed in 1887). The Taishō Revision
            (<span lang="ja">大正改訳</span>) is from 1917. Both Japanese texts
            and the {translations[translation]} are in the public domain.
            The Meiji wording follows the public transcription of the 1904 New
            Testament (<span lang="ja">新約全書</span>). Furigana is rendered in
            modern kana while the base characters remain unchanged.</> : <>
              The Meiji Old Testament (<span lang="ja">明治元訳</span>, 1887)
              and the {translations[translation]} are in the public domain. Glosses show dictionary readings. The source text has no inline furigana.
            </>}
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
            built-in furigana disabled so readings match this edition). English
            dictionary glosses are shortened from{" "}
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
  const current = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label={`Choose chapter, currently chapter ${chapter} of ${count}`}
        className="flex h-11 items-center gap-2 rounded-full border bg-card px-4 text-sm font-medium shadow-xs transition-colors hover:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring data-popup-open:border-primary"
      >
        <span>Chapter {chapter} <span className="font-normal text-muted-foreground">of {count}</span></span>
        <ChevronDown className="size-4 text-primary transition-transform in-data-popup-open:rotate-180" />
      </PopoverTrigger>
      <PopoverContent
        initialFocus={() => current.current}
        className="max-h-[var(--available-height)] w-[min(20rem,100vw-2rem)] overflow-y-auto overscroll-contain rounded-2xl p-4 shadow-xl"
      >
        <PopoverTitle>{book} chapters</PopoverTitle>
        <div className="grid grid-cols-5 gap-1.5">
          {Array.from({ length: count }, (_, index) => {
            const number = index + 1;
            return number === chapter ? (
              <button
                key={number}
                type="button"
                ref={current}
                aria-current="page"
                aria-label={`Chapter ${number}`}
                className="h-11 rounded-lg bg-primary font-medium text-primary-foreground"
                onClick={() => setOpen(false)}
              >
                {number}
              </button>
            ) : (
              <Link
                key={number}
                href={chapterHref(book, number, editionId)}
                prefetch={false}
                aria-label={`Chapter ${number}`}
                onNavigate={() => setOpen(false)}
                className="grid h-11 place-items-center rounded-lg bg-muted/50 font-medium transition-colors hover:bg-primary/15 hover:text-primary"
              >
                {number}
              </Link>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function ChapterArrow({
  book,
  direction,
  targetChapter,
  editionId,
}: {
  book: ChapterPageData["book"];
  direction: "previous" | "next";
  targetChapter?: number;
  editionId: Edition["id"];
}) {
  const Icon = direction === "previous" ? ChevronLeft : ChevronRight;
  const label = targetChapter
    ? `${direction === "previous" ? "Previous" : "Next"} chapter (${targetChapter})`
    : `No ${direction} chapter`;

  if (!targetChapter) {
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
      href={chapterHref(book, targetChapter, editionId)}
      aria-label={label}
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
  editionId,
  isActive,
  showEnglish,
  showFurigana,
  fontFace,
  fontStep,
  translation,
  english,
  glosses,
  glossHandle,
  onJumpToVerse,
}: {
  verse: Verse;
  editionId: Edition["id"];
  isActive: boolean;
  showEnglish: boolean;
  showFurigana: boolean;
  fontFace: ScriptureFace;
  fontStep: number;
  translation: Translation;
  english: string[];
  glosses: Record<string, Gloss>;
  glossHandle: ReturnType<typeof createPopoverHandle<GlossPayload>>;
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
      data-active={isActive ? "true" : undefined}
      className="verse-row parallel-grid group relative rounded-lg"
    >
      {/* Active / hover vertical accent indicator */}
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute top-2 bottom-2 left-0 w-[2.5px] rounded-full transition-colors duration-200",
          isActive
            ? "bg-primary"
            : "bg-transparent group-hover:bg-primary/35",
        )}
      />

      {/* Left column: Japanese Bungo verse */}
      <div
        className={cn(
          "flex items-start gap-2.5 py-2.5 pr-3 pl-3.5 transition-[padding] duration-300 md:gap-3 md:py-3 md:pl-4",
          showEnglish ? "md:pr-7" : "md:pr-5",
        )}
      >
        <button
          type="button"
          onClick={() => onJumpToVerse(verse.n, true)}
          aria-label={`Verse ${verseLabel}`}
          className={cn(
            "verse-mark min-w-6 shrink-0 cursor-pointer text-right text-xs font-medium whitespace-nowrap transition-colors sm:min-w-7",
            showFurigana ? "pt-[0.88em]" : "pt-[0.45em]",
            isActive
              ? "font-semibold text-primary"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {verseLabel}
        </button>
        <p
          lang="ja"
          className={cn(
            "scripture min-w-0 flex-1 select-none",
            fontFace === "sans" && "scripture-sans",
            !showFurigana && "scripture-no-furigana",
          )}
          style={{ fontSize: SCRIPTURE_SIZES[fontStep] }}
        >
          {verse.tokens.map((token, tokenIndex) => (
            <TokenView
              key={`${verse.n}-${tokenIndex}`}
              id={`${editionId}-${verse.n}-${tokenIndex}`}
              token={token}
              gloss={isClickable(token) ? glosses[token.g] : undefined}
              handle={glossHandle}
            />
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
            <div
              className={cn(
                "border-l-2 border-border/65 pl-3.5 md:border-l-0 md:pl-0",
                showFurigana ? "md:pt-[0.55em]" : "md:pt-[0.15em]",
              )}
            >
              <p
                className={cn(
                  "scripture-en text-foreground/88",
                  fontFace === "sans" && "scripture-en-sans",
                )}
                style={{
                  fontSize: ENGLISH_SIZES[fontStep],
                }}
              >
                {englishNumbers.map((num, idx) => (
                  <span key={num}>
                    {idx > 0 ? " " : null}
                    <button
                      type="button"
                      tabIndex={showEnglish ? 0 : -1}
                      onClick={() => onJumpToVerse(num, true)}
                      aria-label={`${translation} verse ${num}`}
                      className={cn(
                        "verse-mark mr-1.5 cursor-pointer align-super text-[0.68em] font-medium transition-colors",
                        idx === 0 && "hidden md:inline",
                        isActive
                          ? "font-semibold text-primary"
                          : "text-muted-foreground hover:text-foreground",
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

const TokenView = memo(function TokenView({
  id,
  token,
  gloss,
  handle,
}: {
  id: string;
  token: Token;
  gloss?: Gloss;
  handle: ReturnType<typeof createPopoverHandle<GlossPayload>>;
}) {
  const ruby = token.t === "word" ? token.r : undefined;
  const payload = useMemo<GlossPayload | undefined>(
    () => (gloss ? { gloss, ruby } : undefined),
    [gloss, ruby],
  );

  if (!isClickable(token) || !gloss || !payload) return token.s;

  const label = ruby ? `${token.s}、${ruby}` : token.s;

  return (
    <PopoverTrigger
      id={id}
      handle={handle}
      payload={payload}
      nativeButton={false}
      render={<span />}
      className="gloss-token"
      aria-label={label}
    >
      {ruby ? (
        <ruby>
          {token.s}
          <rt>{ruby}</rt>
        </ruby>
      ) : (
        token.s
      )}
    </PopoverTrigger>
  );
});

function GlossCard({ gloss, ruby, fontFace }: GlossPayload & { fontFace: ScriptureFace }) {
  const japaneseFont = fontFace === "sans" ? "scripture-sans" : "font-serif";
  const query = encodeURIComponent(gloss.jisho);
  const isNote = gloss.source === "note";

  return (
    <>
      <PopoverHeader className="gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-md bg-muted px-1.5 py-0.5 text-[0.7rem] font-medium text-muted-foreground">
            {gloss.pos}
          </span>
          <span
            className={cn(
              "rounded-md px-1.5 py-0.5 text-[0.7rem] font-medium",
              isNote
                ? "bg-note-surface text-note"
                : "bg-secondary text-secondary-foreground",
            )}
          >
            {sourceLabel[gloss.source]}
            {isNote ? <span lang="ja"> · 文語の注</span> : null}
          </span>
        </div>

        <div className="flex items-baseline gap-2.5 pt-0.5">
          <PopoverTitle
            className={cn(japaneseFont, "text-2xl leading-tight font-medium")}
            lang="ja"
          >
            {gloss.lemma}
          </PopoverTitle>
          {gloss.reading && gloss.reading !== gloss.lemma ? (
            <PopoverDescription
              className={cn(japaneseFont, "text-base text-foreground/75")}
              lang="ja"
            >
              {gloss.reading}
            </PopoverDescription>
          ) : null}
        </div>

        {ruby && ruby !== gloss.reading ? (
          <p className="text-xs text-muted-foreground">
            Reading here:{" "}
            <span className={cn(japaneseFont, "text-foreground/85")} lang="ja">
              {ruby}
            </span>
          </p>
        ) : null}
      </PopoverHeader>

      {gloss.senses.length > 1 ? (
        <ol className="list-decimal space-y-1 pl-4 text-sm leading-relaxed text-foreground/95 marker:text-muted-foreground">
          {gloss.senses.map((sense) => (
            <li key={sense}>{sense}</li>
          ))}
        </ol>
      ) : (
        <p className="text-sm leading-relaxed text-foreground/95">
          {gloss.senses[0]}
        </p>
      )}

      {gloss.note ? (
        <p className="rounded-md border border-border/70 bg-muted/55 px-2.5 py-2 text-xs leading-relaxed text-muted-foreground">
          {gloss.note}
        </p>
      ) : null}

      <div className="border-t border-border/70 pt-2.5">
        <a
          className="inline-flex items-center gap-1.5 text-xs font-medium text-primary underline-offset-4 hover:underline"
          href={`https://jisho.org/search/${query}`}
          target="_blank"
          rel="noreferrer"
        >
          <span>Open &ldquo;{gloss.jisho}&rdquo; on Jisho</span>
          <ExternalLink className="size-3" />
        </a>
      </div>
    </>
  );
}
