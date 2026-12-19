"use client";

import { Bookmark, Check, Copy } from "lucide-react";
import { memo, useCallback, useState } from "react";
import {
  type AlignedSecondaryVerses,
  type BookName,
  type CompactToken,
  type CompactVerse,
  chapterHref,
  type Translation,
  verseHash,
} from "@/lib/chapter";
import { withBasePath } from "@/lib/site";
import { cn } from "@/lib/utils";

function plainJapaneseText(tokens: readonly CompactToken[]): string {
  return tokens
    .map((token) => (typeof token === "string" ? token : token[0]))
    .join("");
}

export const VerseRow = memo(function VerseRow({
  book,
  chapterNumber,
  preferMeiji,
  verse,
  showEnglish,
  translation,
  english,
  compareJapanese,
  secondaryAligned,
  secondaryLabel,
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
  compareJapanese: boolean;
  secondaryAligned?: AlignedSecondaryVerses;
  secondaryLabel?: string;
  bookmarked?: boolean;
  onToggleBookmark?: (verseNumber: number, snippet: string) => void;
  onJumpToVerse: (verseNumber: number, updateHash?: boolean) => void;
}) {
  const [copied, setCopied] = useState(false);

  const verseEnd = verse.end ?? verse.n;
  const verseLabel = verse.end ? `${verse.n}–${verse.end}` : String(verse.n);
  const englishNumbers = Array.from(
    { length: verseEnd - verse.n + 1 },
    (_, idx) => verse.n + idx,
  );

  const handleCopy = useCallback(() => {
    const jaText = plainJapaneseText(verse.t);
    const enText = englishNumbers
      .map((num) => english[num - 1] || "[Omitted in BSB]")
      .join(" ");
    const secondaryText =
      compareJapanese && secondaryAligned?.verses.length
        ? secondaryAligned.verses.map((v) => plainJapaneseText(v.t)).join(" ")
        : "";
    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}${withBasePath(chapterHref(book, chapterNumber, preferMeiji))}${verseHash(verse.n)}`
        : "";

    const lines = [
      `${book} ${chapterNumber}:${verseLabel}`,
      jaText,
      compareJapanese && secondaryText
        ? `${secondaryLabel ? `${secondaryLabel}: ` : ""}${secondaryText}`
        : showEnglish
          ? `${enText} (${translation})`
          : "",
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
    compareJapanese,
    english,
    englishNumbers,
    preferMeiji,
    secondaryAligned,
    secondaryLabel,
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
    >
      {/* Active / hover vertical accent indicator */}
      <span
        aria-hidden
        className="pointer-events-none absolute top-2 bottom-2 left-0 w-[2.5px] rounded-full bg-transparent transition-colors duration-200 group-hover:bg-primary/35 group-data-[active=true]:bg-primary"
      />

      {/* Left column: Japanese Bungo verse */}
      <div className="ja-cell flex items-start gap-2.5 py-2.5 pr-3 pl-3.5 transition-[padding] duration-300 md:gap-3 md:py-3 md:pl-4">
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
                  "inline-flex size-5 items-center justify-center rounded text-muted-foreground/70 transition-opacity hover:bg-muted hover:text-foreground focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-ring",
                  bookmarked
                    ? "text-primary opacity-100"
                    : "opacity-0 group-hover:opacity-100 group-data-[active=true]:opacity-75",
                )}
              >
                <Bookmark
                  className={cn("size-3", bookmarked && "fill-current")}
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
                "inline-flex size-5 items-center justify-center rounded text-muted-foreground/70 transition-opacity hover:bg-muted hover:text-foreground focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-ring",
                copied
                  ? "text-primary opacity-100"
                  : "opacity-0 group-hover:opacity-100 group-data-[active=true]:opacity-75",
              )}
            >
              {copied ? (
                <Check className="size-3" aria-hidden />
              ) : (
                <Copy className="size-3" aria-hidden />
              )}
            </button>
          </div>
        </div>
        <p lang="ja" className="scripture min-w-0 flex-1">
          {verse.t.map((token, tokenIndex) => (
            <CompactTokenView key={tokenIndex} token={token} />
          ))}
        </p>
      </div>

      {/* Right column: English verse OR NT side-by-side Japanese edition */}
      <div
        lang={compareJapanese ? "ja" : "en"}
        className="english-cell"
        aria-hidden={!showEnglish}
        inert={!showEnglish}
      >
        <div className="english-cell-clip">
          <div className="english-cell-inner pb-3 pr-3 pl-11 md:py-3 md:pr-4 md:pl-7">
            {compareJapanese ? (
              <div className="border-l-2 border-border/65 pl-3.5 md:border-l-0 md:pl-0">
                {secondaryAligned?.continuedFrom !== undefined ? (
                  <p className="pt-2 text-xs italic text-muted-foreground">
                    Combined with verse {secondaryAligned.continuedFrom} above
                    in {secondaryLabel}.
                  </p>
                ) : secondaryAligned?.verses.length ? (
                  <div className="space-y-1">
                    {secondaryAligned.verses.map((sec) => {
                      const secLabel = sec.end
                        ? `${sec.n}–${sec.end}`
                        : String(sec.n);
                      const showBadge =
                        sec.n !== verse.n || sec.end !== verse.end;
                      return (
                        <p
                          key={sec.n}
                          lang="ja"
                          className="scripture text-foreground/92"
                        >
                          {showBadge && (
                            <span className="verse-mark mr-1.5 align-super text-[0.52em] font-medium text-muted-foreground">
                              {secLabel}
                            </span>
                          )}
                          {sec.t.map((token, tokenIndex) => (
                            <CompactTokenView key={tokenIndex} token={token} />
                          ))}
                        </p>
                      );
                    })}
                  </div>
                ) : (
                  <p className="pt-2 text-xs text-muted-foreground">
                    Loading {secondaryLabel}…
                  </p>
                )}
              </div>
            ) : (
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
            )}
          </div>
        </div>
      </div>
    </div>
  );
});

export function CompactTokenView({ token }: { token: CompactToken }) {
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
