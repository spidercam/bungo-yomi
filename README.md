# 文語読み

A parallel reader for learning classical Japanese from the public-domain 文語訳 Bible alongside the English King James Version (1611). It covers all 16 chapters of Mark and all 21 chapters of John, with verse-by-verse synchronized alignment, live chapter and verse navigation, and a toggleable single-column Japanese view.

Open the chapter and verse menu to switch books. John remains at the home page and Mark starts at `/mark/1/`. Both books support links to an edition and verse, such as `/mark/16/?ed=meiji#v20`.

Two Japanese texts sit behind the switch at the top:

- **大正改訳 (1917)** is the New Testament usually called 文語訳.
- **明治元訳 (1880)** is the earlier New Testament. The Old Testament of that translation was finished in 1887, which is why the whole Bible is often dated 1887.

Kanji carry furigana in modern kana (which can be toggled on or off in the display menu). The characters of the text itself are unchanged. Press a kanji or a name and an English gloss opens. Word senses are shortened from [JMdict](https://www.edrdg.org/jmdict/j_jmdict.html) and JMnedict. A link opens the same headword on Jisho. The display button beside the theme control changes the scripture size, switches between [Furifont](https://furifont.antfu.me/) Serif and Furifont Sans, and toggles furigana visibility. Those choices stay in this browser. Furifont’s own furigana is turned off, so the reading above each kanji stays the one marked in the text. Light and dark follow the system theme until you switch them.

## Run it

Local Node and pnpm come from [mise](https://mise.jdx.dev/). `mise.toml` requests Node 26 and pnpm 12, and `mise.lock` pins the resolved versions. Install them with `mise install`.

```bash
pnpm install
pnpm dev
```

The dev server listens on port 3847. The reader shares two regular-weight Furifont subsets across all books. With Python 3.9+ available, `pnpm dev` checks coverage at startup and `pnpm build` checks after chapter generation. To refresh a running checkout, use `pnpm fonts`.

Add each book as JSON anywhere under `src/data/` using the chapter, edition, paragraph, verse and token structure in `john.json`. The script includes token text (`s`) and readings (`r`) from every edition. If the character set changes, it downloads missing originals and installs missing Python tools in `.font-venv` (requires venv and pip). Include the updated `src/fonts/Scripture*.woff2` and `src/fonts/coverage.json` with the book so other builds can skip regeneration.

The script selects plain Japanese glyphs with `ss01` and checks glyphs and advances against the originals. Characters missing from one face use the CSS fallback, including 唾 in Sans. Generation stops and lists any characters missing from both originals.

`pnpm chapter` rebuilds `src/data/john.json` from `data/taisho-marked.txt`, `data/meiji-john.wiki`, `data/kjv-john.txt`, and `data/gloss-table.mjs`. Chapters are marked with `##` headings in the Taishō and KJV files and `== 第n章 ==` headings in the Meiji file. The 1917 verses are checked against `data/taisho-plain.json` before the file is written.

The same command builds `src/data/mark.json` from `data/taisho-mark.txt`, `data/taisho-mark-plain.json`, `data/meiji-mark.wiki` and `data/kjv-mark.txt`. Mark’s Meiji readings are already in modern kana. Entries in `data/mark-glosses.json` link additional readings to shared glosses and supply short English study notes for new vocabulary.

`pnpm build` writes a static site to `out/`. Pushes to `master` run that build and deploy it to GitHub Pages at <https://spidercam.github.io/bungo-yomi/>.

## Sources

The 1917 wording is the Taishō revision. The 1880 wording follows the public transcription of the 1904 printing of the Meiji New Testament, including that edition’s ruby, with furigana respelled in modern kana. The English parallel text is the King James Version (1611; 1769 Cambridge standard text), also in the public domain.

Mark follows the Wikisource transcriptions of [大正改訳](https://ja.wikisource.org/wiki/マルコ傳福音書_(文語訳)) and [明治元訳](https://ja.wikisource.org/wiki/馬可傳福音書(明治元訳)). Taishō readings draw on [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b41.html). The [KJV text](https://github.com/thiagobodruk/bible/blob/master/json/en_kjv.json) has normalized punctuation spacing. All 678 verse numbers are aligned. Taishō marks 7:16, 9:44, 9:46, 11:26 and 15:28 as `[なし]`. Meiji combines 1:43–44 and 5:3–4.

English glosses are shortened from JMdict and JMnedict, Electronic Dictionary Research and Development Group, and are shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Notes marked 文語の注 are study notes for literary Japanese, not dictionary entries.

The serif and sans faces are Furifont, by Anthony Fu, built from Source Han Serif and Source Han Sans. The font files are under the [SIL Open Font License 1.1](public/fonts/OFL.txt). Their reserved name “Source” is not used. The readings baked into those files come from the dictionary sources listed in [public/fonts/DATA-LICENSE.md](public/fonts/DATA-LICENSE.md); the page does not display them.

## License

Cameron Morgan’s application source, scripts, and study notes marked 文語の注 are under the [MIT License](LICENSE), copyright 2026.

Borrowed material keeps its own terms, recorded in [LICENSE](LICENSE). English glosses shortened from JMdict and JMnedict, in `data/gloss-table.mjs` and in the dictionary entries of `src/data/john.json` and `src/data/mark.json`, are shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The 1880 and 1917 New Testament wording in both books is public domain. The Furifont subsets remain under the [SIL Open Font License 1.1](public/fonts/OFL.txt); the notices in `public/fonts` stay as they are, including [public/fonts/DATA-LICENSE.md](public/fonts/DATA-LICENSE.md).
