import {
  bookSlug,
  expandGloss,
  type BookName,
  type CompactEdition,
  type CompactGloss,
  type Gloss,
} from "@/lib/chapter";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

function assetUrl(path: string): string {
  return `${basePath}${path}`;
}

const glossCache = new Map<string, Promise<Record<string, Gloss>>>();
const meijiCache = new Map<string, Promise<CompactEdition>>();
const bsbCache = new Map<string, Promise<string[][]>>();
let verseCountsPromise: Promise<Record<BookName, number[]>> | undefined;

export function loadChapterGlosses(
  book: BookName,
  chapterNumber: number,
): Promise<Record<string, Gloss>> {
  const key = `${bookSlug(book)}/${chapterNumber}`;
  let pending = glossCache.get(key);
  if (!pending) {
    pending = fetch(assetUrl(`/data/g/${key}.json`))
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to load glosses (${res.status})`);
        return res.json() as Promise<Record<string, CompactGloss>>;
      })
      .then((compact) => {
        const expanded: Record<string, Gloss> = {};
        for (const [glossKey, entry] of Object.entries(compact)) {
          expanded[glossKey] = expandGloss(entry);
        }
        return expanded;
      })
      .catch((error) => {
        glossCache.delete(key);
        throw error;
      });
    glossCache.set(key, pending);
  }
  return pending;
}

export function loadMeijiEdition(
  book: BookName,
  chapterNumber: number,
): Promise<CompactEdition> {
  const key = `${bookSlug(book)}/${chapterNumber}`;
  let pending = meijiCache.get(key);
  if (!pending) {
    pending = fetch(assetUrl(`/data/m/${key}.json`))
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to load Meiji edition (${res.status})`);
        return res.json() as Promise<CompactEdition>;
      })
      .catch((error) => {
        meijiCache.delete(key);
        throw error;
      });
    meijiCache.set(key, pending);
  }
  return pending;
}

export function loadBookBsb(book: BookName): Promise<string[][]> {
  const slug = bookSlug(book);
  let pending = bsbCache.get(slug);
  if (!pending) {
    pending = fetch(assetUrl(`/data/b/${slug}.json`))
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to load BSB (${res.status})`);
        return res.json() as Promise<string[][]>;
      })
      .catch((error) => {
        bsbCache.delete(slug);
        throw error;
      });
    bsbCache.set(slug, pending);
  }
  return pending;
}

export function loadVerseCounts(): Promise<Record<BookName, number[]>> {
  if (!verseCountsPromise) {
    verseCountsPromise = import("@/data/verse-counts.json").then(
      (mod) => mod.default as Record<BookName, number[]>,
    );
  }
  return verseCountsPromise;
}

export type SearchChapterTuple = [
  jaVerses: [verseNum: number, text: string][],
  kjvTexts: string[],
];
export type SearchBookTuple = [bookIndex: number, chapters: SearchChapterTuple[]];
export type SearchBucketKey = "nt" | "ot1" | "ot2" | "ot3" | "ot4";

const searchBucketCache = new Map<SearchBucketKey, Promise<SearchBookTuple[]>>();

export function loadSearchBucket(
  bucket: SearchBucketKey,
): Promise<SearchBookTuple[]> {
  let pending = searchBucketCache.get(bucket);
  if (!pending) {
    pending = fetch(assetUrl(`/data/search/${bucket}.json`))
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to load search index (${res.status})`);
        return res.json() as Promise<SearchBookTuple[]>;
      })
      .catch((error) => {
        searchBucketCache.delete(bucket);
        throw error;
      });
    searchBucketCache.set(bucket, pending);
  }
  return pending;
}
