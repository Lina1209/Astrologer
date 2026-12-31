import test from "node:test";
import assert from "node:assert/strict";
import { calculateAnglesAndHouses } from "../src/houses.js";

test("calculates angles and twelve equal house cusps with Swiss Ephemeris", () => {
  const result = calculateAnglesAndHouses({
    instant: "2000-01-01T12:00:00Z",
    latitude: 50.41,
    longitude: 80.23,
    houseSystem: "equal"
  });
  for (const value of [result.ramc, result.ascendant, result.descendant, result.midheaven, result.imumCoeli, ...result.cusps]) {
    assert.ok(Number.isFinite(value) && value >= 0 && value < 360);
  }
  assert.equal(result.cusps.length, 12);
  assert.ok(Math.abs(result.cusps[0] - result.ascendant) < 1e-9);
  assert.ok(Math.abs(result.cusps[1] - ((result.cusps[0] + 30) % 360)) < 1e-9);
  assert.ok(Math.abs(result.descendant - ((result.ascendant + 180) % 360)) < 1e-9);
  assert.match(result.source, /Swiss Ephemeris 3.02.00/);
  assert.notEqual(result.returnFlag, -1);
  assert.equal(result.warning, null);
});

test("whole-sign houses begin at the start of the Ascendant sign", () => {
  const result = calculateAnglesAndHouses({
    instant: "2024-04-08T18:00:00Z",
    latitude: 40.7,
    longitude: -74,
    houseSystem: "whole-sign"
  });
  assert.equal(result.cusps[0] % 30, 0);
  assert.equal(result.cusps[1], (result.cusps[0] + 30) % 360);
});

test("rejects timezone-less date-time strings for chart angles", () => {
  assert.throws(() => calculateAnglesAndHouses({
    instant:"2000-01-01T12:00:00",latitude:50,longitude:80
  }),/часовой пояс/);
});

test("validates coordinates and absolute moment", () => {
  assert.throws(() => calculateAnglesAndHouses({
    instant: "invalid", latitude: 50, longitude: 80
  }), /корректный момент UTC/);
  assert.throws(() => calculateAnglesAndHouses({
    instant: "2000-01-01T12:00:00Z", latitude: 90, longitude: 80
  }), /широта/);
});

test("Swiss Ephemeris supports equal and whole-sign houses at high non-polar latitudes", () => {
  const instant = "2000-01-01T12:00:00Z";
  for (const latitude of [-89.9, -80, -70, 70, 80, 89.9]) {
    for (const houseSystem of ["equal", "whole-sign"]) {
      const result = calculateAnglesAndHouses({ instant, latitude, longitude: 0, houseSystem });
      assert.ok(Number.isFinite(result.ascendant), "Asc at latitude " + latitude);
      assert.ok(Number.isFinite(result.midheaven), "MC at latitude " + latitude);
      assert.equal(result.cusps.length, 12);
    }
  }
});

test("Placidus is available through the chart-level house API and matches the native-C control", () => {
  const result = calculateAnglesAndHouses({ instant: "2000-01-01T12:00:00Z", latitude: 47.37, longitude: 8.55, houseSystem: "placidus" });
  assert.equal(result.houseSystemName, "Placidus");
  assert.ok(Math.abs(result.ascendant - 36.79866705655397) < 0.02);
  assert.ok(Math.abs(result.midheaven - 287.53887794453635) < 0.02);
  assert.ok(Math.abs(result.vertex - 194.78924063273465) < 0.02);
});

test("exposes consistent opposite angles", () => {
  const result = calculateAnglesAndHouses({
    instant: "2026-06-15T12:00:00Z", latitude: 51.5, longitude: 0
  });
  assert.equal(result.descendant, (result.ascendant + 180) % 360);
  assert.equal(result.imumCoeli, (result.midheaven + 180) % 360);
});


test("accepts equivalent explicit UTC offsets for house angles", () => {
  const utc = calculateAnglesAndHouses({
    instant:"2000-01-01T12:00:00Z",latitude:50.41,longitude:80.23,houseSystem:"placidus"
  });
  const offset = calculateAnglesAndHouses({
    instant:"2000-01-01T17:00:00+05:00",latitude:50.41,longitude:80.23,houseSystem:"placidus"
  });
  assert.equal(utc.ascendant, offset.ascendant);
  assert.equal(utc.midheaven, offset.midheaven);
  assert.deepEqual(utc.cusps, offset.cusps);
});


test("marks the explicit Porphyry fallback when Placidus cusps are undefined at polar latitude", () => {
  const result = calculateAnglesAndHouses({
    instant: "2026-12-11T12:00:00Z",
    latitude: 70,
    longitude: 25,
    houseSystem: "placidus"
  });
  assert.equal(result.polarFallback, true);
  assert.equal(result.effectiveHouseSystem, "O");
  assert.match(result.houseSystemName, /Porphyry/);
  assert.equal(result.returnFlag, -1);
  assert.match(result.warning, /switched to Porphyry/i);
  assert.equal(result.cusps.length, 12);
});


test("Koch and Regiomontanus are available through the chart-level house API", () => {
  for (const [houseSystem, expectedName] of [
    ["koch", "Koch"],
    ["regiomontanus", "Regiomontanus"]
  ]) {
    const result = calculateAnglesAndHouses({
      instant: "2000-01-01T12:00:00Z",
      latitude: 50.41,
      longitude: 80.23,
      houseSystem
    });
    assert.equal(result.houseSystem, houseSystem);
    assert.equal(result.houseSystemName, expectedName);
    assert.equal(result.houseSystemCode, houseSystem === "koch" ? "K" : "R");
    assert.equal(result.cusps.length, 12);
    assert.ok(result.cusps.every(value => Number.isFinite(value) && value >= 0 && value < 360));
    assert.ok(result.cusps.some((value, index) => index > 0 && Math.abs(value - result.cusps[index - 1]) > 1e-5),
      houseSystem + " must return distinct cusp longitudes");
  }
});

test("Koch and Regiomontanus match published Swiss Ephemeris table controls at ARMC zero", () => {
  // Astrodienst Swiss Ephemeris Tables of Houses, mean ecliptic 2000-01-01,
  // northern hemisphere, latitude 0N, sidereal time 0h00m / ARMC 0°00'.
  // Koch: cusp 11 = 28°11' Aries (hcn_K_e.pdf, page 2).
  // Regiomontanus: cusp 11 = 28°11' Aries (htn_R_e.pdf, page 1).
  const published = { koch: 28 + 11 / 60, regiomontanus: 28 + 11 / 60 };
  const siderealDayMs = 86164.0905 * 1000;
  for (const houseSystem of Object.keys(published)) {
    let timestamp = Date.parse("2000-01-01T12:00:00Z");
    for (let iteration = 0; iteration < 6; iteration++) {
      const current = calculateAnglesAndHouses({
        instant: new Date(timestamp), latitude: 0, longitude: 0, houseSystem
      });
      const signedError = ((-current.ramc + 540) % 360) - 180;
      timestamp += signedError / 360 * siderealDayMs;
    }
    const result = calculateAnglesAndHouses({
      instant: new Date(timestamp), latitude: 0, longitude: 0, houseSystem
    });
    assert.ok(Math.abs(((result.ramc + 540) % 360) - 180) < 1e-5,
      houseSystem + " ARMC should be zero");
    assert.ok(Math.abs(result.cusps[0] - result.ascendant) < 1e-6,
      houseSystem + " cusp 1 must coincide with Ascendant: " + JSON.stringify({ ascendant: result.ascendant, cusps: result.cusps }));
    const cusp11 = result.cusps[10];
    const error = Math.abs(((cusp11 - published[houseSystem] + 540) % 360) - 180);
    assert.ok(error <= 0.04,
      houseSystem + " cusp 11 expected " + published[houseSystem] + "°, got " + cusp11 + "°; " +
      JSON.stringify({ instant: result.instant, ramc: result.ramc, ascendant: result.ascendant, cusps: result.cusps }));
  }
});

test("Koch rejects polar geometry instead of silently substituting another house system", () => {
  assert.throws(() => calculateAnglesAndHouses({
    instant: "2000-01-01T12:00:00Z",
    latitude: 70,
    longitude: 25,
    houseSystem: "koch"
  }), /Кох не рассчитывается за полярным кругом/);
});

test("Regiomontanus remains available at polar latitudes", () => {
  const result = calculateAnglesAndHouses({
    instant: "2000-01-01T12:00:00Z",
    latitude: 80,
    longitude: 25,
    houseSystem: "regiomontanus"
  });
  assert.equal(result.houseSystemName, "Regiomontanus");
  assert.equal(result.cusps.length, 12);
  assert.ok(result.cusps.every(Number.isFinite));
});
