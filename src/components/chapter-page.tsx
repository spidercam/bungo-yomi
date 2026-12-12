import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Reader } from "@/components/reader";
import { getChapterPageData } from "@/lib/book";
import { bookTitle, type BookName } from "@/lib/chapter";

export function chapterMetadata(book: BookName, chapter: string): Metadata {
  return {
    title: `文語読み — ${bookTitle(book)} ${chapter} (Bungo & KJV)`,
    description: `Read ${book} ${chapter} in the classical Japanese Bible alongside the King James Version, with furigana, verse-by-verse sync, and English glosses from JMdict.`,
  };
}

export function renderChapter(book: BookName, chapter: string) {
  const data = getChapterPageData(book, Number(chapter));
  if (!data) notFound();
  return <Reader data={data} />;
}
