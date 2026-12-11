import { Reader } from "@/components/reader";
import type { Book } from "@/lib/chapter";
import book from "@/data/john.json";

export default function Home() {
  return <Reader book={book as Book} />;
}
