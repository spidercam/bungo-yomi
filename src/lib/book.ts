import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  bookNames,
  bookSlug,
  type Book,
  type BookName,
  type ChapterPageData,
  type Gloss,
} from "@/lib/chapter";

// Read the generated corpus on the server so TypeScript doesn't infer a
// separate literal type for every verse and gloss in the corpus.
const books = Object.fromEntries(
  bookNames.map((name) => {
    const file = join(process.cwd(), "src/data", `${bookSlug(name)}.json`);
    return [name, JSON.parse(readFileSync(file, "utf8")) as Book];
  }),
) as Record<BookName, Book>;

// BSB retains empty slots for verses omitted from its main text.
const bsb: Record<string, string[][]> = JSON.parse(
  readFileSync(join(process.cwd(), "data/bsb.json"), "utf8"),
);

// Only send the lengths to the picker, keeping the other chapters server-side.
const verseCounts = Object.fromEntries(
  Object.entries(books).map(([name, book]) => [
    name,
    book.chapters.map((chapter) => chapter.kjv.length),
  ]),
) as ChapterPageData["verseCounts"];

export function getChapterNumbers(name: BookName): number[] {
  return books[name].chapters.map((chapter) => chapter.number);
}

/**
 * Return a single chapter together with only the gloss entries referenced by
 * tokens in that chapter, keeping per-route serialized payloads small.
 */
export function getChapterPageData(
  name: BookName,
  chapterNumber: number,
): ChapterPageData | undefined {
  const book = books[name];
  const chapter = book.chapters.find((item) => item.number === chapterNumber);
  if (!chapter) return undefined;

  const bsbChapter = bsb[bookSlug(name)]?.[chapterNumber - 1];
  if (bsbChapter?.length !== chapter.kjv.length) {
    throw new Error(`BSB verse count mismatch for ${name} ${chapterNumber}`);
  }

  const glosses: Record<string, Gloss> = {};
  for (const edition of chapter.editions) {
    for (const paragraph of edition.paragraphs) {
      for (const verse of paragraph) {
        for (const token of verse.tokens) {
          if (token.t !== "text" && !glosses[token.g]) {
            const gloss = book.glosses[token.g];
            if (gloss) glosses[token.g] = gloss;
          }
        }
      }
    }
  }

  return {
    book: name,
    verseCounts,
    chapterCount: book.chapters.length,
    chapter,
    bsb: bsbChapter,
    glosses,
  };
}
