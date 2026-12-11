"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DEFAULT_SCRIPTURE_STEP,
  FontSettings,
  SCRIPTURE_SIZES,
  type ScriptureFace,
} from "@/components/font-size";
import {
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
  type Book,
  type Edition,
  type Gloss,
  type Token,
} from "@/lib/chapter";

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

export function Reader({ book }: { book: Book }) {
  const [chapterNumber, setChapterNumber] = useState(
    book.chapters[0]?.number ?? 1,
  );
  const [editionId, setEditionId] = useState<Edition["id"]>("taisho");
  const [openId, setOpenId] = useState<string | null>(null);
  const [fontStep, setFontStep] = useState(DEFAULT_SCRIPTURE_STEP);
  const [fontFace, setFontFace] = useState<ScriptureFace>("serif");
  const pendingVerse = useRef<string | undefined>(undefined);
  const chapter =
    book.chapters.find((item) => item.number === chapterNumber) ??
    book.chapters[0];
  const chapterIndex = book.chapters.indexOf(chapter);
  const previousChapter = book.chapters[chapterIndex - 1];
  const nextChapter = book.chapters[chapterIndex + 1];
  const edition =
    chapter.editions.find((item) => item.id === editionId) ??
    chapter.editions[0];

  useEffect(() => {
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

  useEffect(() => {
    const verse = pendingVerse.current;
    if (!verse) return;
    pendingVerse.current = undefined;
    restoreVerse(verse);
  }, [fontStep, fontFace, editionId]);

  function chooseEdition(next: Edition["id"]) {
    if (next === edition.id) return;
    pendingVerse.current = nearestVerse();
    setOpenId(null);
    setEditionId(next);
  }

  function chooseChapter(next: number) {
    if (next === chapter.number) return;
    pendingVerse.current = undefined;
    setOpenId(null);
    setChapterNumber(next);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function changeFontStep(next: number) {
    if (next === fontStep || next < 0 || next >= SCRIPTURE_SIZES.length) return;
    pendingVerse.current = nearestVerse();
    setOpenId(null);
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
    setOpenId(null);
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
          <Button
            variant="ghost"
            size="icon"
            className="size-11 shrink-0 rounded-full"
            disabled={!previousChapter}
            aria-label={
              previousChapter
                ? `Previous chapter (${previousChapter.number})`
                : "No previous chapter"
            }
            onClick={() =>
              previousChapter && chooseChapter(previousChapter.number)
            }
          >
            <ChevronLeft />
          </Button>
          <h1 className="min-w-24 text-center font-serif text-8xl leading-none font-normal">
            {chapter.number}
          </h1>
          <Button
            variant="ghost"
            size="icon"
            className="size-11 shrink-0 rounded-full"
            disabled={!nextChapter}
            aria-label={
              nextChapter
                ? `Next chapter (${nextChapter.number})`
                : "No next chapter"
            }
            onClick={() => nextChapter && chooseChapter(nextChapter.number)}
          >
            <ChevronRight />
          </Button>
        </div>
        <p className="mt-1 text-center text-xs tracking-[0.18em] text-muted-foreground">
          Chapter {chapter.number} of {book.chapters.length}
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
                        isClickable(token) ? book.glosses[token.g] : undefined
                      }
                      open={openId === `${edition.id}-${verse.n}-${tokenIndex}`}
                      onOpenChange={(next) =>
                        setOpenId(
                          next ? `${edition.id}-${verse.n}-${tokenIndex}` : null,
                        )
                      }
                    />
                  ))}
                </span>
              ))}
            </p>
          ))}
        </article>

        <footer className="mt-16 space-y-3 border-t border-border pt-6 text-sm leading-relaxed text-muted-foreground">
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

function TokenView({
  id,
  token,
  gloss,
  open,
  onOpenChange,
}: {
  id: string;
  token: Token;
  gloss?: Gloss;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  if (!isClickable(token) || !gloss) return token.s;

  const label =
    token.t === "word" ? `${token.s}、${token.r}` : token.s;

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger
        id={id}
        className="m-0 inline cursor-pointer appearance-none border-0 bg-transparent p-0 font-[inherit] leading-[inherit] text-inherit underline decoration-primary/30 decoration-1 underline-offset-[0.28em] hover:bg-primary/10 data-[popup-open]:bg-primary/15 focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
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
      <PopoverContent
        className="w-[min(22rem,calc(100vw-1.5rem))] gap-3 p-4"
        align="start"
        sideOffset={8}
      >
        <GlossCard gloss={gloss} surface={token.t === "word" ? token.s : token.s} ruby={token.t === "word" ? token.r : undefined} />
      </PopoverContent>
    </Popover>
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

function GlossCard({
  gloss,
  surface,
  ruby,
}: {
  gloss: Gloss;
  surface: string;
  ruby?: string;
}) {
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
        <p className="text-sm leading-relaxed text-muted-foreground">{gloss.note}</p>
      ) : null}
      <a
        className="text-sm text-primary underline-offset-4 hover:underline"
        href={`https://jisho.org/search/${query}`}
        target="_blank"
        rel="noreferrer"
      >
        Open &ldquo;{surface}&rdquo; on Jisho
      </a>
    </>
  );
}
