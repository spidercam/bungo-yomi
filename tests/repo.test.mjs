import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  currentPnpmPin,
  pinPackageManager,
  restorePnpmSpecifier,
  selectPnpm12,
} from "../scripts/resolve-pnpm-pin.mjs";
import {
  bookNames,
  bookSlug,
  bookTitle,
  isClickable,
  testamentFor,
  testaments,
} from "../src/lib/chapter.ts";

const root = path.resolve(import.meta.dirname, "..");

describe("resolve-pnpm-pin", () => {
  it("selects the newest stable pnpm 12.x at least 24 hours old", () => {
    const now = Date.parse("2026-12-10T12:00:00Z");
    const timeMap = {
      "11.9.0": "2026-11-01T00:00:00Z",
      "12.9.0": "2026-12-01T00:00:00Z",
      "12.10.0": "2026-12-08T00:00:00Z",
      "12.11.0-rc.1": "2026-12-08T00:00:00Z",
      "12.11.0": "2026-12-10T00:00:00Z", // younger than 24h
      "13.0.0": "2026-12-01T00:00:00Z",
    };
    assert.equal(selectPnpm12(timeMap, now), "12.10.0");
  });

  it("extracts and updates packageManager pins", () => {
    const sample = '{\n  "packageManager": "pnpm@12.26.0"\n}\n';
    assert.equal(currentPnpmPin(sample), "12.26.0");
    assert.equal(
      pinPackageManager(sample, "12.27.0"),
      '{\n  "packageManager": "pnpm@12.27.0"\n}\n',
    );
    assert.throws(() => pinPackageManager(sample, "12.27.0-beta.1"));
  });

  it("restores the mise.lock pnpm specifier to major 12", () => {
    const lock = [
      "[[tools.node]]",
      'specifiers = ["26"]',
      "",
      "[[tools.pnpm]]",
      'version = "12.27.0"',
      'specifiers = ["12.27.0"]',
      "",
    ].join("\n");
    const restored = restorePnpmSpecifier(lock);
    assert.match(
      restored,
      /\[\[tools\.pnpm\]\]\nversion = "12\.27\.0"\nspecifiers = \["12"\]/,
    );
  });
});

describe("chapter helpers", () => {
  it("formats book titles and slugs across Old and New Testaments", () => {
    assert.equal(bookNames.length, 66);
    assert.equal(bookTitle("Genesis"), "Book of Genesis");
    assert.equal(bookTitle("1 Samuel"), "First Book of Samuel");
    assert.equal(bookTitle("John"), "Gospel of John");
    assert.equal(bookTitle("Acts"), "Acts of the Apostles");
    assert.equal(bookTitle("Romans"), "Epistle to the Romans");
    assert.equal(bookTitle("1 Corinthians"), "First Epistle to the Corinthians");
    assert.equal(bookTitle("2 Timothy"), "Second Epistle to Timothy");
    assert.equal(bookTitle("3 John"), "Third Epistle of John");
    assert.equal(bookTitle("Revelation"), "Revelation of John");

    assert.equal(bookSlug("Song of Solomon"), "song-of-solomon");
    assert.equal(bookSlug("1 Corinthians"), "1-corinthians");
    assert.equal(bookSlug("2 Thessalonians"), "2-thessalonians");
  });

  it("identifies clickable tokens", () => {
    assert.equal(isClickable({ t: "text", s: "を" }), false);
    assert.equal(
      isClickable({ t: "word", s: "神", r: "かみ", g: "神|かみ" }),
      true,
    );
    assert.equal(
      isClickable({ t: "name", s: "イエス", g: "name|イエス" }),
      true,
    );
  });
});

describe("generated scripture data integrity", () => {
  it("keeps all 66 books and 1,189 chapters aligned with valid gloss references", () => {
    let totalChapters = 0;
    for (const name of bookNames) {
      const slug = bookSlug(name);
      const dataPath = path.join(root, "src/data", `${slug}.json`);
      assert.ok(fs.existsSync(dataPath), `Missing data file for ${name}`);
      const book = JSON.parse(fs.readFileSync(dataPath, "utf8"));
      totalChapters += book.chapters.length;
      const isOldTestament = testamentFor(name) === testaments[0];
      const expectedEditions = isOldTestament ? ["meiji"] : ["taisho", "meiji"];

      book.chapters.forEach((chapter, index) => {
        assert.equal(chapter.number, index + 1, `${name} chapter numbering`);
        const kjvCount = chapter.kjv.length;
        assert.ok(kjvCount > 0, `${name} ${chapter.number} has KJV verses`);
        assert.deepEqual(
          chapter.editions.map((ed) => ed.id),
          expectedEditions,
          `${name} ${chapter.number} editions`,
        );

        for (const edition of chapter.editions) {
          const verses = edition.paragraphs.flat();
          const covered = verses.reduce(
            (sum, v) => sum + ((v.end ?? v.n) - v.n + 1),
            0,
          );
          assert.equal(
            covered,
            kjvCount,
            `${name} ${chapter.number} (${edition.id}) verse coverage`,
          );

          for (const verse of verses) {
            for (const token of verse.tokens) {
              if (token.t !== "text") {
                const gloss = book.glosses[token.g];
                assert.ok(
                  gloss,
                  `Missing gloss ${token.g} in ${name} ${chapter.number}:${verse.n}`,
                );
                assert.ok(
                  gloss.senses.length > 0,
                  `Empty senses for ${token.g} in ${name}`,
                );
              }
            }
          }
        }
      });
    }
    assert.equal(totalChapters, 1189);
  });
});
