import { createHash } from "node:crypto";
import { access, mkdir, readFile, writeFile } from "node:fs/promises";

const release = "https://github.com/antfu/furifont/releases/download/v0.7.0";
const files = {
  "FurifontSansVF.woff2":
    "7da32d4231ddf5fd0c4ea7654145ad92f80c563c7e7e3e7420fb944713b902c5",
  "FurifontSerifVF.woff2":
    "13198f86e9b00e26244c68492302926de17b8e5fc53db60899b30e5f5c15f7c1",
};
const dir = new URL("../src/fonts/", import.meta.url);

function sha256(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

await mkdir(dir, { recursive: true });

for (const [name, expectedHash] of Object.entries(files)) {
  const path = new URL(name, dir);
  let exists = false;
  try {
    await access(path);
    exists = true;
  } catch {
    // Download only when this checkout does not already have the file.
  }

  if (exists) {
    const existingHash = sha256(await readFile(path));
    if (existingHash === expectedHash) continue;
    throw new Error(
      `SHA-256 mismatch for local ${name}: expected ${expectedHash}, got ${existingHash}`,
    );
  }

  const response = await fetch(`${release}/${name}`);
  if (!response.ok) {
    throw new Error(`Could not download ${name} (${response.status})`);
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  const actualHash = sha256(buffer);
  if (actualHash !== expectedHash) {
    throw new Error(
      `SHA-256 mismatch for downloaded ${name}: expected ${expectedHash}, got ${actualHash}`,
    );
  }
  await writeFile(path, buffer);
  console.log(`Downloaded and verified ${name}`);
}
