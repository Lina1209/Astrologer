import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateMeridianPrimaryDirections, rightAscensionFromEcliptic,
  equatorialFromEcliptic, trueObliquity, buildMeridianArcOptions
} from "../src/primary-directions.js";

test("converts cardinal ecliptic longitudes to right ascension", () => {
  assert.ok(Math.abs(rightAscensionFromEcliptic(0)) < 1e-10);
  assert.ok(Math.abs(rightAscensionFromEcliptic(90) - 90) < 1e-10);
  assert.ok(Math.abs(rightAscensionFromEcliptic(180) - 180) < 1e-10);
  assert.ok(Math.abs(rightAscensionFromEcliptic(270) - 270) < 1e-10);
});

test("true obliquity comes from Swiss Ephemeris and changes with date", () => {
  const j2000 = trueObliquity("2000-01-01T12:00:00Z");
  const later = trueObliquity("2100-01-01T00:00:00Z");
  assert.ok(j2000 > 23.4 && j2000 < 23.5);
  assert.ok(later < j2000);
});

test("equatorial conversion accounts for ecliptic latitude", () => {
  const onEcliptic = equatorialFromEcliptic(45, 0, 23.4);
  const aboveEcliptic = equatorialFromEcliptic(45, 10, 23.4);
  assert.notEqual(onEcliptic.rightAscension, aboveEcliptic.rightAscension);
  assert.notEqual(onEcliptic.declination, aboveEcliptic.declination);
  assert.ok(Math.abs(equatorialFromEcliptic(0, 0, 23.4).declination) < 1e-10);
});

test("calculates direct and converse meridian directions to MC and IC", () => {
  const result = calculateMeridianPrimaryDirections({
    natalInstant: "2000-01-01T12:00:00Z",
    natalPositions: { "Солнце": { longitude: 90 } },
    natalAngles: { mc: 0 },
    key: "ptolemy",
    maxYears: 100
  });
  assert.equal(result.key, "Ptolemy");
  assert.match(result.source,/Swiss Ephemeris 3\.02\.00/);
  assert.equal(result.engineVersion,"3.02.00");
  assert.match(result.ephemeris,/DE441-derived/);
  assert.ok(result.directions.some(d => d.promissor === "Солнце" && d.significator === "MC" && d.motion === "Прямая" && Math.abs(d.arc - 90) < 1e-7 && Math.abs(d.ageYears - 90) < 1e-7));
  assert.ok(result.directions.some(d => d.promissor === "Солнце" && d.significator === "IC" && d.motion === "Обратная" && Math.abs(d.arc - 90) < 1e-7));
  assert.ok(result.limitations.some(x => x.includes("не полный набор первичных дирекций")));
});

test("supports ecliptic-latitude mode and returns declination diagnostics", () => {
  const base = { natalInstant: "2000-01-01T12:00:00Z", natalPositions: { "Луна": { longitude: 45, latitude: 5 } }, natalAngles: { mc: 0 }, key: "ptolemy", maxYears: 100 };
  const zodiacal = calculateMeridianPrimaryDirections(base);
  const ecliptic = calculateMeridianPrimaryDirections({ ...base, latitudeMode: "ecliptic" });
  const a = zodiacal.directions.find(d => d.promissor === "Луна" && d.significator === "MC" && d.motion === "Прямая");
  const b = ecliptic.directions.find(d => d.promissor === "Луна" && d.significator === "MC" && d.motion === "Прямая");
  assert.notEqual(a.arc, b.arc);
  assert.equal(b.promissorEclipticLatitude, 5);
  assert.ok(Number.isFinite(b.promissorDeclination));
  assert.equal(ecliptic.latitudeMode, "ecliptic");
});

test("supports Naibod key and limits returned directions to selected age window", () => {
  const result = calculateMeridianPrimaryDirections({
    natalInstant: "1990-01-01T00:00:00Z",
    natalPositions: { "Марс": { longitude: 180 }, "Венера": { longitude: 1 } },
    natalAngles: { mc: 0 },
    key: "naibod",
    maxYears: 10,
    includeConverse: false
  });
  assert.equal(result.key, "Naibod");
  assert.ok(result.directions.every(d => d.ageYears <= 10));
  assert.ok(result.directions.every(d => ["Прямая", "Совпадение"].includes(d.motion)));
});

test("rejects timezone-less birth date-time strings", () => {
  assert.throws(() => calculateMeridianPrimaryDirections({
    natalInstant:"2000-01-01T12:00:00",natalPositions:{"Солнце":{longitude:10}},natalAngles:{mc:0}
  }),/часовым поясом/);
});

test("rejects missing birth time, MC, invalid key, latitude mode and age window", () => {
  assert.throws(() => calculateMeridianPrimaryDirections({ natalInstant: "bad", natalPositions: {}, natalAngles: { mc: 0 } }), /дата рождения/);
  assert.throws(() => calculateMeridianPrimaryDirections({ natalInstant: "2000-01-01T00:00:00Z", natalPositions: {}, natalAngles: {} }), /натального MC/);
  assert.throws(() => calculateMeridianPrimaryDirections({ natalInstant: "2000-01-01T00:00:00Z", natalPositions: {}, natalAngles: { mc: 0 }, key: "unknown" }), /ключи/);
  assert.throws(() => calculateMeridianPrimaryDirections({ natalInstant: "2000-01-01T00:00:00Z", natalPositions: {}, natalAngles: { mc: 0 }, latitudeMode: "mundane" }), /режим широты/i);
  assert.throws(() => calculateMeridianPrimaryDirections({ natalInstant: "2000-01-01T00:00:00Z", natalPositions: {}, natalAngles: { mc: 0 }, maxYears: 0 }), /Максимальный возраст/);
});


test("ecliptic latitude mode refuses missing or invalid latitude instead of assuming zero", () => {
  const base = {
    natalInstant: "2000-01-01T12:00:00Z",
    natalAngles: { mc: 0 },
    latitudeMode: "ecliptic"
  };
  assert.throws(() => calculateMeridianPrimaryDirections({
    ...base, natalPositions: { "Луна": { longitude: 45 } }
  }), /[Ээ]клиптическая широта/);
  assert.throws(() => calculateMeridianPrimaryDirections({
    ...base, natalPositions: { "Луна": { longitude: 45, latitude: 91 } }
  }), /[Ээ]клиптическая широта/);
  assert.doesNotThrow(() => calculateMeridianPrimaryDirections({
    ...base, natalPositions: { "Луна": { longitude: 45, latitude: -90 } }
  }));
});

test("rejects out-of-range MC longitude and non-boolean converse option", () => {
  const base = {
    natalInstant: "2000-01-01T12:00:00Z",
    natalPositions: { "Солнце": { longitude: 90 } },
    natalAngles: { mc: 0 }
  };
  assert.throws(() => calculateMeridianPrimaryDirections({
    ...base, natalAngles: { mc: 360 }
  }), /[Дд]олгота натального MC/);
  assert.throws(() => calculateMeridianPrimaryDirections({
    ...base, natalAngles: { mc: -1 }
  }), /[Дд]олгота натального MC/);
  assert.throws(() => calculateMeridianPrimaryDirections({
    ...base, includeConverse: "false"
  }), /includeConverse/);
});


test("rejects array maps and invalid supplied coordinates instead of silently skipping them", () => {
  const base = { natalInstant: "2000-01-01T12:00:00Z", natalPositions: {"Солнце": {longitude: 90}}, natalAngles: {mc: 0} };
  assert.throws(() => calculateMeridianPrimaryDirections({...base, natalPositions: []}), /объекта, не массива/);
  assert.throws(() => calculateMeridianPrimaryDirections({...base, natalAngles: []}), /углы должны быть объектом/);
  assert.throws(() => calculateMeridianPrimaryDirections({...base, natalPositions: {"Солнце": {longitude: 360}}}), /Долгота объекта/);
  assert.throws(() => calculateMeridianPrimaryDirections({...base, natalPositions: {"Луна": {longitude: 90, latitude: NaN}}}), /широта объекта/);
  assert.throws(() => calculateMeridianPrimaryDirections({...base, natalPositions: {"Луна": null}}), /Долгота объекта/);
});


test("rejects an empty natal position map for primary directions", () => {
  assert.throws(() => calculateMeridianPrimaryDirections({
    natalInstant: "2000-01-01T12:00:00Z", natalPositions: {}, natalAngles: {mc: 0}
  }), /не содержит объектов/);
});


test("does not duplicate coincident meridian directions and respects the maximum-age window", () => {
  const base = {
    natalInstant: "2000-01-01T12:00:00Z",
    natalAngles: { mc: 0 },
    key: "ptolemy",
    maxYears: 150,
    includeConverse: true
  };
  const coincident = calculateMeridianPrimaryDirections({
    ...base, natalPositions: { "Солнце": { longitude: 0 } }
  });
  const mcCoincidence = coincident.directions.filter(d => d.promissor === "Солнце" && d.significator === "MC");
  assert.equal(mcCoincidence.length, 1);
  assert.equal(mcCoincidence[0].motion, "Совпадение");
  assert.equal(mcCoincidence[0].arc, 0);
  assert.equal(mcCoincidence[0].ageYears, 0);

  const opposite = calculateMeridianPrimaryDirections({
    ...base, natalPositions: { "Солнце": { longitude: 180 } }
  });
  const mcOpposition = opposite.directions.filter(d => d.promissor === "Солнце" && d.significator === "MC");
  assert.equal(mcOpposition.length, 0, "180° Ptolemy arc is outside the 150-year search window");
  const icCoincidence = opposite.directions.filter(d => d.promissor === "Солнце" && d.significator === "IC");
  assert.equal(icCoincidence.length, 1, "the converse copy of an exact IC conjunction must not be duplicated");
  assert.equal(icCoincidence[0].motion, "Совпадение");
  assert.equal(icCoincidence[0].arc, 0);
});


test("meridian arc builder collapses the 0 and 180 degree direct/converse boundaries", () => {
  assert.deepEqual(buildMeridianArcOptions(0, true), [{
    motion: "Совпадение", arc: 0, arcBoundary: "conjunction", arcSignAmbiguous: false
  }]);
  assert.deepEqual(buildMeridianArcOptions(180, true), [{
    motion: "Прямая/обратная", arc: 180, arcBoundary: "half-circle", arcSignAmbiguous: true
  }]);
  assert.deepEqual(buildMeridianArcOptions(90, true), [
    { motion: "Прямая", arc: 90, arcBoundary: null, arcSignAmbiguous: false },
    { motion: "Обратная", arc: 270, arcBoundary: null, arcSignAmbiguous: false }
  ]);
  assert.deepEqual(buildMeridianArcOptions(90, false), [{
    motion: "Прямая", arc: 90, arcBoundary: null, arcSignAmbiguous: false
  }]);
  assert.throws(() => buildMeridianArcOptions(360), /диапазоне/);
});

test("rejects impossible ISO birth dates and out-of-range UTC offsets", () => {
  const base = { natalPositions: { "Солнце": { longitude: 10 } }, natalAngles: { mc: 0 } };
  for (const natalInstant of [
    "2026-02-30T12:00:00Z",
    "1900-02-29T12:00:00Z",
    "2026-04-31T12:00:00Z",
    "2026-01-01T24:00:00Z",
    "2026-01-01T12:00:00+14:01",
    "2026-01-01T12:00:00+15:00"
  ]) {
    assert.throws(() => calculateMeridianPrimaryDirections({ ...base, natalInstant }));
  }
  assert.doesNotThrow(() => calculateMeridianPrimaryDirections({
    ...base, natalInstant: "2000-02-29T12:00:00+05:00"
  }));
  assert.doesNotThrow(() => calculateMeridianPrimaryDirections({
    ...base, natalInstant: "2000-02-29T12:00:00Z"
  }));
});


test("includes all four natal angles as explicit meridian promissors when requested", () => {
  const input = {
    natalInstant: "2000-01-01T12:00:00Z",
    natalPositions: { "Солнце": { longitude: 90 } },
    natalAngles: { mc: 0, asc: 90 },
    key: "ptolemy",
    maxYears: 200,
    includeAnglesAsPromissors: true
  };
  const result = calculateMeridianPrimaryDirections(input);
  const angleRows = result.directions.filter(item => item.promissorSource === "angle");
  assert.deepEqual(new Set(angleRows.map(item => item.promissor)),
    new Set(["ASC", "DSC", "MC", "IC"]));
  assert.deepEqual(new Set(angleRows.map(item => item.significator)),
    new Set(["MC", "IC"]));
  assert.ok(angleRows.every(item => Number.isFinite(item.arc) &&
    Number.isFinite(item.ageYears) && Number.isFinite(Date.parse(item.date))));
  assert.ok(!angleRows.some(item => item.promissor === item.significator),
    "an angle must not be directed to itself");
  assert.ok(angleRows.some(item => item.promissor === "MC" && item.significator === "IC"));
  assert.ok(angleRows.some(item => item.promissor === "IC" && item.significator === "MC"));
  assert.ok(angleRows.every(item => item.promissorEclipticLatitude === 0));
  assert.equal(result.includeAnglesAsPromissors, true);
});

test("keeps angle promissors opt-in and validates the natal Ascendant", () => {
  const base = {
    natalInstant: "2000-01-01T12:00:00Z",
    natalPositions: { "Солнце": { longitude: 90 } },
    natalAngles: { mc: 0, asc: 90 },
    maxYears: 200
  };
  const defaultResult = calculateMeridianPrimaryDirections(base);
  assert.ok(defaultResult.directions.every(item => item.promissorSource === "planet"));
  assert.equal(defaultResult.includeAnglesAsPromissors, false);
  assert.throws(() => calculateMeridianPrimaryDirections({
    ...base, natalAngles: { mc: 0 }, includeAnglesAsPromissors: true
  }), /корректную долготу натального ASC/);
  assert.throws(() => calculateMeridianPrimaryDirections({
    ...base, natalAngles: { mc: 0, asc: 360 }, includeAnglesAsPromissors: true
  }), /корректную долготу натального ASC/);
});
