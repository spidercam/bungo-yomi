"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  lazy,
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
  RotateCw,
  Search,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { FontSettings } from "@/components/font-size";
import type { ActiveGloss } from "@/components/gloss-popover";
import { ReaderFooter } from "@/components/reader-footer";
import { ThemeToggle } from "@/components/theme-toggle";
import { BookLabel, VerseNavigator } from "@/components/verse-navigator";
import { VerseRow } from "@/components/verse-row";
import {
  nearestVerse,
  restoreVerseInstant,
  useActiveVerse,
} from "@/hooks/use-active-verse";
import { useChapterAssets } from "@/hooks/use-chapter-assets";
import { useReadingHistory } from "@/hooks/use-reading-history";
import { useReadingPreferences } from "@/hooks/use-reading-preferences";
import {
  bookTitle,
  chapterHref,
  getAlignedSecondaryVerses,
  testamentFor,
  translations,
  type AlignedSecondaryVerses,
  type ChapterPageData,
  type ChapterTarget,
  type Edition,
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
  const [compareJapanese, setCompareJapanese] = useState(false);

  const [activeGloss, setActiveGloss] = useState<ActiveGloss | null>(null);
  const [glossPopoverMounted, setGlossPopoverMounted] = useState(false);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchMounted, setSearchMounted] = useState(false);
  const searchTriggerRef = useRef<HTMLButtonElement>(null);

  const {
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
  } = useChapterAssets({ book, chapterNumber, hasEditions, hasStudyAids });

  const edition =
    editionId === "meiji" && meijiEdition ? meijiEdition : data.edition;

  // Only preserve ?ed=meiji in links when the user explicitly chose the
  // secondary Meiji edition in a New Testament book.
  const preferMeiji = hasEditions && editionId === "meiji";

  const isCompareActive = hasEditions && compareJapanese;
  const secondaryEdition = isCompareActive
    ? editionId === "taisho"
      ? meijiEdition
      : data.edition
    : null;
  const secondaryMeta =
    editionId === "taisho" ? editionMeta.meiji : editionMeta.taisho;

  const totalVerses = data.kjv.length;

  const {
    pendingVerseRef,
    progressBarRef,
    activeVerseRef,
    activeVerseStore,
    setActiveVerseImperative,
    jumpToVerse,
  } = useActiveVerse({
    book,
    chapterNumber,
    editionId: edition.id,
    totalVerses,
  });

  const snapshotVerse = useCallback(() => {
    pendingVerseRef.current = nearestVerse();
  }, [pendingVerseRef]);

  const clearGloss = useCallback(() => {
    setActiveGloss(null);
  }, []);

  const {
    fontStep,
    fontFace,
    translation,
    showEnglish,
    animationsReady,
    furiganaEnabled,
    showGlossHints,
    changeFontStep,
    changeFontFace,
    toggleEnglish,
    setEnglishVisible,
    chooseTranslation,
    toggleFurigana,
    toggleGlossHints,
  } = useReadingPreferences({
    onBeforeLayoutChange: snapshotVerse,
    onClearGloss: clearGloss,
  });

  useReadingHistory({
    book,
    chapterNumber,
    getActiveVerse: activeVerseStore.get,
  });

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

  const secondaryAlignedMap = useMemo(() => {
    if (!isCompareActive || !secondaryEdition) return null;
    const secondaryVerses = secondaryEdition.paragraphs.flat();
    const map = new Map<number, AlignedSecondaryVerses>();
    for (const paragraph of edition.paragraphs) {
      for (const verse of paragraph) {
        map.set(verse.n, getAlignedSecondaryVerses(verse, secondaryVerses));
      }
    }
    return map;
  }, [edition.paragraphs, isCompareActive, secondaryEdition]);

  const english =
    translation === "BSB" && bsbChapter ? bsbChapter : data.kjv;

  // Reset compare mode if moving to an OT book (single Japanese edition)
  useEffect(() => {
    if (!hasEditions) setCompareJapanese(false);
    setActiveGloss(null);
  }, [book, chapterNumber, hasEditions]);

  // Load BSB whenever translation is BSB (including across chapter navigations)
  useEffect(() => {
    if (translation === "BSB") ensureBsb();
  }, [translation, ensureBsb]);

  // Load Meiji whenever compare mode is enabled in NT
  useEffect(() => {
    if (isCompareActive && !meijiEdition) ensureMeiji();
  }, [ensureMeiji, isCompareActive, meijiEdition]);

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
          pendingVerseRef.current = requestedVerse;
          setActiveVerseImperative(requestedVerse);
          if (hashRaf) cancelAnimationFrame(hashRaf);
          hashRaf = requestAnimationFrame(() => {
            hashRaf = 0;
            if (pendingVerseRef.current === requestedVerse) {
              pendingVerseRef.current = undefined;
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
    pendingVerseRef,
    setActiveVerseImperative,
    totalVerses,
  ]);

  // Preserve reading position across typography/edition/layout changes
  useLayoutEffect(() => {
    const verse = pendingVerseRef.current;
    if (!verse) return;
    pendingVerseRef.current = undefined;
    restoreVerseInstant(verse);
  }, [
    fontStep,
    fontFace,
    edition.id,
    showFurigana,
    showEnglish,
    isCompareActive,
    pendingVerseRef,
  ]);

  const chooseEdition = useCallback(
    (nextId: Edition["id"]) => {
      if (nextId === editionId) return;
      pendingVerseRef.current = nearestVerse();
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
    [editionId, ensureMeiji, meijiEdition, pendingVerseRef],
  );

  const handleSelectTranslation = useCallback(
    (nextTr: Translation) => {
      setCompareJapanese(false);
      chooseTranslation(nextTr, ensureBsb);
    },
    [chooseTranslation, ensureBsb],
  );

  const handleSelectCompareJapanese = useCallback(() => {
    if (!hasEditions) return;
    if (!meijiEdition) ensureMeiji();
    setCompareJapanese(true);
    setEnglishVisible(true);
  }, [ensureMeiji, hasEditions, meijiEdition, setEnglishVisible]);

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
      if (event.isComposing || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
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
        router.push(chapterHref(previous.book, previous.chapter, preferMeiji));
      } else if (event.key === "]" && next) {
        event.preventDefault();
        router.push(chapterHref(next.book, next.chapter, preferMeiji));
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
    activeVerseRef,
    chooseEdition,
    editionId,
    hasEditions,
    hasFurigana,
    jumpToVerse,
    next,
    preferMeiji,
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

  const parallelLabel = isCompareActive
    ? `${secondaryMeta.shortTitle} comparison`
    : translations[translation];

  return (
    <div className="min-h-screen">
      <a
        href="#scripture-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground focus:shadow-md"
      >
        Skip to scripture
      </a>

      {/* Sticky editorial header */}
      <header className="sticky top-0 z-30 border-b border-border/75 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-2 min-[400px]:px-4 sm:px-6">
          {/* Left: Title + live synced chapter/verse navigator */}
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <Link
              href="/"
              className="hidden shrink-0 items-baseline gap-2 whitespace-nowrap transition-opacity hover:opacity-80 sm:flex"
              title="Seisho Study — Home (John 1)"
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
              preferMeiji={preferMeiji}
              onSelectVerse={handleSelectVerse}
            />
          </div>

          {/* Right: Search + Parallel view + typography + theme */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <Button
              ref={searchTriggerRef}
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
              <Search aria-hidden className="size-3.5" />
            </Button>

            <Button
              variant="outline"
              size="sm"
              aria-pressed={showEnglish}
              aria-label={`${showEnglish ? "Hide" : "Show"} ${parallelLabel} parallel column`}
              title={`${showEnglish ? "Hide" : "Show"} parallel column (p)`}
              className="parallel-toggle h-8.5 gap-1.5 px-2.5 text-xs font-medium"
              onClick={toggleEnglish}
            >
              <Columns2 aria-hidden className="size-3.5" />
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
          id="scripture-content"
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
                preferMeiji={preferMeiji}
              />
              <ChapterPicker
                book={book}
                chapter={chapterNumber}
                count={chapterCount}
                preferMeiji={preferMeiji}
              />
              <ChapterArrow
                direction="next"
                target={next}
                preferMeiji={preferMeiji}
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
              <div className="flex flex-wrap items-center gap-3 md:pl-9">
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
                {editionError && (editionId === "meiji" || isCompareActive) ? (
                  <button
                    type="button"
                    onClick={ensureMeiji}
                    className="inline-flex items-center gap-1 text-xs font-medium text-destructive hover:underline"
                  >
                    <RotateCw aria-hidden className="size-3" />
                    Meiji failed to load — Retry
                  </button>
                ) : (
                  <span
                    className="hidden text-sm text-muted-foreground sm:inline"
                    lang="ja"
                  >
                    {editionLoading ? "読み込み中…" : edition.label}
                    {hasEditions && !editionLoading && ` (${edition.year})`}
                  </span>
                )}
              </div>

              <div className="reader-en-controls flex flex-wrap items-center gap-3">
                <div
                  className={selectorClass}
                  role="group"
                  aria-label="Parallel column text"
                >
                  {(Object.keys(translations) as Translation[]).map((id) => (
                    <button
                      key={id}
                      type="button"
                      className={optionClass}
                      aria-pressed={
                        showEnglish && !isCompareActive && translation === id
                      }
                      title={translations[id]}
                      onPointerEnter={id === "BSB" ? ensureBsb : undefined}
                      onClick={() => handleSelectTranslation(id)}
                    >
                      {id}
                    </button>
                  ))}
                  {hasEditions && (
                    <button
                      type="button"
                      className={optionClass}
                      aria-pressed={showEnglish && isCompareActive}
                      title={`Compare side-by-side with ${secondaryMeta.title} (${secondaryMeta.year})`}
                      onPointerEnter={() => {
                        if (!meijiEdition) ensureMeiji();
                      }}
                      onClick={handleSelectCompareJapanese}
                    >
                      {secondaryMeta.shortTitle}
                    </button>
                  )}
                </div>
                {showEnglish &&
                  (bsbError && !isCompareActive && translation === "BSB" ? (
                    <button
                      type="button"
                      onClick={ensureBsb}
                      className="inline-flex items-center gap-1 text-xs font-medium text-destructive hover:underline"
                    >
                      <RotateCw aria-hidden className="size-3" />
                      BSB unavailable (showing KJV) — Retry
                    </button>
                  ) : (
                    <span className="hidden text-sm text-muted-foreground sm:inline">
                      {isCompareActive ? (
                        <span lang="ja">
                          {editionLoading
                            ? "読み込み中…"
                            : `${secondaryMeta.label} (${secondaryMeta.year})`}
                        </span>
                      ) : bsbLoading && translation === "BSB" && !bsbChapter ? (
                        "Loading BSB…"
                      ) : (
                        translations[translation]
                      )}
                    </span>
                  ))}
              </div>
            </div>

            {/* Verse-by-Verse Reader (delegated gloss clicks, continuous DOM) */}
            {/* biome-ignore lint/a11y/useKeyWithClickEvents: delegates clicks from focusable child <button class="gloss-token"> elements */}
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
                        book={book}
                        chapterNumber={chapterNumber}
                        preferMeiji={preferMeiji}
                        verse={verse}
                        showEnglish={showEnglish}
                        translation={translation}
                        english={english}
                        compareJapanese={isCompareActive}
                        secondaryAligned={secondaryAlignedMap?.get(verse.n)}
                        secondaryLabel={`${secondaryMeta.shortTitle} (${secondaryMeta.year})`}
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
                href={chapterHref(previous.book, previous.chapter, preferMeiji)}
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "h-11 gap-1 px-2 sm:gap-2 sm:px-4",
                )}
              >
                <ChevronLeft aria-hidden className="size-4 text-muted-foreground" />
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
                href={chapterHref(next.book, next.chapter, preferMeiji)}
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
                <ChevronRight aria-hidden className="size-4 text-muted-foreground" />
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
                onRetry={ensureGlosses}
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
                triggerRef={searchTriggerRef}
                currentBook={book}
                currentChapter={chapterNumber}
                preferMeiji={preferMeiji}
                activeTranslation={translation}
                onSelectVerse={handleSelectVerse}
              />
            </Suspense>
          )}

          <ReaderFooter hasEditions={hasEditions} translation={translation} />
        </main>
      </div>
    </div>
  );
}

function ChapterPicker({
  book,
  chapter,
  count,
  preferMeiji,
}: {
  book: ChapterPageData["book"];
  chapter: number;
  count: number;
  preferMeiji: boolean;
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
          aria-hidden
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
            anchorRef={triggerRef}
            book={book}
            chapter={chapter}
            count={count}
            preferMeiji={preferMeiji}
          />
        </Suspense>
      )}
    </>
  );
}

function ChapterArrow({
  direction,
  target,
  preferMeiji,
}: {
  direction: "previous" | "next";
  target?: ChapterTarget;
  preferMeiji: boolean;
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
        <Icon aria-hidden />
      </Button>
    );
  }

  return (
    <Link
      href={chapterHref(target.book, target.chapter, preferMeiji)}
      aria-label={label}
      title={`${target.book} ${target.chapter} (${direction === "previous" ? "[" : "]"})`}
      className={cn(
        buttonVariants({ variant: "outline", size: "icon" }),
        "size-11 shrink-0 rounded-full bg-card text-primary hover:border-primary/60 hover:bg-primary hover:text-primary-foreground",
      )}
    >
      <Icon aria-hidden />
    </Link>
  );
}
