import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const worker = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");

test("service worker precaches the verified Pholus file and caches Swiss Ephemeris data", () => {
  assert.match(worker, /astrologer-shell-v4/);
  assert.ok(worker.includes('url.pathname.endsWith(".wasm")'));
  assert.ok(worker.includes('url.pathname.endsWith(".se3") || url.pathname.endsWith(".se1")'));
  assert.ok(worker.includes('"./ephe/ast5/se05145.se1"'));
});
