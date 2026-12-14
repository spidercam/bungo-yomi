import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Reader } from "@/components/reader";
import { getChapterPageData } from "@/lib/book";
import { bookTitle, chapterPath, type BookName } from "@/lib/chapter";

export function chapterMetadata(book: BookName, chapter: string): Metadata {
  const title = `Seisho Study — ${bookTitle(book)} ${chapter} (Bungo & KJV or BSB)`;
  const description = `Read ${book} ${chapter} in the classical Japanese Bible verse by verse alongside the King James Version or Berean Standard Bible.`;
  const canonical = chapterPath(book, Number(chapter));

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      title,
      description,
      url: canonical,
      type: "article",
    },
    twitter: {
      title,
      description,
    },
  };
}

export function renderChapter(book: BookName, chapter: string) {
  const data = getChapterPageData(book, Number(chapter));
  if (!data) notFound();
  return <Reader data={data} />;
}
