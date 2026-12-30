import test from "node:test";
import assert from "node:assert/strict";
import {
  initializeSwissEphemeris,
  calculateSwissTrueObliquity,
  calculateSwissGeocentricPositions,
  calculateSwissHouses,
  loadSwissEphemerisFilesForRange,
  getPholusEphemerisStatus
} from "../src/swiss-ephemeris.js";

const instant = "2026-12-11T12:00:00Z";

test("reports the built-in Pholus fallback in a Node-only test runtime", () => {
  const status = getPholusEphemerisStatus();
  assert.equal(status.loaded, false);
  assert.equal(status.source, "built-in");
  assert.equal(status.reason, "server-or-test-runtime");
  assert.match(status.description, /старая орбита/);
});

test("initializes the official Swiss Ephemeris 3.02.00 WASM build", async () => {
  const engine = await initializeSwissEphemeris();
  assert.equal(engine.version(), "3.02.00");
});

test("calculates true obliquity directly with Swiss Ephemeris SE_ECL_NUT", async () => {
  const obliquity = calculateSwissTrueObliquity(instant);
  assert.ok(Number.isFinite(obliquity));
  assert.ok(obliquity > 23.4 && obliquity < 23.5);
  const engine = await initializeSwissEphemeris();
  const { retflag, xx, serr } = engine.calc_ut(
    engine.julday(2026, 12, 11, 12),
    engine.SE_ECL_NUT,
    engine.SEFLG_SWIEPH
  );
  assert.notEqual(retflag, engine.ERR, serr);
  assert.ok(Math.abs(obliquity - xx[0]) < 1e-9);
});

test("calculates geocentric positions and speeds from Swiss Ephemeris files", async () => {
  const result = await calculateSwissGeocentricPositions(instant);
  assert.equal(result.engineVersion, "3.02.00");
  assert.equal(result.source, "Swiss Ephemeris 3.02.00 via swe3wasm 3.2.0");
  assert.equal(result.builtInCoverage, "1200–2400 CE");
  // No independently sourced Moon longitude fixture is attached to this smoke test.
  // Numeric lunar accuracy is tracked separately and remains an open validation item.
  for (const name of [
    "Солнце", "Луна", "Меркурий", "Венера", "Марс", "Юпитер", "Сатурн",
    "Уран", "Нептун", "Плутон", "Северный узел", "Истинный Северный узел",
    "Лилит (средний апогей)", "Лилит (истинный апогей)",
    "Лилит (интерполированный естественный апогей)",
    "Приап (интерполированный лунный перигей)", "Хирон", "Фол",
    "Церера", "Паллада", "Юнона", "Веста", "Южный узел", "Истинный Южный узел"
  ]) {
    const point = result.positions[name];
    assert.ok(point, "missing " + name);
    assert.ok(Number.isFinite(point.longitude), "invalid longitude for " + name);
    assert.ok(Number.isFinite(point.speed), "invalid speed for " + name);
    assert.equal(point.retrograde, point.speed < 0);
  }
});

test("calculates Placidus houses and chart angles with Swiss Ephemeris 3", async () => {
  const result = await calculateSwissHouses(instant, 47.3769, 8.5417, "P");
  assert.equal(result.systemName, "Placidus");
  assert.equal(result.warning, null);
  assert.notEqual(result.returnFlag, -1);
  assert.equal(result.cusps.length, 12);
  assert.ok(Math.abs(result.angles.ascendant - 357.445643) < 0.02);
  assert.ok(Math.abs(result.angles.midheaven - 268.862299) < 0.02);
  assert.ok(Number.isFinite(result.angles.vertex));
});

test("rejects Moshier-only dates instead of silently degrading precision", async () => {
  await assert.rejects(
    calculateSwissGeocentricPositions("1100-01-01T00:00:00Z"),
    /Swiss Ephemeris|эпhemer|эфемер|file|файл/i
  );
});

test("validates coordinates, house codes and explicit time zones", async () => {
  await assert.rejects(calculateSwissHouses(instant, 91, 0, "P"), RangeError);
  await assert.rejects(calculateSwissHouses(instant, 0, 0, "Placidus"), TypeError);
  await assert.rejects(calculateSwissHouses(instant, 0, 0, "Z"), RangeError);
  await assert.rejects(calculateSwissGeocentricPositions("2026-12-11T12:00:00"), /часовой пояс/);
});

test("requires an explicit host before loading extended ephemeris files", async () => {
  await assert.rejects(
    loadSwissEphemerisFilesForRange("1100-01-01T00:00:00Z", "1101-01-01T00:00:00Z"),
    /URL собственного хранилища/
  );
});


test("accepts equivalent explicit UTC offsets without changing geocentric positions", async () => {
  const utc = await calculateSwissGeocentricPositions("2026-12-11T12:00:00Z");
  const offset = await calculateSwissGeocentricPositions("2026-12-11T17:00:00+05:00");
  assert.equal(utc.instant, offset.instant);
  for (const name of ["Солнце", "Луна", "Марс", "Хирон"]) {
    assert.ok(Math.abs(utc.positions[name].longitude - offset.positions[name].longitude) < 1e-10, name);
  }
});


test("preserves Swiss Ephemeris documented Porphyry fallback for polar Placidus", async () => {
  const result = await calculateSwissHouses("2026-12-11T12:00:00Z", 70, 25, "P");
  assert.equal(result.polarFallback, true);
  assert.equal(result.effectiveSystem, "O");
  assert.match(result.systemName, /Porphyry/);
  assert.equal(result.returnFlag, -1);
  assert.match(result.warning, /switched to Porphyry/i);
  assert.equal(result.cusps.length, 12);
  assert.ok(result.cusps.every(Number.isFinite));
  assert.ok(Number.isFinite(result.angles.ascendant));
  assert.ok(Number.isFinite(result.angles.midheaven));
});

test("returns all 36 Gauquelin sectors instead of truncating them to 12", async () => {
  const result = await calculateSwissHouses(instant, 47.3769, 8.5417, "G");
  assert.equal(result.systemName, "Gauquelin sectors");
  assert.equal(result.cusps.length, 36);
  assert.ok(result.cusps.every(Number.isFinite));
});


test("calculates every documented Swiss Ephemeris house system at a temperate latitude", async () => {
  const codes = ["B", "Y", "X", "H", "C", "F", "A", "E", "D", "N", "G", "I", "i", "K", "U", "M", "P", "T", "O", "L", "Q", "R", "S", "V", "W"];
  for (const code of codes) {
    const result = await calculateSwissHouses(instant, 47.3769, 8.5417, code);
    const expectedCusps = code === "G" ? 36 : 12;
    assert.equal(result.cusps.length, expectedCusps, "cusp count for " + code);
    assert.ok(result.cusps.every(Number.isFinite), "finite cusps for " + code);
    assert.ok(Number.isFinite(result.angles.ascendant), "Asc for " + code);
    assert.ok(Number.isFinite(result.angles.midheaven), "MC for " + code);
  }
});

test("preserves polar fallback for both Placidus and Koch in northern and southern polar regions", async () => {
  for (const latitude of [-70, 70]) {
    for (const code of ["P", "K"]) {
      const result = await calculateSwissHouses(instant, latitude, 25, code);
      assert.equal(result.polarFallback, true, code + " at " + latitude);
      assert.equal(result.effectiveSystem, "O", code + " at " + latitude);
      assert.equal(result.returnFlag, -1, code + " at " + latitude);
      assert.match(result.warning, /switched to Porphyry/i);
      assert.equal(result.cusps.length, 12);
      assert.ok(result.cusps.every(Number.isFinite));
    }
  }
});
