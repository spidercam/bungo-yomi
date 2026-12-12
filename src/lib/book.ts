import bookJson from "@/data/john.json";
import type { Book, ChapterPageData, Gloss } from "@/lib/chapter";

const book = bookJson as Book;

export function getChapterNumbers(): number[] {
  return book.chapters.map((chapter) => chapter.number);
}

/**
 * Return a single chapter together with only the gloss entries referenced by
 * tokens in that chapter, keeping per-route serialized payloads small.
 */
export function getChapterPageData(
  chapterNumber: number,
): ChapterPageData | undefined {
  const chapter = book.chapters.find((item) => item.number === chapterNumber);
  if (!chapter) return undefined;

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
    book: book.book,
    chapterCount: book.chapters.length,
    chapter,
    glosses,
  };
}
