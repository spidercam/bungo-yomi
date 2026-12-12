export type GlossSource = "jmdict" | "jmnedict" | "note";

export type Gloss = {
  lemma: string;
  reading: string;
  pos: string;
  senses: string[];
  source: GlossSource;
  jisho: string;
  note: string;
};

export type TextToken = { t: "text"; s: string };
export type WordToken = { t: "word"; s: string; r: string; g: string };
export type NameToken = { t: "name"; s: string; g: string };
export type Token = TextToken | WordToken | NameToken;

export type Verse = { n: number; end?: number; tokens: Token[] };
export type KjvVerse = { n: number; text: string };

export type Edition = {
  id: "taisho" | "meiji";
  label: string;
  year: string;
  book: string;
  paragraphs: Verse[][];
};

export type Chapter = {
  number: number;
  editions: Edition[];
  kjv: KjvVerse[];
};

export type Book = {
  book: string;
  chapters: Chapter[];
  glosses: Record<string, Gloss>;
};

export const bookNames = ["Matthew", "Mark", "Luke", "John", "Acts", "Romans"] as const;
export type BookName = (typeof bookNames)[number];

export function bookTitle(book: BookName): string {
  if (book === "Acts") return "Acts of the Apostles";
  if (book === "Romans") return "Epistle to the Romans";
  return `Gospel of ${book}`;
}

export type ChapterPageData = {
  book: BookName;
  chapterCount: number;
  verseCounts: Record<BookName, number[]>;
  chapter: Chapter;
  glosses: Record<string, Gloss>;
};

export function isClickable(token: Token): token is WordToken | NameToken {
  return token.t === "word" || token.t === "name";
}
