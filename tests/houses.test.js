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
  for (const [houseSystem, expectedName, expectedCode] of [
    ["koch", "Koch", "K"],
    ["regiomontanus", "Regiomontanus", "R"]
  ]) {
    const result = calculateAnglesAndHouses({
      instant: "2000-01-01T12:00:00Z",
      latitude: 50.41,
      longitude: 80.23,
      houseSystem
    });
    assert.equal(result.houseSystem, houseSystem);
    assert.equal(result.houseSystemName, expectedName);
    assert.equal(result.houseSystemCode, expectedCode);
    assert.equal(result.cusps.length, 12);
    assert.ok(result.cusps.every(value => Number.isFinite(value) && value >= 0 && value < 360));
    assert.ok(result.cusps.some((value, index) => index > 0 && Math.abs(value - result.cusps[index - 1]) > 1e-5),
      houseSystem + " must return distinct cusp longitudes");
  }
});

test("Koch and Regiomontanus match the native Swiss Ephemeris C reference for all twelve cusps", () => {
  // Native C reference from aloistr/swe3wasm test/cref.json, generated by
  // tools/gen_cref.mjs against Swiss Ephemeris 3.02.00:
  // houses(2451545.0, 47.37, 8.55, "K"|"R").
  const controls = {
    koch: [
      36.79866705655397, 67.39185917647434, 89.51799837264544,
      107.53887794453635, 135.9628937831394, 175.5145000976038,
      216.79866705655397, 247.39185917647433, 269.5179983726454,
      287.53887794453635, 315.9628937831394, 355.51450009760373
    ],
    regiomontanus: [
      36.79866705655397, 73.21721342300822, 92.39710684859674,
      107.53887794453635, 125.99311987540193, 160.0889122745166,
      216.79866705655397, 253.21721342300822, 272.39710684859676,
      287.53887794453635, 305.99311987540193, 340.08891227451653
    ]
  };
  for (const [houseSystem, expectedCusps] of Object.entries(controls)) {
    let timestamp = Date.parse("2000-01-01T12:00:00Z");
    for (let iteration = 0; iteration < 3; iteration++) {
      const probe = calculateAnglesAndHouses({
        instant: new Date(timestamp), latitude: 47.37, longitude: 8.55, houseSystem
      });
      timestamp += (2451545.0 - probe.julianDayUT) * 86400000;
    }
    const result = calculateAnglesAndHouses({
      instant: new Date(timestamp),
      latitude: 47.37,
      longitude: 8.55,
      houseSystem
    });
    assert.equal(result.cusps.length, 12);
    for (let index = 0; index < 12; index++) {
      assert.ok(Math.abs(result.cusps[index] - expectedCusps[index]) < 1e-7,
        houseSystem + " cusp " + (index + 1) + " differs from native C reference: expected " +
        expectedCusps[index] + "°, got " + result.cusps[index] + "°");
    }
    assert.ok(Math.abs(result.ascendant - 36.79866705655397) < 1e-7);
    assert.ok(Math.abs(result.midheaven - 287.53887794453635) < 1e-7);
    assert.ok(Math.abs(result.ramc - 289.007072438026) < 1e-7);
  }
});

test("Koch rejects the documented polar Porphyry fallback", () => {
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
