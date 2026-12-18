import { chapterMetadata, renderChapter } from "@/components/chapter-page";

export const metadata = chapterMetadata("John", "1", { isHome: true });

export default function Home() {
  return renderChapter("John", "1", { isHome: true });
}
