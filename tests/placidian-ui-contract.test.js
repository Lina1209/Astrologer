import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Placidus primary-direction UI renders pair-specific readings for both ordinary and aspect rays", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /const placidianReadings=interpretPlacidianDirectionPairs\(supported\.slice\(0,100\)\)/);
  assert.match(html, /const aspectReadings=interpretPlacidianDirectionPairs\(aspectDirections\.directions\.slice\(0,100\)\)/);
  assert.match(html, /Адресная расшифровка каждой парной дирекции/);
  assert.match(html, /placidianReadings\.map\(item=>/);
  assert.match(html, /Адресная расшифровка аспектных дирекций/);
  assert.match(html, /aspectReadings\.map\(item=>/);
});

test("UI keeps unsupported pairs separate and does not invent a key date", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /Пары без поддержанной геометрии/);
  assert.match(html, /Возраст и календарная дата намеренно не рассчитываются/);
  assert.match(html, /не прошёл независимую числовую сверку с GERMES 2\.43/);
});
