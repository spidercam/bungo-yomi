"use client";

import Link from "next/link";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DEFAULT_SCRIPTURE_STEP,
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
import {
  isClickable,
  type ChapterPageData,
  type Edition,
  type Gloss,
  type Token,
} from "@/lib/chapter";
import { cn } from "@/lib/utils";

const sourceLabel = {
  jmdict: "JMdict",
  jmnedict: "JMnedict",
  note: "Study note",
} as const;

const editionTitle = {
  taisho: "Taishō Revision",
  meiji: "Meiji Translation",
} as const;

const FONT_STEP_KEY = "bungo-yomi-font-step-v2";
const FONT_FACE_KEY = "bungo-yomi-font-face";

type GlossPayload = {
  gloss: Gloss;
  ruby?: string;
};

function nearestVerse(): string | undefined {
  if (window.scrollY <= 120) return;
  const marks = [...document.querySelectorAll<HTMLElement>(".verse-mark")];
  if (!marks.length) return;
  return marks.reduce((best, mark) => {
    const goal = 96;
    const dist = Math.abs(mark.getBoundingClientRect().top - goal);
    const bestDist = Math.abs(best.getBoundingClientRect().top - goal);
    return dist < bestDist ? mark : best;
  }).dataset.verse;
}

function restoreVerse(verse: string | undefined) {
  if (!verse) return;
  document
    .querySelector(`.verse-mark[data-verse="${verse}"]`)
    ?.scrollIntoView({ block: "start" });
}

function chapterHref(chapterNumber: number, editionId: Edition["id"]): string {
  const pathname = chapterNumber === 1 ? "/" : `/${chapterNumber}/`;
  return editionId === "meiji" ? `${pathname}?ed=meiji` : pathname;
}

export function Reader({ data }: { data: ChapterPageData }) {
  const { chapter, chapterCount, glosses } = data;
  const [editionId, setEditionId] = useState<Edition["id"]>("taisho");
  const [fontStep, setFontStep] = useState(DEFAULT_SCRIPTURE_STEP);
  const [fontFace, setFontFace] = useState<ScriptureFace>("serif");
  const pendingVerse = useRef<string | undefined>(undefined);
  const glossHandle = useMemo(() => createPopoverHandle<GlossPayload>(), []);

  const previousChapter = chapter.number > 1 ? chapter.number - 1 : undefined;
  const nextChapter =
    chapter.number < chapterCount ? chapter.number + 1 : undefined;
  const edition =
    chapter.editions.find((item) => item.id === editionId) ??
    chapter.editions[0];

  useEffect(() => {
    const requestedEdition = new URLSearchParams(window.location.search).get(
      "ed",
    );
    if (requestedEdition === "meiji" || requestedEdition === "taisho") {
      setEditionId(requestedEdition);
    }
    try {
      const saved = Number(localStorage.getItem(FONT_STEP_KEY));
      if (
        Number.isInteger(saved) &&
        saved >= 0 &&
        saved < SCRIPTURE_SIZES.length
      ) {
        setFontStep(saved);
      }
      const face = localStorage.getItem(FONT_FACE_KEY);
      if (face === "serif" || face === "sans") setFontFace(face);
    } catch {
      // Private browsing can block storage. The default size still works.
    }
  }, []);

  useLayoutEffect(() => {
    const verse = pendingVerse.current;
    if (!verse) return;
    pendingVerse.current = undefined;
    restoreVerse(verse);
  }, [fontStep, fontFace, editionId]);

  function chooseEdition(next: Edition["id"]) {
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
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  }

  function changeFontStep(next: number) {
    if (next === fontStep || next < 0 || next >= SCRIPTURE_SIZES.length) return;
    pendingVerse.current = nearestVerse();
    glossHandle.close();
    setFontStep(next);
    try {
      localStorage.setItem(FONT_STEP_KEY, String(next));
    } catch {
      // The size still changes for this visit.
    }
  }

  function changeFontFace(next: ScriptureFace) {
    if (next === fontFace) return;
    pendingVerse.current = nearestVerse();
    glossHandle.close();
    setFontFace(next);
    try {
      localStorage.setItem(FONT_FACE_KEY, next);
    } catch {
      // The face still changes for this visit.
    }
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div>
            <p className="font-serif text-lg leading-tight" title={edition.book}>
              Gospel of John
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <div className="flex rounded-lg bg-muted p-0.5">
              {chapter.editions.map((item) => (
                <Button
                  key={item.id}
                  size="sm"
                  variant={item.id === edition.id ? "default" : "ghost"}
                  aria-pressed={item.id === edition.id}
                  aria-label={`${editionTitle[item.id]} (${item.label}), ${item.year}`}
                  className="h-auto flex-col gap-0 px-2.5 py-1 whitespace-normal"
                  onClick={() => chooseEdition(item.id)}
                >
                  <span className="leading-tight">{editionTitle[item.id]}</span>
                  <span
                    className="text-[0.65rem] leading-tight font-normal opacity-70"
                    lang="ja"
                  >
                    ({item.label}) {item.year}
                  </span>
                </Button>
              ))}
            </div>
            <FontSettings
              step={fontStep}
              onStep={changeFontStep}
              face={fontFace}
              onFace={changeFontFace}
            />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[40rem] px-5 pt-10 pb-24 sm:px-6">
        <p className="text-center text-sm tracking-[0.18em] text-muted-foreground">
          Gospel of John
        </p>
        <p className="mt-1 text-center font-serif text-lg" lang="ja">
          {edition.book}
        </p>
        <div className="mt-2 flex items-center justify-center gap-1 sm:gap-3">
          <ChapterArrow
            direction="previous"
            targetChapter={previousChapter}
            editionId={edition.id}
          />
          <h1 className="min-w-24 text-center font-serif text-8xl leading-none font-normal">
            {chapter.number}
          </h1>
          <ChapterArrow
            direction="next"
            targetChapter={nextChapter}
            editionId={edition.id}
          />
        </div>
        <p className="mt-1 text-center text-xs tracking-[0.18em] text-muted-foreground">
          Chapter {chapter.number} of {chapterCount}
        </p>
        <p className="mt-4 text-center text-sm text-muted-foreground">
          Press a kanji or a name to open its English meaning.
        </p>
        <p className="mx-auto mt-3 max-w-md text-center text-sm leading-relaxed text-muted-foreground">
          <EditionNote id={edition.id} />
        </p>

        <article
          lang="ja"
          className={
            fontFace === "sans"
              ? "scripture scripture-sans mt-10"
              : "scripture mt-10"
          }
          style={{ fontSize: SCRIPTURE_SIZES[fontStep] }}
        >
          {edition.paragraphs.map((paragraph, index) => (
            <p key={`${edition.id}-${index}`}>
              {paragraph.map((verse) => (
                <span key={verse.n}>
                  <span className="verse-mark" data-verse={verse.n}>
                    {verse.n}
                  </span>
                  {verse.tokens.map((token, tokenIndex) => (
                    <TokenView
                      key={`${verse.n}-${tokenIndex}`}
                      id={`${edition.id}-${verse.n}-${tokenIndex}`}
                      token={token}
                      gloss={
                        isClickable(token) ? glosses[token.g] : undefined
                      }
                      handle={glossHandle}
                    />
                  ))}
                </span>
              ))}
            </p>
          ))}
        </article>

        <nav
          aria-label="Chapter navigation"
          className="mt-12 flex items-center justify-center gap-4"
        >
          <ChapterArrow
            direction="previous"
            targetChapter={previousChapter}
            editionId={edition.id}
          />
          <span className="text-xs tracking-[0.18em] text-muted-foreground">
            Chapter {chapter.number} of {chapterCount}
          </span>
          <ChapterArrow
            direction="next"
            targetChapter={nextChapter}
            editionId={edition.id}
          />
        </nav>

        <Popover
          handle={glossHandle}
          onOpenChange={(nextOpen, details) => {
            if (nextOpen && details.reason === "trigger-press") {
              const selection = window.getSelection();
              if (
                selection &&
                !selection.isCollapsed &&
                selection.toString().trim().length > 0
              ) {
                // Allow drag-selecting Japanese text without popping open a gloss.
                details.cancel();
              }
            }
          }}
        >
          {({ payload }) => (
            <PopoverContent
              className="w-[min(22rem,calc(100vw-1.5rem))] gap-3 p-4"
              align="start"
              sideOffset={8}
            >
              {payload ? <GlossCard {...payload} /> : null}
            </PopoverContent>
          )}
        </Popover>

        <footer className="mt-12 space-y-3 border-t border-border pt-6 text-sm leading-relaxed text-muted-foreground">
          <p>
            The Meiji New Testament (<span lang="ja">明治元訳</span>) is from
            1880. The Old Testament was finished in 1887, which is why the
            whole Bible is often dated 1887. The Taishō Revision (
            <span lang="ja">大正改訳</span>) is from 1917. Both texts are in
            the public domain. The Meiji wording follows the public
            transcription of the 1904 New Testament (
            <span lang="ja">新約全書</span>). Furigana is in modern kana. The
            characters of the text itself are unchanged. The typefaces are{" "}
            <a
              className="underline decoration-border underline-offset-4 hover:text-foreground"
              href="https://furifont.antfu.me/"
            >
              Furifont
            </a>{" "}
            serif and sans (SIL Open Font License, built from Source Han).
            Furifont&apos;s own furigana is turned off, so the reading above
            each kanji is the one marked on this page.
          </p>
          <p>
            English glosses are shortened from{" "}
            <a
              className="underline decoration-border underline-offset-4 hover:text-foreground"
              href="https://www.edrdg.org/jmdict/j_jmdict.html"
            >
              JMdict
            </a>{" "}
            and JMnedict (Electronic Dictionary Research and Development Group)
            and are shared under CC BY-SA 4.0. Notes marked{" "}
            <span lang="ja">文語の注</span> are study notes for literary
            Japanese, not dictionary entries.
          </p>
        </footer>
      </main>
    </div>
  );
}

function ChapterArrow({
  direction,
  targetChapter,
  editionId,
}: {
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
        className="size-11 shrink-0 rounded-full"
        disabled
        aria-label={label}
      >
        <Icon />
      </Button>
    );
  }

  return (
    <Link
      href={chapterHref(targetChapter, editionId)}
      aria-label={label}
      className={cn(
        buttonVariants({ variant: "ghost", size: "icon" }),
        "size-11 shrink-0 rounded-full",
      )}
    >
      <Icon />
    </Link>
  );
}

function TokenView({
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
  if (!isClickable(token) || !gloss) return token.s;

  const label = token.t === "word" ? `${token.s}、${token.r}` : token.s;
  const payload: GlossPayload = {
    gloss,
    ruby: token.t === "word" ? token.r : undefined,
  };

  return (
    <PopoverTrigger
      id={id}
      handle={handle}
      payload={payload}
      nativeButton={false}
      render={<span />}
      className="inline cursor-pointer select-text underline decoration-primary/30 decoration-1 underline-offset-[0.28em] hover:bg-primary/10 data-[popup-open]:bg-primary/15 focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      aria-label={label}
    >
      {token.t === "word" ? (
        <ruby>
          {token.s}
          <rt>{token.r}</rt>
        </ruby>
      ) : (
        token.s
      )}
    </PopoverTrigger>
  );
}

function EditionNote({ id }: { id: Edition["id"] }) {
  if (id === "meiji") {
    return (
      <>
        The Meiji New Testament (<span lang="ja">明治元訳</span>) dates from
        1880. 1887 is the year the Old Testament was finished and the whole
        Bible was complete. This text follows the public transcription of the
        1904 New Testament.
      </>
    );
  }

  return (
    <>
      The 1917 Taishō Revision (<span lang="ja">大正改訳</span>). This is the
      New Testament usually called the classical Japanese Bible (
      <span lang="ja">文語訳</span>).
    </>
  );
}

function GlossCard({ gloss, ruby }: GlossPayload) {
  const query = encodeURIComponent(gloss.jisho);
  return (
    <>
      <PopoverHeader>
        <p className="text-xs tracking-wide text-muted-foreground">
          {gloss.pos}
          <span className="mx-1.5">·</span>
          {sourceLabel[gloss.source]}
          {gloss.source === "note" ? (
            <span lang="ja"> (文語の注)</span>
          ) : null}
        </p>
        <PopoverTitle className="font-serif text-2xl leading-tight">
          {gloss.lemma}
        </PopoverTitle>
        <PopoverDescription className="font-serif text-base text-foreground/80">
          {gloss.reading}
          {ruby && ruby !== gloss.reading ? (
            <span className="mt-0.5 block text-sm text-muted-foreground">
              Furigana in this passage: {ruby}
            </span>
          ) : null}
        </PopoverDescription>
      </PopoverHeader>
      <ul className="space-y-1 text-sm leading-relaxed">
        {gloss.senses.map((sense) => (
          <li key={sense}>{sense}</li>
        ))}
      </ul>
      {gloss.note ? (
        <p className="text-sm leading-relaxed text-muted-foreground">
          {gloss.note}
        </p>
      ) : null}
      <a
        className="text-sm text-primary underline-offset-4 hover:underline"
        href={`https://jisho.org/search/${query}`}
        target="_blank"
        rel="noreferrer"
      >
        Open &ldquo;{gloss.jisho}&rdquo; on Jisho
      </a>
    </>
  );
}
