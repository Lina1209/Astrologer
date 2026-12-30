import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const FILE_URL = "https://ephe.scryr.io/ephe/ast5/se05145.se1";
const EXPECTED_SHA256 = "60ce5a60950d54fab2118541446bf90e8b7eb77a73397ace3610692e264bc704";
const OUTPUT = resolve("public/ephe/ast5/se05145.se1");

function sha256(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

async function existingVerifiedFile() {
  try {
    const bytes = await readFile(OUTPUT);
    return sha256(bytes) === EXPECTED_SHA256;
  } catch {
    return false;
  }
}

async function main() {
  if (await existingVerifiedFile()) {
    process.stdout.write("Verified cached Pholus ephemeris file: " + OUTPUT + "\n");
    return;
  }

  process.stdout.write("Downloading the pinned Swiss Ephemeris Pholus file...\n");
  const response = await fetch(FILE_URL, {
    headers: { "User-Agent": "Astrologer-ephemeris-bootstrap/1.0" }
  });
  if (!response.ok) {
    throw new Error("Pholus ephemeris download failed: HTTP " + response.status);
  }

  const bytes = Buffer.from(await response.arrayBuffer());
  const actual = sha256(bytes);
  if (actual !== EXPECTED_SHA256) {
    throw new Error(
      "Pholus ephemeris checksum mismatch. Expected " + EXPECTED_SHA256
      + ", received " + actual + ". Refusing to bundle unreviewed data."
    );
  }

  await mkdir(dirname(OUTPUT), { recursive: true });
  await writeFile(OUTPUT, bytes);
  process.stdout.write(
    "Downloaded and verified " + bytes.length + " bytes; SHA-256 " + actual + ".\n"
  );
}

main().catch(error => {
  process.stderr.write((error && error.stack) || String(error));
  process.stderr.write("\n");
  process.exitCode = 1;
});
