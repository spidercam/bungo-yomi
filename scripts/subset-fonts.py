"""Refresh shared reader fonts when the scripture character set changes."""
import hashlib
import io
import json
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
fonts = root / "src/fonts"
runs = set()
for path in sorted((root / "src/data").rglob("*.json")):
    book = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(book, dict) or "chapters" not in book:
        continue
    for chapter in book["chapters"]:
        for edition in chapter["editions"]:
            runs.add(edition["book"])
            for paragraph in edition["paragraphs"]:
                for verse in paragraph:
                    for token in verse["tokens"]:
                        runs.add(token["s"])
                        if token.get("r"):
                            runs.add(token["r"])

characters = set("".join(runs))
if not characters:
    sys.exit("No scripture tokens found under src/data")

outputs = {family: fonts / f"Scripture{family}.woff2" for family in ("Sans", "Serif")}
# Noto TC covers rare characters absent from both Furifont faces.
fallbacks = [fonts / f"Noto{family}TC.woff2" for family in outputs]
manifest = fonts / "coverage.json"


def fingerprint():
    return {
        "characters": hashlib.sha256("".join(sorted(characters)).encode()).hexdigest(),
        **{path.name: hashlib.sha256(path.read_bytes()).hexdigest()
           for path in [*outputs.values(), *fallbacks]},
    }


if manifest.exists() and all(path.exists() for path in outputs.values()):
    if json.loads(manifest.read_text()) == fingerprint():
        sys.exit(0)

# Only install the generation tools when the checked-in fonts need updating.
try:
    import brotli
    import fontTools
    import uharfbuzz
except ImportError:
    env = root / ".font-venv"
    if Path(sys.prefix) == env:
        raise
    python = env / "bin/python"
    if python.exists() and (env / ".ready").exists():
        sys.exit(subprocess.call([python, __file__]))
    subprocess.run([sys.executable, "-m", "venv", env], check=True)
    subprocess.run([python, "-m", "pip", "install", "fonttools==4.60.2",
                    "brotli==1.2.1", "uharfbuzz==0.51.7"], check=True)
    (env / ".ready").touch()
    sys.exit(subprocess.call([python, __file__]))

subprocess.run(["node", root / "scripts/fetch-fonts.mjs"], check=True)

import uharfbuzz as hb
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

def shaper(font):
    data = io.BytesIO()
    font.flavor = None
    font.save(data)
    names = font.getGlyphOrder().copy()
    face = hb.Font(hb.Face(data.getvalue()))
    face.set_variations({"wght": 400})

    def shape(text):
        buffer = hb.Buffer()
        buffer.add_str(text)
        buffer.guess_segment_properties()
        buffer.language = "ja"
        hb.shape(face, buffer, {"ss01": True})
        return [(names[g.codepoint], p.x_advance)
                for g, p in zip(buffer.glyph_infos, buffer.glyph_positions)]

    return shape


generated = {}
uncovered = characters.copy()
for path in fallbacks:
    missing = set("帓湱獾靀鸅鸆麆麣齑齼𤧚") - set(map(chr, TTFont(path).getBestCmap()))
    if missing:
        sys.exit(f"{path.name} is missing {sorted(missing)}")
uncovered -= set("帓湱獾靀鸅鸆麆麣齑齼𤧚")
for family in outputs:
    font = TTFont(fonts / f"Furifont{family}VF.woff2")
    original = shaper(font)
    mapping = set(map(ord, characters)) & font.getBestCmap().keys()
    # Use the plain Japanese glyphs selected by ss01 directly in the cmap.
    plain = {code: original(chr(code))[0][0] for code in mapping}
    for table in font["cmap"].tables:
        if table.isUnicode():
            for code in table.cmap.keys() & mapping:
                table.cmap[code] = plain[code]
    options = subset.Options()
    options.layout_features = ["liga", "kern", "ccmp"]
    options.name_IDs.append(13)
    options.name_IDs.append(14)
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=mapping)
    subsetter.subset(font)
    instantiateVariableFont(font, {"wght": 400}, inplace=True)
    result = shaper(font)
    for run in runs:
        if original(run) != result(run):
            raise ValueError((run, original(run), result(run)))
    font.flavor = "woff2"
    data = io.BytesIO()
    font.save(data)
    data.seek(0)
    covered = set(map(chr, TTFont(data).getBestCmap()))
    if not mapping.issubset(set(map(ord, covered))):
        sys.exit(f"{family} subset lost characters")
    uncovered -= covered
    generated[family] = data.getvalue()
    print(f"{family}: {len(covered)} characters, fallback: {sorted(characters - covered)}")

if uncovered:
    sys.exit(f"No bundled face covers {sorted(uncovered)}. Add a fallback font.")

for family, path in outputs.items():
    path.write_bytes(generated[family])
manifest.write_text(json.dumps(fingerprint(), indent=2) + "\n")
