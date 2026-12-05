import { Reader } from "@/components/reader";
import type { Chapter } from "@/lib/chapter";
import chapter from "@/data/chapter.json";

export default function Home() {
  return <Reader chapter={chapter as Chapter} />;
}
