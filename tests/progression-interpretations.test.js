import test from "node:test";
import assert from "node:assert/strict";
import { interpretProgressions } from "../src/progression-interpretations.js";

test("interprets progressed planetary sign and house placements", () => {
  const result = interpretProgressions({
    positions: { "Солнце": { longitude: 15 }, "Луна": { longitude: 105 } },
    cusps: Array.from({ length: 12 }, (_, i) => i * 30)
  });
  assert.equal(result.placements.length, 2);
  assert.equal(result.placements[0].sign, "Овен");
  assert.equal(result.placements[0].house, 1);
  assert.match(result.placements[0].text, /самоопределение/);
  assert.match(result.note, /не научно подтверждённым прогнозом/);
});

test("interprets progressed-to-natal aspects without changing computed values", () => {
  const aspects = [{
    progressedPlanet: "Венера", natalPlanet: "Сатурн", name: "Квадрат",
    orb: 0.25, symbol: "□", separation: 90
  }];
  const result = interpretProgressions({ aspects });
  assert.equal(result.aspects.length, 1);
  assert.match(result.aspects[0].text, /конструктивного решения/);
  assert.equal(aspects[0].orb, 0.25);
});

test("does not invent interpretations for unknown bodies or aspects", () => {
  const result = interpretProgressions({
    positions: { "Неизвестная точка": { longitude: 12 } },
    aspects: [{ progressedPlanet: "X", natalPlanet: "Y", name: "Неизвестный аспект", orb: 1 }]
  });
  assert.equal(result.placements.length, 0);
  assert.equal(result.aspects.length, 0);
});

test("interprets progressed true nodes and both lunar apogee definitions", () => {
  const result = interpretProgressions({
    positions: {
      "Истинный Северный узел": { longitude: 12 },
      "Истинный Южный узел": { longitude: 192 },
      "Лилит (средний апогей)": { longitude: 125 },
      "Лилит (истинный апогей)": { longitude: 250 }
    }
  });
  assert.equal(result.placements.length, 4);
  assert.match(result.placements[0].text, /изменчивый вектор развития/);
  assert.match(result.placements[2].text, /автономии/);
});

test("labels progressed Selena h56 as a hypothetical point", () => {
  const result = interpretProgressions({
    positions: { "Селена (гипотетическая h56)": { longitude: 125 } }
  });
  assert.equal(result.placements.length, 1);
  assert.match(result.placements[0].text, /гипотетическая точка/);
});

test("includes hypothetical Selena h56 in progressed symbolic placements", () => {
  const result = interpretProgressions({
    positions: { "Селена (гипотетическая h56)": { longitude: 125 } }
  });
  assert.equal(result.placements.length, 1);
  assert.match(result.placements[0].text, /гипотетическая точка/);
});
