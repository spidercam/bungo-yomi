"use client";

import { Bookmark, Check, Copy } from "lucide-react";
import {
  Fragment,
  memo,
  type PointerEvent,
  useCallback,
  useMemo,
  useState,
} from "react";
import {
  type BookName,
  type CompactToken,
  type CompactVerse,
  chapterHref,
  type Gloss,
  type Translation,
  verseHash,
} from "@/lib/chapter";
import { withBasePath } from "@/lib/site";
import { cn } from "@/lib/utils";
import { alignVerseWords } from "@/lib/word-align";

function plainJapaneseText(tokens: readonly CompactToken[]): string {
  return tokens
    .map((token) => (typeof token === "string" ? token : token[0]))
    .join("");
}

type HoveredWord =
  { side: "ja"; glossKey: string } | { side: "en"; enIdx: number };

export const VerseRow = memo(function VerseRow({
  book,
  chapterNumber,
  preferMeiji,
  verse,
  showEnglish,
  translation,
  english,
  glosses,
  activeGlossKey,
  bookmarked,
  onToggleBookmark,
  onJumpToVerse,
}: {
  book: BookName;
  chapterNumber: number;
  preferMeiji: boolean;
  verse: CompactVerse;
  showEnglish: boolean;
  translation: Translation;
  english: string[];
  glosses?: Record<string, Gloss> | null;
  activeGlossKey?: string;
  bookmarked?: boolean;
  onToggleBookmark?: (verseNumber: number, snippet: string) => void;
  onJumpToVerse: (verseNumber: number, updateHash?: boolean) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [hovered, setHovered] = useState<HoveredWord | null>(null);

  const verseEnd = verse.end ?? verse.n;
  const verseLabel = verse.end ? `${verse.n}–${verse.end}` : String(verse.n);
  const englishNumbers = useMemo(
    () =>
      Array.from({ length: verseEnd - verse.n + 1 }, (_, idx) => verse.n + idx),
    [verse.n, verseEnd],
  );
  const englishTexts = useMemo(
    () => englishNumbers.map((num) => english[num - 1] || "[Omitted in BSB]"),
    [english, englishNumbers],
  );

  const alignment = useMemo(() => {
    if (!showEnglish || !glosses) return null;
    return alignVerseWords(verse.t, englishTexts, glosses);
  }, [showEnglish, glosses, verse.t, englishTexts]);

  const activeJaKey =
    hovered?.side === "ja"
      ? hovered.glossKey
      : hovered === null
        ? activeGlossKey
        : undefined;

  const highlightedEnIndices = useMemo(() => {
    if (!alignment || !activeJaKey) return null;
    return alignment.jaToEn.get(activeJaKey) ?? null;
  }, [alignment, activeJaKey]);

  const highlightedJaKeys = useMemo(() => {
    if (hovered?.side === "en" && alignment) {
      return alignment.enToJa.get(hovered.enIdx) ?? null;
    }
    return null;
  }, [alignment, hovered]);

  const handlePointerOver = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (event.pointerType === "touch") return;
      const target = event.target;
      if (!(target instanceof Element)) return;

      const jaToken = target.closest<HTMLElement>(".gloss-token[data-g]");
      if (jaToken) {
        const glossKey = jaToken.dataset.g;
        if (!glossKey) return;
        setHovered((prev) =>
          prev && prev.side === "ja" && prev.glossKey === glossKey
            ? prev
            : { side: "ja", glossKey },
        );
        return;
      }

      const enWord = target.closest<HTMLElement>(".en-word[data-en-idx]");
      if (enWord) {
        const enIdx = Number(enWord.dataset.enIdx);
        if (!Number.isNaN(enIdx)) {
          setHovered((prev) =>
            prev && prev.side === "en" && prev.enIdx === enIdx
              ? prev
              : { side: "en", enIdx },
          );
          return;
        }
      }

      setHovered((prev) => (prev === null ? prev : null));
    },
    [],
  );

  const handlePointerLeave = useCallback(() => {
    setHovered((prev) => (prev === null ? prev : null));
  }, []);

  const handleCopy = useCallback(() => {
    const jaText = plainJapaneseText(verse.t);
    const enText = englishTexts.join(" ");
    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}${withBasePath(chapterHref(book, chapterNumber, preferMeiji))}${verseHash(verse.n)}`
        : "";

    const lines = [
      `${book} ${chapterNumber}:${verseLabel}`,
      jaText,
      showEnglish ? `${enText} (${translation})` : "",
      url,
    ].filter(Boolean);

    navigator.clipboard
      ?.writeText(lines.join("\n"))
      .then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      })
      .catch(() => {});
  }, [
    book,
    chapterNumber,
    englishTexts,
    preferMeiji,
    showEnglish,
    translation,
    verse.n,
    verse.t,
    verseLabel,
  ]);

  return (
    <div
      id={`v${verse.n}`}
      data-verse-anchor={verse.n}
      data-verse-end={verse.end}
      className="verse-row parallel-grid group relative rounded-lg"
      onPointerOver={handlePointerOver}
      onPointerLeave={handlePointerLeave}
    >
      {/* Active / hover vertical accent indicator */}
      <span
        aria-hidden
        className="pointer-events-none absolute top-2 bottom-2 left-0 w-[2.5px] rounded-full bg-transparent transition-colors duration-200 group-hover:bg-primary/35 group-data-[active=true]:bg-primary"
      />

      {/* Left column: Japanese Bungo verse */}
      <div className="ja-cell flex items-start gap-2 py-2.5 pr-2 pl-2.5 transition-[padding] duration-300 sm:gap-2.5 sm:pr-3 sm:pl-3.5 md:gap-3 md:py-3 md:pl-4">
        <div className="ja-verse-mark flex min-w-6 shrink-0 flex-col items-end gap-1 sm:min-w-7">
          <button
            type="button"
            onClick={() => onJumpToVerse(verse.n, true)}
            aria-label={`Verse ${verseLabel}`}
            className="verse-mark cursor-pointer text-right text-xs font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground group-data-[active=true]:font-semibold group-data-[active=true]:text-primary"
          >
            {verseLabel}
          </button>
          <div className="print-hidden flex flex-col items-end gap-0.5">
            {onToggleBookmark && (
              <button
                type="button"
                onClick={() =>
                  onToggleBookmark(
                    verse.n,
                    plainJapaneseText(verse.t).slice(0, 48),
                  )
                }
                aria-pressed={Boolean(bookmarked)}
                aria-label={
                  bookmarked
                    ? `Remove bookmark for ${book} ${chapterNumber}:${verseLabel}`
                    : `Bookmark ${book} ${chapterNumber}:${verseLabel}`
                }
                title={bookmarked ? "Remove bookmark" : "Bookmark verse"}
                className={cn(
                  "inline-flex size-7 items-center justify-center rounded text-muted-foreground/70 transition-opacity hover:bg-muted hover:text-foreground focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-ring md:size-5",
                  bookmarked
                    ? "text-primary opacity-100"
                    : "opacity-0 group-hover:opacity-100 group-data-[active=true]:opacity-100 md:group-data-[active=true]:opacity-75",
                )}
              >
                <Bookmark
                  className={cn(
                    "size-3.5 md:size-3",
                    bookmarked && "fill-current",
                  )}
                  aria-hidden
                />
              </button>
            )}
            <button
              type="button"
              onClick={handleCopy}
              aria-label={
                copied
                  ? `Copied ${book} ${chapterNumber}:${verseLabel}`
                  : `Copy ${book} ${chapterNumber}:${verseLabel}`
              }
              title={copied ? "Copied" : "Copy verse and link"}
              className={cn(
                "inline-flex size-7 items-center justify-center rounded text-muted-foreground/70 transition-opacity hover:bg-muted hover:text-foreground focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-ring md:size-5",
                copied
                  ? "text-primary opacity-100"
                  : "opacity-0 group-hover:opacity-100 group-data-[active=true]:opacity-100 md:group-data-[active=true]:opacity-75",
              )}
            >
              {copied ? (
                <Check className="size-3.5 md:size-3" aria-hidden />
              ) : (
                <Copy className="size-3.5 md:size-3" aria-hidden />
              )}
            </button>
          </div>
        </div>
        <p lang="ja" className="scripture min-w-0 flex-1">
          {verse.t.map((token, tokenIndex) => (
            <CompactTokenView
              key={tokenIndex}
              token={token}
              aligned={
                typeof token !== "string" &&
                Boolean(highlightedJaKeys?.has(token[1]))
              }
            />
          ))}
        </p>
      </div>

      {/* Right column: English verse */}
      <div
        lang="en"
        className="english-cell"
        aria-hidden={!showEnglish}
        inert={!showEnglish}
      >
        <div className="english-cell-clip">
          <div className="english-cell-inner pb-3 pr-2 pl-9 sm:pr-3 sm:pl-11 md:py-3 md:pr-4 md:pl-7">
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
                    <span>
                      {alignment
                        ? alignment.verses[idx].map((seg, segIdx) =>
                            seg.kind === "word" &&
                            alignment.enToJa.has(seg.index) ? (
                              <span
                                key={seg.index}
                                className="en-word"
                                data-en-idx={seg.index}
                                data-aligned={
                                  highlightedEnIndices?.has(seg.index)
                                    ? "true"
                                    : undefined
                                }
                              >
                                {seg.text}
                              </span>
                            ) : (
                              <Fragment key={`t-${segIdx}`}>
                                {seg.text}
                              </Fragment>
                            ),
                          )
                        : englishTexts[idx]}
                    </span>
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

export function CompactTokenView({
  token,
  aligned,
}: {
  token: CompactToken;
  aligned?: boolean;
}) {
  if (typeof token === "string") return token;
  const [surface, glossKey, ruby] = token;

  return (
    <button
      type="button"
      className="gloss-token"
      data-g={glossKey}
      data-r={ruby}
      data-aligned={aligned ? "true" : undefined}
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
