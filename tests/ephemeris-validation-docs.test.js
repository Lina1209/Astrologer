import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const documentation = readFileSync(
  new URL("../docs/ephemeris-validation.md", import.meta.url),
  "utf8"
);

test("ephemeris validation status lists only bodies without saved external controls", () => {
  const status = documentation.slice(
    documentation.indexOf("## Текущий статус"),
    documentation.indexOf("## Опубликованные контрольные примеры Меюса")
  );
  assert.match(status, /три apparent geocentric положения Марса/);
  assert.match(status, /по одному опубликованному аналитическому примеру Луны и Солнца/);
  assert.match(status, /один apparent geocentric пример Венеры/);
  for (const body of ["Меркурий", "Юпитер", "Сатурн", "Уран", "Нептун", "Плутон"]) {
    assert.ok(status.includes(body), body + " must be listed as lacking an external fixture");
  }
  assert.equal(status.includes("Меркурий, Венера, Юпитер"), false,
    "Venus already has a published numerical control");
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
