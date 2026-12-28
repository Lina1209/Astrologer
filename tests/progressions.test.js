import test from "node:test";
import assert from "node:assert/strict";
import { calculateSecondaryProgressions } from "../src/progressions.js";

test("secondary progression uses one ephemeris day per tropical year of elapsed life", () => {
  const natalInstant = "2000-01-01T12:00:00Z";
  const targetInstant = "2030-01-01T12:00:00Z";
  const result = calculateSecondaryProgressions({ natalInstant, targetInstant });
  const expectedAge = (Date.parse(targetInstant) - Date.parse(natalInstant)) / (365.2422 * 86400000);
  assert.ok(Math.abs(result.ageYears - expectedAge) < 1e-10);
  assert.ok(Math.abs(Date.parse(result.progressedInstant) -
    (Date.parse(natalInstant) + expectedAge * 86400000)) < 1);
  assert.equal(Object.keys(result.positions).length, 24);
  assert.equal(result.targetInstant, new Date(targetInstant).toISOString());
  assert.match(result.source, /Swiss Ephemeris 3\.02\.00/);
  assert.equal(result.engineVersion, "3.02.00");
  assert.match(result.ephemeris, /DE441-derived/);
  assert.equal(result.builtInCoverage, "1200–2400 CE");
  assert.match(result.method, /один средний солнечный год жизни/);
});

test("at birth, secondary positions coincide with natal positions and form conjunctions", () => {
  const instant = "1995-07-12T08:30:00Z";
  const result = calculateSecondaryProgressions({ natalInstant: instant, targetInstant: instant });
  assert.equal(result.ageYears, 0);
  assert.equal(result.progressedInstant, new Date(instant).toISOString());
  assert.ok(result.aspects.some(a => a.progressedPlanet === "Солнце" &&
    a.natalPlanet === "Солнце" && a.name === "Соединение" && a.orb === 0));
});

test("rejects target dates before birth and invalid dates", () => {
  assert.throws(() => calculateSecondaryProgressions({
    natalInstant: "2000-01-01T00:00:00Z",
    targetInstant: "1999-12-31T23:59:59Z"
  }), /раньше момента рождения/);
  assert.throws(() => calculateSecondaryProgressions({
    natalInstant: "invalid", targetInstant: "2020-01-01T00:00:00Z"
  }), /корректную дату|часовой пояс/);
});

test("uses supplied natal positions without changing them", () => {
  const natalPositions = { "Солнце": { longitude: 15 }, "Луна": { longitude: 195 } };
  const result = calculateSecondaryProgressions({
    natalInstant: "2000-01-01T00:00:00Z",
    targetInstant: "2001-01-01T00:00:00Z",
    natalPositions
  });
  assert.ok(result.aspects.some(a => a.natalPlanet === "Солнце"));
  assert.equal(natalPositions["Солнце"].longitude, 15);
});


test("secondary progressions reject malformed custom aspect orbs",()=>{
  const base={natalInstant:"2000-01-01T00:00:00Z",targetInstant:"2001-01-01T00:00:00Z"};
  assert.throws(()=>calculateSecondaryProgressions({...base,customOrbs:null}),/должны быть объектом/);
  assert.throws(()=>calculateSecondaryProgressions({...base,customOrbs:{"Трин":-0.5}}),/от 0° до 180°/);
  assert.throws(()=>calculateSecondaryProgressions({...base,customOrbs:{"Квадрат":181}}),/от 0° до 180°/);
  assert.throws(()=>calculateSecondaryProgressions({...base,customOrbs:{"Секстиль":"5"}}),/от 0° до 180°/);
  assert.throws(()=>calculateSecondaryProgressions({...base,customOrbs:{"Неизвестный":2}}),/Неизвестный аспект/);
});

test("secondary progressions reject malformed supplied natal position maps",()=>{
 const base={natalInstant:"2000-01-01T00:00:00Z",targetInstant:"2001-01-01T00:00:00Z"};
 assert.throws(()=>calculateSecondaryProgressions({...base,natalPositions:[]}),/должны быть объектом/);
 assert.throws(()=>calculateSecondaryProgressions({...base,natalPositions:{}}),/не содержит положений/);
 assert.throws(()=>calculateSecondaryProgressions({...base,natalPositions:{"Солнце":{longitude:360}}}),/от 0° включительно до 360°/);
 assert.throws(()=>calculateSecondaryProgressions({...base,natalPositions:{"Луна":{longitude:NaN}}}),/от 0° включительно до 360°/);
});


test("secondary progressions reject timezone-less date-time strings",()=>{
 assert.throws(()=>calculateSecondaryProgressions({natalInstant:"2000-01-01T00:00:00",targetInstant:"2001-01-01T00:00:00Z"}),/должна содержать часовой пояс/);
 assert.throws(()=>calculateSecondaryProgressions({natalInstant:"2000-01-01T00:00:00Z",targetInstant:"2001-01-01T00:00:00"}),/должна содержать часовой пояс/);
 assert.doesNotThrow(()=>calculateSecondaryProgressions({natalInstant:"2000-01-01T00:00:00+05:00",targetInstant:"2001-01-01T00:00:00Z"}));
});


test("secondary progressions are invariant to equivalent ISO timezone representations",()=>{
 const utc=calculateSecondaryProgressions({natalInstant:"2000-01-01T12:00:00Z",targetInstant:"2030-01-01T12:00:00Z"});
 const offset=calculateSecondaryProgressions({natalInstant:"2000-01-01T17:00:00+05:00",targetInstant:"2030-01-01T17:00:00+05:00"});
 assert.equal(offset.progressedInstant,utc.progressedInstant);
 assert.equal(offset.ageYears,utc.ageYears);
 assert.deepEqual(offset.positions,utc.positions);
});

test("secondary progressions reject maps without supported planetary names", () => {
  assert.throws(() => calculateSecondaryProgressions({
    natalInstant: "2000-01-01T00:00:00Z",
    targetInstant: "2001-01-01T00:00:00Z",
    natalPositions: { "Sun": { longitude: 15 }, "Ascendant": { longitude: 123 } }
  }), /нет поддерживаемых объектов прогрессий/);
});

test("secondary progressions reject impossible Gregorian calendar dates",()=>{
 const base={targetInstant:"2030-01-01T00:00:00Z"};
 assert.throws(()=>calculateSecondaryProgressions({...base,natalInstant:"2025-02-30T12:00:00Z"}),/несуществующий календарный день/);
 assert.throws(()=>calculateSecondaryProgressions({natalInstant:"2000-01-01T00:00:00Z",targetInstant:"2025-04-31T00:00:00Z"}),/несуществующий календарный день/);
 assert.throws(()=>calculateSecondaryProgressions({natalInstant:"1900-02-29T12:00:00Z",targetInstant:"2000-01-01T00:00:00Z"}),/несуществующий календарный день/);
 assert.doesNotThrow(()=>calculateSecondaryProgressions({natalInstant:"2000-02-29T12:00:00Z",targetInstant:"2001-01-01T00:00:00Z"}));
});
