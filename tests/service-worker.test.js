import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const worker = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");

test("service worker caches the Swiss Ephemeris WASM runtime and extended ephemeris files", () => {
  assert.match(worker, /astrologer-shell-v3/);
  assert.ok(worker.includes('url.pathname.endsWith(".wasm")'));
  assert.ok(worker.includes('url.pathname.endsWith(".se3")'));
});
