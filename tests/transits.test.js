import test from "node:test";
import assert from "node:assert/strict";
import { calculateGeocentricPositions } from "../src/ephemeris.js";
import { calculateTransits } from "../src/transits.js";

const instant = "2024-04-08T18:00:00Z";
const cusps = Array.from({ length: 12 }, (_, i) => i * 30);

test("calculates transit positions and transit-to-natal conjunctions from ephemeris data", () => {
  const current = calculateGeocentricPositions(instant);
  const natalPositions = Object.fromEntries(Object.entries(current.positions).map(([name, item]) => [name, { longitude: item.longitude }]));
  const result = calculateTransits({ natalPositions, transitInstant: instant, cusps });
  assert.equal(new Date(result.instant).toISOString(), new Date(instant).toISOString());
  assert.match(result.source, /Swiss Ephemeris 3\.02\.00/);
  assert.equal(result.engineVersion, current.engineVersion);
  assert.match(result.ephemeris, /DE441-derived/);
  assert.equal(result.builtInCoverage, "1200–2400 CE");
  assert.equal(Object.keys(result.positions).length, 26);
  assert.ok(result.aspects.length >= 12);
  assert.ok(result.aspects.every(a => Number.isFinite(a.orb) && a.orb >= 0));
  assert.ok(result.aspects.some(a => a.transitPlanet === "Солнце" && a.natalPlanet === "Солнце" && a.name === "Соединение"));
  assert.ok(result.positions["Северный узел"]);
  assert.ok(result.aspects.some(a => a.transitPlanet === "Северный узел" && a.natalPlanet === "Северный узел"));
  assert.ok(Object.values(result.positions).every(p => Number.isInteger(p.house) && p.house >= 1 && p.house <= 12));
});

test("does not invent natal positions or accept an invalid motion interval", () => {
  assert.throws(() => calculateTransits({ natalPositions: {}, transitInstant: instant }), /нет корректных долгот/);
  assert.throws(() => calculateTransits({
    natalPositions: { "Солнце": { longitude: 10 } },
    transitInstant: instant,
    lookAheadDays: 0
  }), /[Ии]нтервал оценки/);
});

test("reports houses as unknown when cusps are not provided", () => {
  const result = calculateTransits({
    natalPositions: { "Солнце": { longitude: 10 } },
    transitInstant: instant
  });
  assert.ok(Object.values(result.positions).every(p => p.house === null));
});


test("validates custom aspect orbs and rejects array-shaped natal data", () => {
  assert.throws(() => calculateTransits({ natalPositions: [], transitInstant: instant }), /Передайте рассчитанные натальные положения/);
  const natalPositions = { "Солнце": { longitude: 10 } };
  assert.throws(() => calculateTransits({ natalPositions, transitInstant: instant, customOrbs: null }), /должны быть объектом/);
  assert.throws(() => calculateTransits({ natalPositions, transitInstant: instant, customOrbs: { "Квадрат": -1 } }), /от 0° до 180°/);
  assert.throws(() => calculateTransits({ natalPositions, transitInstant: instant, customOrbs: { "Неизвестный": 3 } }), /Неизвестный аспект/);
});


test("distinguishes the selected-moment report from the separate exact-contact calendar", () => {
  const result=calculateTransits({
    natalPositions:{"Солнце":{longitude:10}},
    transitInstant:instant
  });
  const notes=result.limitations.join(" ");
  assert.match(notes,/только выбранный момент/);
  assert.match(notes,/отдельным модулем календаря транзитов/);
  assert.doesNotMatch(notes,/пока не вычисляются/);
});
