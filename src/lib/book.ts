import acts from "@/data/acts.json";
import romans from "@/data/romans.json";
import matthew from "@/data/matthew.json";
import luke from "@/data/luke.json";
import mark from "@/data/mark.json";
import john from "@/data/john.json";
import firstCorinthians from "@/data/1-corinthians.json";
import secondCorinthians from "@/data/2-corinthians.json";
import galatians from "@/data/galatians.json";
import ephesians from "@/data/ephesians.json";
import philippians from "@/data/philippians.json";
import colossians from "@/data/colossians.json";
import firstThessalonians from "@/data/1-thessalonians.json";
import secondThessalonians from "@/data/2-thessalonians.json";
import firstTimothy from "@/data/1-timothy.json";
import secondTimothy from "@/data/2-timothy.json";
import type { Book, BookName, ChapterPageData, Gloss } from "@/lib/chapter";

const books: Record<BookName, Book> = {
  Matthew: matthew as Book,
  Mark: mark as Book,
  Luke: luke as Book,
  John: john as Book,
  Acts: acts as Book,
  Romans: romans as Book,
  "1 Corinthians": firstCorinthians as Book,
  "2 Corinthians": secondCorinthians as Book,
  "Galatians": galatians as Book,
  "Ephesians": ephesians as Book,
  "Philippians": philippians as Book,
  "Colossians": colossians as Book,
  "1 Thessalonians": firstThessalonians as Book,
  "2 Thessalonians": secondThessalonians as Book,
  "1 Timothy": firstTimothy as Book,
  "2 Timothy": secondTimothy as Book,
};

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
    glosses,
  };
}
