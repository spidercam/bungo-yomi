import { notFound } from "next/navigation";
import { Reader } from "@/components/reader";
import { getChapterPageData } from "@/lib/book";

export default function Home() {
  const data = getChapterPageData("John", 1);
  if (!data) notFound();
  return <Reader data={data} />;
}
