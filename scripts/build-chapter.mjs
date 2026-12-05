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
};

function modernize(reading) {
  return MODERN[reading] ?? reading;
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

function parseMarked(marked) {
  const tokens = [];
  const pattern = /([々〇\u3400-\u9fff]+)\{([^}]+)\}/g;
  let cursor = 0;
  for (const match of marked.matchAll(pattern)) {
    pushText(tokens, marked.slice(cursor, match.index));
    tokens.push({
      t: "word",
      s: match[1],
      r: match[2],
      g: glossId(match[1], match[2]),
    });
    cursor = match.index + match[0].length;
  }
  pushText(tokens, marked.slice(cursor));
  assertNoBareKanji(tokens, marked);
  return tokens;
}

function stripMarked(marked) {
  return marked.replace(/\{[^}]+\}/g, "");
}

function parseMeiji(source) {
  const paragraphs = [];
  let current = [];
  const lines = source.split("\n");
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      if (current.length) {
        paragraphs.push(current);
        current = [];
      }
      continue;
    }
    const verseMatch = line.match(/^(\d+)\s+([\s\S]+)$/);
    if (!verseMatch) throw new Error(`Bad Meiji line: ${line}`);
    const n = Number(verseMatch[1]);
    const body = verseMatch[2];
    const tokens = [];
    const pattern = /\{\{ruby\|([^|]+)\|([^}]+)\}\}/g;
    let cursor = 0;
    for (const match of body.matchAll(pattern)) {
      pushText(tokens, body.slice(cursor, match.index));
      const surface = match[1];
      const reading = modernize(match[2]);
      tokens.push({
        t: "word",
        s: surface,
        r: reading,
        g: glossId(surface, reading),
      });
      cursor = match.index + match[0].length;
    }
    pushText(tokens, body.slice(cursor));
    assertNoBareKanji(tokens, `Meiji ${n}`);
    current.push({ n, tokens });
  }
  if (current.length) paragraphs.push(current);
  return paragraphs;
}

function parseTaisho(source) {
  const verses = [];
  for (const line of source.split("\n")) {
    if (!line.trim()) continue;
    const match = line.match(/^(\d+)\s+([\s\S]+)$/);
    if (!match) throw new Error(`Bad Taisho line: ${line}`);
    const n = Number(match[1]);
    const marked = match[2];
    const stripped = stripMarked(marked);
    if (stripped !== plain.verses[String(n)]) {
      throw new Error(
        `Taisho verse ${n} does not match the source.\n marked: ${stripped}\n source: ${plain.verses[String(n)]}`,
      );
    }
    verses.push({ n, tokens: parseMarked(marked) });
  }
  if (verses.length !== 51) {
    throw new Error(`Expected 51 Taisho verses, got ${verses.length}`);
  }
  const breaks = new Set([5, 14, 18, 28, 42]);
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

const meiji = parseMeiji(
  fs.readFileSync(path.join(root, "data/meiji-john1.wiki"), "utf8"),
);
const taisho = parseTaisho(
  fs.readFileSync(path.join(root, "data/taisho-marked.txt"), "utf8"),
);
const used = new Set([...collectIds(meiji), ...collectIds(taisho)]);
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

const chapter = {
  editions: [
    {
      id: "taisho",
      label: "大正改訳",
      year: "1917",
      book: "ヨハネ傳福音書",
      note: "1917年の大正改訳。今日「文語訳」と呼ばれる新約の本文です。",
      paragraphs: taisho,
    },
    {
      id: "meiji",
      label: "明治元訳",
      year: "1880",
      book: "約翰傳福音書",
      note: "新約の明治元訳は1880年です。1887年は旧約がそろい、聖書全体になった年です。ここにある本文は明治37年（1904）の新約全書の公開テキストです。",
      paragraphs: meiji,
    },
  ],
  glosses,
};

fs.writeFileSync(
  path.join(root, "src/data/chapter.json"),
  `${JSON.stringify(chapter)}\n`,
);
console.log(
  `Wrote chapter.json with ${used.size} glosses and ${meiji.flat().length + taisho.flat().length} verses.`,
);
