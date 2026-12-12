import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Reader } from "@/components/reader";
import { getChapterNumbers, getChapterPageData } from "@/lib/book";

export const dynamicParams = false;

export function generateStaticParams() {
  return getChapterNumbers().map((number) => ({
    chapter: String(number),
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ chapter: string }>;
}): Promise<Metadata> {
  const { chapter } = await params;
  return {
    title: `Classical Japanese — Gospel of John ${chapter}`,
    description: `Read John ${chapter} in the classical Japanese Bible, with furigana and English glosses from JMdict.`,
  };
}

export default async function ChapterPage({
  params,
}: {
  params: Promise<{ chapter: string }>;
}) {
  const { chapter } = await params;
  const chapterNumber = Number(chapter);
  const data = Number.isInteger(chapterNumber)
    ? getChapterPageData(chapterNumber)
    : undefined;
  if (!data) notFound();
  return <Reader data={data} />;
}
