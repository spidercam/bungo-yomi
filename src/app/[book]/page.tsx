import { chapterMetadata, renderChapter } from "@/components/chapter-page";
import { getChapterNumbers } from "@/lib/book";

// John retains its original numeric URLs alongside the named book routes.
export const dynamicParams = false;

export function generateStaticParams() {
  return getChapterNumbers("John").map((number) => ({
    book: String(number),
  }));
}

type Props = { params: Promise<{ book: string }> };

export async function generateMetadata({ params }: Props) {
  return chapterMetadata("John", (await params).book);
}

export default async function ChapterPage({ params }: Props) {
  return renderChapter("John", (await params).book);
}
