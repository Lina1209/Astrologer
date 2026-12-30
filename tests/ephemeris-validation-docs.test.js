import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const documentation = readFileSync(
  new URL("../docs/ephemeris-validation.md", import.meta.url),
  "utf8"
);

test("ephemeris validation status accurately describes the external controls", () => {
  const status = documentation.slice(
    documentation.indexOf("## Текущий статус"),
    documentation.indexOf("## Опубликованные контрольные примеры Меюса")
  );
  assert.match(status, /три apparent geocentric положения Марса/);
  assert.match(status, /144 из 144 контрольных точек/);
  assert.match(status, /по 24 эпохи на тело в диапазоне 1851–2148/);
  assert.match(status, /максимальные абсолютные остатки по телам/i);
  assert.match(status, /один apparent geocentric пример Венеры/);
  assert.doesNotMatch(status, /Меркурий, Юпитер, Сатурн, Уран, Нептун и Плутон пока не имеют/);
});

test("Venus control documentation is a real Markdown section, not escaped text", () => {
  const start = documentation.indexOf("### Опубликованный контроль Венеры");
  const end = documentation.indexOf("## Точные параметры JPL Horizons", start);
  assert.ok(start >= 0 && end > start);
  const section = documentation.slice(start, end);
  assert.match(section, /Astronomical Almanac 2016/);
  assert.ok(section.includes("2457496.000787"));
  assert.ok(section.includes("14.56313696°"));
  assert.doesNotMatch(section, /\\\\n/);
});
