"use client";

import { useEffect, useRef, useState } from "react";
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
  type Chapter,
  type Edition,
  type Gloss,
  type Token,
} from "@/lib/chapter";

const sourceLabel = {
  jmdict: "JMdict",
  jmnedict: "JMnedict",
  note: "文語の注",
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

export function Reader({ chapter }: { chapter: Chapter }) {
  const [editionId, setEditionId] = useState<Edition["id"]>("taisho");
  const [openId, setOpenId] = useState<string | null>(null);
  const [fontStep, setFontStep] = useState(DEFAULT_SCRIPTURE_STEP);
  const [fontFace, setFontFace] = useState<ScriptureFace>("serif");
  const pendingVerse = useRef<string | undefined>(undefined);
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
            <p className="text-xs tracking-[0.28em] text-muted-foreground">
              文語読み
            </p>
            <p className="font-serif text-lg leading-tight">{edition.book}</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex rounded-lg bg-muted p-0.5">
              {chapter.editions.map((item) => (
                <Button
                  key={item.id}
                  size="sm"
                  variant={item.id === edition.id ? "default" : "ghost"}
                  aria-pressed={item.id === edition.id}
                  onClick={() => chooseEdition(item.id)}
                >
                  {item.label}
                  <span className="text-xs opacity-70">{item.year}</span>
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
          {edition.book}
        </p>
        <h1 className="mt-2 text-center font-serif text-8xl leading-none font-normal">
          1
        </h1>
        <p className="mt-4 text-center text-sm text-muted-foreground">
          漢字か名前を押すと、英語の意味が開きます。
        </p>
        <p className="mx-auto mt-3 max-w-md text-center text-sm leading-relaxed text-muted-foreground">
          {edition.note}
        </p>

        <article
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
                        isClickable(token)
                          ? chapter.glosses[token.g]
                          : undefined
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
            明治元訳の新約は1880年、旧約がそろったのは1887年です。大正改訳は1917年です。どちらも公表から著作権の保護期間が過ぎた本文です。明治元訳の底本は、明治37年刊『新約全書』の公開テキストです。振り仮名は現代かなづかいで、本文の字は変えていません。書体は{" "}
            <a
              className="underline decoration-border underline-offset-4 hover:text-foreground"
              href="https://furifont.antfu.me/"
            >
              Furifont
            </a>{" "}
            の明朝とゴシックです（SIL Open Font License、Source Han
            をもとにしたフォント）。フォント自身の振り仮名は止めて、このページの読みを使います。
          </p>
          <p>
            英語の語義は{" "}
            <a
              className="underline decoration-border underline-offset-4 hover:text-foreground"
              href="https://www.edrdg.org/jmdict/j_jmdict.html"
            >
              JMdict
            </a>{" "}
            と JMnedict（Electronic Dictionary Research and Development
            Group）を短く引いたものです。CC BY-SA 4.0。文語の説明は学習用の注です。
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
        </p>
        <PopoverTitle className="font-serif text-2xl leading-tight">
          {gloss.lemma}
        </PopoverTitle>
        <PopoverDescription className="font-serif text-base text-foreground/80">
          {gloss.reading}
          {ruby && ruby !== gloss.reading ? (
            <span className="mt-0.5 block text-sm text-muted-foreground">
              ここでの振り仮名は {ruby}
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
        Jishoで「{surface}」を開く
      </a>
    </>
  );
}
