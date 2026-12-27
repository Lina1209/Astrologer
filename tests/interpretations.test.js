import test from "node:test";
import assert from "node:assert/strict";
import { houseOf, interpretNatalChart } from "../src/interpretations.js";

const equalCusps = Array.from({ length: 12 }, (_, i) => i * 30);

test("assigns a longitude to the correct house across the 360-degree boundary", () => {
  assert.equal(houseOf(15, equalCusps), 1);
  assert.equal(houseOf(30, equalCusps), 2);
  assert.equal(houseOf(359, equalCusps), 12);
  assert.equal(houseOf(0, equalCusps), 1);
});

test("does not invent house placements when cusps are missing or invalid", () => {
  assert.equal(houseOf(15, []), null);
  assert.equal(houseOf(15, [0, 30]), null);
  assert.equal(houseOf(Number.NaN, equalCusps), null);
});

test("builds interpretations from actual planetary longitude, house and aspect data", () => {
  const result = interpretNatalChart({
    positions: {
      "Солнце": { longitude: 15 },
      "Луна": { longitude: 125 },
      "Марс": { longitude: 95 }
    },
    cusps: equalCusps,
    aspects: [
      { a: "Солнце", b: "Луна", name: "Трин", orb: 0 },
      { a: "Солнце", b: "Марс", name: "Квадрат", orb: 0 }
    ]
  });
  assert.equal(result.placements.length, 3);
  assert.equal(result.placements[0].sign, "Овен");
  assert.equal(result.placements[0].house, 1);
  assert.match(result.placements[0].text, /самоопределение/);
  assert.equal(result.aspects.length, 2);
  assert.match(result.aspects[0].text, /естественный поток/);
  assert.match(result.note, /не научно подтверждённое/);
});

test("omits unknown house placement rather than assigning a fabricated house", () => {
  const result = interpretNatalChart({
    positions: { "Солнце": { longitude: 15 } },
    cusps: []
  });
  assert.equal(result.placements[0].house, null);
  assert.match(result.placements[0].text, /по домам не трактуется/);
});
