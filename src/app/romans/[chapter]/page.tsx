import { chapterMetadata, renderChapter } from "@/components/chapter-page";
import { getChapterNumbers } from "@/lib/book";

export const dynamicParams = false;

export function generateStaticParams() {
  return getChapterNumbers("Romans").map((number) => ({
    chapter: String(number),
  }));
}

type Props = { params: Promise<{ chapter: string }> };

export async function generateMetadata({ params }: Props) {
  return chapterMetadata("Romans", (await params).chapter);
}

export default async function ChapterPage({ params }: Props) {
  return renderChapter("Romans", (await params).chapter);
}
