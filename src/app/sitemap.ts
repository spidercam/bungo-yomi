import type { MetadataRoute } from "next";
import { getVerseCounts } from "@/lib/book";
import { bookNames, chapterPath } from "@/lib/chapter";

export const dynamic = "force-static";

const SITE_URL = "https://www.seishostudy.org";

export default function sitemap(): MetadataRoute.Sitemap {
  const verseCounts = getVerseCounts();
  const entries: MetadataRoute.Sitemap = [{ url: `${SITE_URL}/support/` }];

  for (const book of bookNames) {
    const chapters = verseCounts[book].length;
    for (let ch = 1; ch <= chapters; ch++) {
      const pathname = chapterPath(book, ch);
      entries.push({
        url: `${SITE_URL}${pathname}`,
        changeFrequency: "monthly",
        priority: pathname === "/" ? 1 : 0.7,
      });
    }
  }

  return entries;
}
