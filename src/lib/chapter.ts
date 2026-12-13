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
export type WordToken = { t: "word"; s: string; r?: string; g: string };
export type NameToken = { t: "name"; s: string; g: string };
export type Token = TextToken | WordToken | NameToken;

export type Verse = { n: number; end?: number; tokens: Token[] };
export const translations = {
  KJV: "King James Version",
  BSB: "Berean Standard Bible",
} as const;
export type Translation = keyof typeof translations;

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

const oldTestament = [
  "Genesis", "Exodus", "Leviticus", "Numbers", "Deuteronomy",
  "Joshua", "Judges", "Ruth",
  "1 Samuel", "2 Samuel", "1 Kings", "2 Kings", "1 Chronicles", "2 Chronicles",
  "Ezra", "Nehemiah", "Esther", "Job",
  "Psalms", "Proverbs", "Ecclesiastes", "Song of Solomon",
  "Isaiah", "Jeremiah", "Lamentations", "Ezekiel", "Daniel",
  "Hosea", "Joel", "Amos", "Obadiah", "Jonah", "Micah", "Nahum",
  "Habakkuk", "Zephaniah", "Haggai", "Zechariah", "Malachi",
] as const;
const newTestament = [
  "Matthew", "Mark", "Luke", "John", "Acts", "Romans",
  "1 Corinthians", "2 Corinthians", "Galatians", "Ephesians", "Philippians",
  "Colossians", "1 Thessalonians", "2 Thessalonians", "1 Timothy", "2 Timothy",
  "Titus", "Philemon", "Hebrews", "James", "1 Peter", "2 Peter",
  "1 John", "2 John", "3 John", "Jude", "Revelation",
] as const;
export const testaments = [
  { name: "Old Testament", books: oldTestament },
  { name: "New Testament", books: newTestament },
] as const;
export const bookNames = [...oldTestament, ...newTestament] as const;
export type BookName = (typeof bookNames)[number];

export function testamentFor(book: BookName) {
  return oldTestament.some((name) => name === book) ? testaments[0] : testaments[1];
}

export function bookTitle(book: BookName): string {
  const ordinal = ["", "First ", "Second ", "Third "][Number(book[0])] ?? "";
  const name = book.replace(/^[123] /, "");
  if (testamentFor(book) === testaments[0]) return `${ordinal}Book of ${name}`;
  if (book === "Acts") return "Acts of the Apostles";
  if (["Matthew", "Mark", "Luke", "John"].includes(book)) return `Gospel of ${book}`;
  if (book === "Revelation") return "Revelation of John";
  if (["James", "Peter", "John", "Jude"].includes(name)) return `${ordinal}Epistle of ${name}`;
  const article = ["Timothy", "Titus", "Philemon"].includes(name) ? "" : "the ";
  return `${ordinal}Epistle to ${article}${name}`;
}

export function bookSlug(book: BookName): string {
  return book.toLowerCase().replaceAll(" ", "-");
}

export type ChapterPageData = {
  book: BookName;
  chapterCount: number;
  verseCounts: Record<BookName, number[]>;
  chapter: Chapter;
  bsb: string[];
  glosses: Record<string, Gloss>;
};

export function isClickable(token: Token): token is WordToken | NameToken {
  return token.t === "word" || token.t === "name";
}
