# 文語読み

A parallel reader for learning classical Japanese from the public-domain 文語訳 Bible alongside the English King James Version (1611). It covers all 260 New Testament chapters from Matthew through Revelation, with verse-by-verse synchronized alignment, live chapter and verse navigation, and a toggleable single-column Japanese view.

Open the chapter and verse menu to switch books. John remains at the home page. The other Gospels start at `/matthew/1/`, `/mark/1/` and `/luke/1/`. Acts starts at `/acts/1/` and Romans at `/romans/1/`. The letters after Romans use lowercase, hyphenated URLs such as `/1-corinthians/13/` and `/3-john/1/`. Revelation ends at `/revelation/22/`. All 27 books support links to an edition and verse, such as `/mark/16/?ed=meiji#v20`.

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

Add each book as JSON anywhere under `src/data/` using the chapter, edition, paragraph, verse and token structure in `john.json`. The script includes book titles, token text (`s`) and readings (`r`) from every edition. If the character set changes, it downloads missing originals and installs missing Python tools in `.font-venv` (requires venv and pip). Include the updated `src/fonts/Scripture*.woff2` and `src/fonts/coverage.json` with the book so other builds can skip regeneration.

The script selects plain Japanese glyphs with `ss01` and checks glyphs and advances against the originals. Characters missing from one face use the CSS fallback, including 唾 in Sans. The character 湱 in Meiji Luke 21:25 uses bundled Noto Serif TC and Noto Sans TC subsets. Generation stops if a character has no bundled font.

`pnpm chapter` rebuilds `src/data/john.json` from `data/taisho-marked.txt`, `data/meiji-john.wiki`, `data/kjv-john.txt`, and `data/gloss-table.mjs`. Chapters are marked with `##` headings in the Taishō and KJV files and `== 第n章 ==` headings in the Meiji file. The 1917 verses are checked against `data/taisho-plain.json` before the file is written.

The same command builds `src/data/mark.json` from `data/taisho-mark.txt`, `data/taisho-mark-plain.json`, `data/meiji-mark.wiki` and `data/kjv-mark.txt`. Mark’s Meiji readings are already in modern kana. Entries in `data/mark-glosses.json` link additional readings to shared glosses and supply short English study notes for new vocabulary.

The remaining books use the same file naming pattern as Mark. Matthew and Luke share additional entries in `data/matthew-luke-glosses.json`. Acts and Romans reuse the four Gospels’ glosses and share `data/acts-romans-glosses.json`. The books from 1 Corinthians through Revelation extend the shared vocabulary in `data/epistles-glosses.json`. The `dictionary` entries contain a JMdict headword, reading and short English sense. The `aliases` map other readings to existing entries, and `notes` supply contextual glosses.

`pnpm build` writes a static site to `out/`. Pushes to `master` run that build and deploy it to GitHub Pages at <https://spidercam.github.io/bungo-yomi/>.

## Sources

The 1917 wording is the Taishō revision. The 1880 wording follows the public transcription of the 1904 printing of the Meiji New Testament, including that edition’s ruby, with furigana respelled in modern kana. The English parallel text is the King James Version (1611; 1769 Cambridge standard text), also in the public domain.

Mark follows the Wikisource transcriptions of [大正改訳](https://ja.wikisource.org/wiki/マルコ傳福音書_(文語訳)) and [明治元訳](https://ja.wikisource.org/wiki/馬可傳福音書(明治元訳)). Taishō readings draw on [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b41.html). The [KJV text](https://github.com/thiagobodruk/bible/blob/master/json/en_kjv.json) has normalized punctuation spacing. All 678 verse numbers are aligned. Taishō marks 7:16, 9:44, 9:46, 11:26 and 15:28 as `[なし]`. Meiji combines 1:43–44 and 5:3–4.

The remaining books use the same KJV source and the following Japanese texts.

| Book | Taishō | Meiji | Taishō readings |
| --- | --- | --- | --- |
| Matthew | [マタイ傳福音書](https://ja.wikisource.org/wiki/マタイ傳福音書(文語訳)) | [馬太傳福音書](https://ja.wikisource.org/wiki/馬太傳福音書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b40.html) |
| Luke | [ルカ傳福音書](https://ja.wikisource.org/wiki/ルカ傳福音書(文語訳)) | [路加傳福音書](https://ja.wikisource.org/wiki/路加傳福音書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b42.html) |
| Acts | [使徒行傳](https://ja.wikisource.org/wiki/使徒行傳(文語訳)) | [使徒行傳](https://ja.wikisource.org/wiki/使徒行傳(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b44.html) |
| Romans | [ロマ人への書](https://ja.wikisource.org/wiki/ロマ人への書(文語訳)) | [羅馬書](https://ja.wikisource.org/wiki/羅馬書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b45.html) |
| 1 Corinthians | [コリント人への前の書](https://ja.wikisource.org/wiki/コリント人への前の書(文語訳)) | [哥林多前書](https://ja.wikisource.org/wiki/哥林多前書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b46.html) |
| 2 Corinthians | [コリント人への後の書](https://ja.wikisource.org/wiki/コリント人への後の書(文語訳)) | [哥林多後書](https://ja.wikisource.org/wiki/哥林多後書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b47.html) |
| Galatians | [ガラテヤ人への書](https://ja.wikisource.org/wiki/ガラテヤ人への書_(文語訳)) | [加拉太書](https://ja.wikisource.org/wiki/加拉太書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b48.html) |
| Ephesians | [エペソ人への書](https://ja.wikisource.org/wiki/エペソ人への書_(文語訳)) | [以弗所書](https://ja.wikisource.org/wiki/以弗所書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b49.html) |
| Philippians | [ピリピ人への書](https://ja.wikisource.org/wiki/ピリピ人への書_(文語訳)) | [腓立比書](https://ja.wikisource.org/wiki/腓立比書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b50.html) |
| Colossians | [コロサイ人への書](https://ja.wikisource.org/wiki/コロサイ人への書(文語訳)) | [哥羅西書](https://ja.wikisource.org/wiki/哥羅西書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b51.html) |
| 1 Thessalonians | [テサロニケ人への前の書](https://ja.wikisource.org/wiki/テサロニケ人への前の書_(文語訳)) | [帖撒羅尼迦前書](https://ja.wikisource.org/wiki/帖撒羅尼迦前書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b52.html) |
| 2 Thessalonians | [テサロニケ人への後の書](https://ja.wikisource.org/wiki/テサロニケ人への後の書_(文語訳)) | [帖撒羅尼迦後書](https://ja.wikisource.org/wiki/帖撒羅尼迦後書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b53.html) |
| 1 Timothy | [テモテへの前の書](https://ja.wikisource.org/wiki/テモテへの前の書_(文語訳)) | [提摩太前書](https://ja.wikisource.org/wiki/提摩太前書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b54.html) |
| 2 Timothy | [テモテへの後の書](https://ja.wikisource.org/wiki/テモテへの後の書_(文語訳)) | [提摩太後書](https://ja.wikisource.org/wiki/提摩太後書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b55.html) |
| Titus | [テトスへの書](https://ja.wikisource.org/wiki/テトスへの書_(文語訳)) | [提多書](https://ja.wikisource.org/wiki/提多書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b56.html) |
| Philemon | [ピレモンへの書](https://ja.wikisource.org/wiki/ピレモンへの書_(文語訳)) | [腓利門書](https://ja.wikisource.org/wiki/腓利門書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b57.html) |
| Hebrews | [ヘブル人への書](https://ja.wikisource.org/wiki/ヘブル人への書_(文語訳)) | [希伯來書](https://ja.wikisource.org/wiki/希伯來書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b58.html) |
| James | [ヤコブの書](https://ja.wikisource.org/wiki/ヤコブの書(文語訳)) | [雅各書](https://ja.wikisource.org/wiki/雅各書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b59.html) |
| 1 Peter | [ペテロの前の書](https://ja.wikisource.org/wiki/ペテロの前の書_(文語訳)) | [彼得前書](https://ja.wikisource.org/wiki/彼得前書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b60.html) |
| 2 Peter | [ペテロの後の書](https://ja.wikisource.org/wiki/ペテロの後の書_(文語訳)) | [彼得後書](https://ja.wikisource.org/wiki/彼得後書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b61.html) |
| 1 John | [ヨハネの第一の書](https://ja.wikisource.org/wiki/ヨハネの第一の書(文語訳)) | [約翰第一書](https://ja.wikisource.org/wiki/約翰第一書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b62.html) |
| 2 John | [ヨハネの第二の書](https://ja.wikisource.org/wiki/ヨハネの第二の書(文語訳)) | [約翰第二書](https://ja.wikisource.org/wiki/約翰第二書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b63.html) |
| 3 John | [ヨハネの第三の書](https://ja.wikisource.org/wiki/ヨハネの第三の書(文語訳)) | [約翰第三書](https://ja.wikisource.org/wiki/約翰第三書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b64.html) |
| Jude | [ユダの書](https://ja.wikisource.org/wiki/ユダの書_(文語訳)) | [猶太書](https://ja.wikisource.org/wiki/猶太書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b65.html) |
| Revelation | [ヨハネの默示録](https://ja.wikisource.org/wiki/ヨハネの默示録(文語訳)) | [約翰默示録](https://ja.wikisource.org/wiki/約翰默示録(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b66.html) |

The reader aligns 1,071 verse numbers in Matthew and 1,151 in Luke. Taishō marks Matthew 17:21, 18:11, 23:14 and Luke 17:36, 23:17 as `[なし]`. Luke 2:4–5 follows the verse break in the ruby edition. Meiji combines Luke 8:41–42, 11:5–6, 20:42–43 and 24:6–7. Its final verse of Luke 17 is numbered 36 in the transcription. The reader places that sentence at 37 with the corresponding KJV and Taishō text and inserts `[なし]` at 36.

Acts covers 1,007 verse numbers and Romans covers 433. Taishō marks Acts 8:37, 15:34, 24:7, 28:29 and Romans 16:24 as `[なし]`. The reader splits the combined Taishō prayer in Acts 1:24–25 before ユダ. Meiji Acts 15 skips the sentence at KJV verse 34, so the reader inserts `[なし]` there and displays the remaining verses at 35–41.

Meiji combines Acts 2:34–35, 4:29–30, 15:25–26, 20:37–38, 21:35–36, 24:20–21 and 25:2–3, plus Romans 2:8–9, 3:25–26, 15:18–19 and 16:25–26.

Both Japanese editions combine 2 Corinthians 8:3–4 and Ephesians 2:14–15 and 3:14–15. Meiji also combines 1 Corinthians 5:4–5 and 15:51–52, Ephesians 1:20–21, Philippians 1:10–11, Colossians 1:3–4, 1:19–20 and 2:20–22, and 1 Thessalonians 2:11–12. The reader keeps these ranges together alongside the corresponding KJV verses.

The final eleven books cover 1,209 verse numbers. Taishō combines Titus 3:5–6, Hebrews 7:15–16 and 1 Peter 3:1–2. Meiji combines Hebrews 7:20–22, Jude 24–25 and Revelation 18:17–18. To match the KJV and Meiji numbering, the reader joins Taishō 3 John 1:14–15 at verse 14 and places the sentence from Taishō Revelation 12:18 at the beginning of 13:1.

English glosses are shortened from JMdict and JMnedict, Electronic Dictionary Research and Development Group, and are shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Notes marked 文語の注 are study notes for literary Japanese, not dictionary entries.

The serif and sans faces are Furifont, by Anthony Fu, built from Source Han Serif and Source Han Sans. The font files are under the [SIL Open Font License 1.1](public/fonts/OFL.txt). Their reserved name “Source” is not used. The readings baked into those files come from the dictionary sources listed in [public/fonts/DATA-LICENSE.md](public/fonts/DATA-LICENSE.md); the page does not display them.

## License

Cameron Morgan’s application source, scripts, and study notes marked 文語の注 are under the [MIT License](LICENSE), copyright 2026.

Borrowed material keeps its own terms, recorded in [LICENSE](LICENSE). English glosses shortened from JMdict and JMnedict, in `data/gloss-table.mjs`, `data/matthew-luke-glosses.json`, `data/acts-romans-glosses.json`, `data/epistles-glosses.json` and the generated books in `src/data/`, are shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The 1880 and 1917 New Testament wording in all 27 books is public domain. The Furifont subsets remain under the [SIL Open Font License 1.1](public/fonts/OFL.txt); the notices in `public/fonts` stay as they are, including [public/fonts/DATA-LICENSE.md](public/fonts/DATA-LICENSE.md).
