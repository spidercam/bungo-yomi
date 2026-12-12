import fs from "node:fs";
import path from "node:path";
import { rows } from "../data/gloss-table.mjs";

const root = path.resolve(import.meta.dirname, "..");
const plain = JSON.parse(
  fs.readFileSync(path.join(root, "data/taisho-plain.json"), "utf8"),
);

const glosses = {};
for (const row of rows) {
  for (const key of row.keys) {
    if (glosses[key]) throw new Error(`Duplicate gloss key: ${key}`);
    glosses[key] = {
      lemma: row.lemma,
      reading: row.reading,
      pos: row.pos,
      senses: row.senses,
      source: row.source,
      jisho: row.jisho,
      note: row.note,
    };
  }
}

const NAMES = [
  "エルサレム",
  "バプテスマ",
  "ナタナエル",
  "イスラエル",
  "カペナウム",
  "カペナウン",
  "ベテサイダ",
  "ベツサイダ",
  "ガリラヤ",
  "メツシヤ",
  "キリスト",
  "パリサイ",
  "ベタニヤ",
  "ヨルダン",
  "アンデレ",
  "ヨハネ",
  "ピリポ",
  "ナザレ",
  "エリヤ",
  "イザヤ",
  "シモン",
  "ペテロ",
  "メシヤ",
  "モーセ",
  "ヨセフ",
  "イエス",
  "ユダヤ",
  "ケパ",
  "ラビ",
  "ヨナ",
  "レビ",
  "カナ",
].sort((a, b) => b.length - a.length);

const MODERN = {
  すなはち: "すなわち",
  よろづのもの: "よろずのもの",
  つかは: "つかわ",
  いへ: "いえ",
  ちすぢ: "ちすじ",
  じやうよく: "じょうよく",
  くはへ: "くわえ",
  つたは: "つたわ",
  よげんしや: "よげんしゃ",
  なんぢ: "なんじ",
  なんぢら: "なんじら",
  しゆ: "しゅ",
  なほ: "なお",
  こゑ: "こえ",
  みづ: "みず",
  さづ: "さず",
  むかふ: "むかう",
  うへ: "うえ",
  かへりみ: "かえりみ",
  いづく: "いずく",
  つひ: "つい",
  きやうだい: "きょうだい",
  まづ: "まず",
  となへ: "となえ",
  いつはり: "いつわり",
  おほい: "おおい",
  わう: "おう",
  つかひ: "つかい",
  あらは: "あらわ",
  いひ: "いい",
  いふ: "いう",
  とは: "とわ",
  とひ: "とい",
  とふ: "とう",
  こたへ: "こたえ",
  あひ: "あい",
  あへ: "あえ",
  をれ: "おれ",
  をんな: "おんな",
  をる: "おる",
  // John 2
  ぶだうしゆ: "ぶどうしゅ",
  かかはり: "かかわり",
  むかひ: "むかい",
  そなへ: "そなえ",
  ふるまひ: "ふるまい",
  かはり: "かわり",
  おほよ: "およ",
  たけなは: "たけなわ",
  おひ: "おい",
  たふ: "たお",
  なは: "なわ",
  りやうがへ: "りょうがえ",
  あきなひ: "あきない",
  おもひ: "おもい",
  くらは: "くらわ",
  よみがへ: "よみがえ",
  せいしよ: "せいしょ",
  おほく: "おおく",
  みづから: "みずから",
  ゆゑ: "ゆえ",
  いはひ: "いわい",
  すぎこしのいはひ: "すぎこしのいわい",
  じふ: "じゅう",
};

// Readings that legitimately contain non-initial は/ひ/ふ/へ/ほ or づ/ぢ in modern kana.
const MODERN_H_ALLOWLIST = new Set(["はは", "こひつじ", "あくるひ", "そは"]);
const MODERN_DAKUTEN_ALLOWLIST = new Set();

function modernize(reading) {
  return MODERN[reading] ?? reading;
}

function assertModernKana(reading, label) {
  if (
    /[ゐゑを]/.test(reading) ||
    (/[ぢづ]/.test(reading) && !MODERN_DAKUTEN_ALLOWLIST.has(reading)) ||
    (/.[はひふへほ]/.test(reading) && !MODERN_H_ALLOWLIST.has(reading)) ||
    /(?:くは|ぐは|^わう|[^い]わう|[きしちにひみりぎじぢびぴ]やう|じ[やゆよ]|しゆ|り[やゆよ])/.test(
      reading,
    )
  ) {
    throw new Error(`Unmodernized historical kana (${reading}) in ${label}`);
  }
}

function glossId(surface, reading) {
  return `${surface}|${reading}`;
}

function pushText(tokens, text) {
  if (!text) return;
  let i = 0;
  while (i < text.length) {
    const name = NAMES.find((entry) => text.startsWith(entry, i));
    if (name) {
      tokens.push({ t: "name", s: name, g: `name|${name}` });
      i += name.length;
      continue;
    }
    let j = i + 1;
    while (j < text.length && !NAMES.some((entry) => text.startsWith(entry, j))) {
      j += 1;
    }
    tokens.push({ t: "text", s: text.slice(i, j) });
    i = j;
  }
}

function assertNoBareKanji(tokens, label) {
  for (const token of tokens) {
    if (token.t !== "word" && /[々〇\u3400-\u9fff]/.test(token.s)) {
      throw new Error(`Unannotated kanji in ${label}: ${token.s}`);
    }
  }
}

function parseMarked(marked, label = marked) {
  const tokens = [];
  const pattern = /([々〇\u3400-\u9fff]+)\{([^}]+)\}/g;
  let cursor = 0;
  for (const match of marked.matchAll(pattern)) {
    pushText(tokens, marked.slice(cursor, match.index));
    assertModernKana(match[2], `${label} (${match[1]})`);
    tokens.push({
      t: "word",
      s: match[1],
      r: match[2],
      g: glossId(match[1], match[2]),
    });
    cursor = match.index + match[0].length;
  }
  pushText(tokens, marked.slice(cursor));
  assertNoBareKanji(tokens, label);
  return tokens;
}

function stripMarked(marked) {
  return marked.replace(/\{[^}]+\}/g, "");
}

function parseMeiji(source) {
  const chapters = [];
  let paragraphs = [];
  let current = [];
  let sawHeading = false;
  let expectedVerse = 1;

  function finishParagraph() {
    if (current.length) {
      paragraphs.push(current);
      current = [];
    }
  }

  function finishChapter() {
    finishParagraph();
    if (paragraphs.length) chapters.push(paragraphs);
    paragraphs = [];
  }

  for (const rawLine of source.split("\n")) {
    const line = rawLine.trim();
    if (!line) {
      finishParagraph();
      continue;
    }
    if (/^==\s*第.+章\s*==$/.test(line)) {
      finishChapter();
      sawHeading = true;
      expectedVerse = 1;
      continue;
    }
    if (!sawHeading) throw new Error(`Meiji verse before a chapter heading: ${line}`);
    const verseMatch = line.match(/^(\d+)\s+([\s\S]+)$/);
    if (!verseMatch) throw new Error(`Bad Meiji line: ${line}`);
    const n = Number(verseMatch[1]);
    if (n !== expectedVerse) {
      throw new Error(
        `Expected Meiji chapter ${chapters.length + 1} verse ${expectedVerse}, got ${n}`,
      );
    }
    expectedVerse += 1;
    const body = verseMatch[2];
    const tokens = [];
    const pattern = /\{\{ruby\|([^|]+)\|([^}]+)\}\}/g;
    let cursor = 0;
    for (const match of body.matchAll(pattern)) {
      pushText(tokens, body.slice(cursor, match.index));
      const surface = match[1];
      const reading = modernize(match[2]);
      assertModernKana(
        reading,
        `Meiji ${chapters.length + 1}:${n} (${surface})`,
      );
      tokens.push({
        t: "word",
        s: surface,
        r: reading,
        g: glossId(surface, reading),
      });
      cursor = match.index + match[0].length;
    }
    pushText(tokens, body.slice(cursor));
    assertNoBareKanji(tokens, `Meiji ${chapters.length + 1}:${n}`);
    current.push({ n, tokens });
  }
  finishChapter();
  return chapters;
}

function parseTaisho(source) {
  const chapters = new Map();
  let chapterNumber = null;
  let expectedVerse = 1;
  let verses = [];

  function finishChapter() {
    if (chapterNumber === null) return;
    const sourceVerses = plain.chapters[String(chapterNumber)]?.verses;
    if (!sourceVerses) {
      throw new Error(`No plain text for Taisho chapter ${chapterNumber}`);
    }
    const expectedCount = Object.keys(sourceVerses).length;
    if (verses.length !== expectedCount) {
      throw new Error(
        `Taisho chapter ${chapterNumber} has ${verses.length} verses, expected ${expectedCount}`,
      );
    }
    chapters.set(chapterNumber, verses);
    verses = [];
  }

  for (const rawLine of source.split("\n")) {
    const line = rawLine.trim();
    if (!line) continue;
    const heading = line.match(/^##\s*(\d+)$/);
    if (heading) {
      finishChapter();
      chapterNumber = Number(heading[1]);
      expectedVerse = 1;
      continue;
    }
    if (chapterNumber === null) {
      throw new Error(`Taisho verse before a chapter heading: ${line}`);
    }
    const match = line.match(/^(\d+)\s+([\s\S]+)$/);
    if (!match) throw new Error(`Bad Taisho line: ${line}`);
    const n = Number(match[1]);
    if (n !== expectedVerse) {
      throw new Error(
        `Expected Taisho ${chapterNumber}:${expectedVerse}, got ${n}`,
      );
    }
    expectedVerse += 1;
    const marked = match[2];
    const stripped = stripMarked(marked);
    const sourceVerses = plain.chapters[String(chapterNumber)]?.verses;
    if (!sourceVerses) {
      throw new Error(`No plain text for Taisho chapter ${chapterNumber}`);
    }
    if (stripped !== sourceVerses[String(n)]) {
      throw new Error(
        `Taisho ${chapterNumber}:${n} does not match the source.\n marked: ${stripped}\n source: ${sourceVerses[String(n)]}`,
      );
    }
    verses.push({ n, tokens: parseMarked(marked, `Taisho ${chapterNumber}:${n}`) });
  }
  finishChapter();
  return chapters;
}

function groupTaisho(verses, breaks) {
  const paragraphs = [];
  let current = [];
  for (const verse of verses) {
    current.push(verse);
    if (breaks.has(verse.n)) {
      paragraphs.push(current);
      current = [];
    }
  }
  if (current.length) paragraphs.push(current);
  return paragraphs;
}

function collectIds(paragraphs) {
  const ids = new Set();
  for (const paragraph of paragraphs) {
    for (const verse of paragraph) {
      for (const token of verse.tokens) {
        if (token.g) ids.add(token.g);
      }
    }
  }
  return ids;
}

function parseKjv(source) {
  const chapters = new Map();
  let chapterNumber = null;
  let expectedVerse = 1;
  let verses = [];

  function finishChapter() {
    if (chapterNumber === null) return;
    chapters.set(chapterNumber, verses);
    verses = [];
  }

  for (const rawLine of source.split("\n")) {
    const line = rawLine.trim();
    if (!line) continue;
    const heading = line.match(/^##\s*(\d+)$/);
    if (heading) {
      finishChapter();
      chapterNumber = Number(heading[1]);
      expectedVerse = 1;
      continue;
    }
    if (chapterNumber === null) {
      throw new Error(`KJV verse before a chapter heading: ${line}`);
    }
    const match = line.match(/^(\d+)\s+([\s\S]+)$/);
    if (!match) throw new Error(`Bad KJV line: ${line}`);
    const n = Number(match[1]);
    if (n !== expectedVerse) {
      throw new Error(
        `Expected KJV ${chapterNumber}:${expectedVerse}, got ${n}`,
      );
    }
    expectedVerse += 1;
    verses.push({ n, text: match[2] });
  }
  finishChapter();
  return chapters;
}

const meijiChapters = parseMeiji(
  fs.readFileSync(path.join(root, "data/meiji-john.wiki"), "utf8"),
);
const taishoChapters = parseTaisho(
  fs.readFileSync(path.join(root, "data/taisho-marked.txt"), "utf8"),
);
const kjvChapters = parseKjv(
  fs.readFileSync(path.join(root, "data/kjv-john.txt"), "utf8"),
);

const chapterNumbers = [...taishoChapters.keys()].sort((a, b) => a - b);
if (meijiChapters.length !== chapterNumbers.length) {
  throw new Error(
    `Expected ${chapterNumbers.length} Meiji chapters, got ${meijiChapters.length}`,
  );
}
if (kjvChapters.size !== chapterNumbers.length) {
  throw new Error(
    `Expected ${chapterNumbers.length} KJV chapters, got ${kjvChapters.size}`,
  );
}
if (chapterNumbers.some((n, index) => n !== index + 1)) {
  throw new Error(`Taisho chapters are not numbered from 1: ${chapterNumbers.join(", ")}`);
}

const used = new Set();
const chapters = chapterNumbers.map((number, index) => {
  const meiji = meijiChapters[index];
  const taisho = taishoChapters.get(number);
  const kjv = kjvChapters.get(number);
  const meijiVerses = meiji.flat();
  if (meijiVerses.length !== taisho.length) {
    throw new Error(
      `Chapter ${number}: ${taisho.length} Taisho verses and ${meijiVerses.length} Meiji verses`,
    );
  }
  if (!kjv || kjv.length !== taisho.length) {
    throw new Error(
      `Chapter ${number}: ${taisho.length} Taisho verses and ${kjv?.length ?? 0} KJV verses`,
    );
  }
  const breaks = new Set(meiji.map((paragraph) => paragraph.at(-1).n));
  const taishoParagraphs = groupTaisho(taisho, breaks);
  for (const id of collectIds([...meiji, ...taishoParagraphs])) used.add(id);

  return {
    number,
    editions: [
      {
        id: "taisho",
        label: "大正改訳",
        year: "1917",
        book: "ヨハネ傳福音書",
        paragraphs: taishoParagraphs,
      },
      {
        id: "meiji",
        label: "明治元訳",
        year: "1880",
        book: "約翰傳福音書",
        paragraphs: meiji,
      },
    ],
    kjv,
  };
});

const missing = [...used].filter((id) => !glosses[id]).sort();
const unused = Object.keys(glosses).filter((id) => !used.has(id)).sort();

if (missing.length || unused.length) {
  if (missing.length) {
    console.error(`Missing ${missing.length} glosses:`);
    for (const id of missing) console.error(id);
  }
  if (unused.length) {
    console.error(`Unused ${unused.length} glosses:`);
    for (const id of unused) console.error(id);
  }
  process.exit(1);
}

const book = {
  book: "ヨハネ傳福音書",
  chapters,
  glosses,
};

fs.writeFileSync(
  path.join(root, "src/data/john.json"),
  `${JSON.stringify(book)}\n`,
);
console.log(
  `Wrote john.json with ${used.size} glosses and ${chapters.length} chapters (${chapters
    .map((chapter) => chapter.editions[0].paragraphs.flat().length)
    .join(" + ")} verses).`,
);
