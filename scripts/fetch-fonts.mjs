import { createWriteStream } from "node:fs";
import { access, mkdir } from "node:fs/promises";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

const release = "https://github.com/antfu/furifont/releases/download/v0.7.0";
const files = ["FurifontSansVF.woff2", "FurifontSerifVF.woff2"];
const dir = new URL("../public/fonts/", import.meta.url);

await mkdir(dir, { recursive: true });

for (const name of files) {
  const path = new URL(name, dir);
  try {
    await access(path);
    continue;
  } catch {
    // Download only when this checkout does not already have the file.
  }
  const response = await fetch(`${release}/${name}`);
  if (!response.ok) {
    throw new Error(`Could not download ${name} (${response.status})`);
  }
  await pipeline(Readable.fromWeb(response.body), createWriteStream(path));
  console.log(`Downloaded ${name}`);
}
