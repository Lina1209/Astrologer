import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { AstroTime, e_tilt } from "astronomy-engine";
import { calculateAnglesAndHouses } from "../src/houses.js";
import { calculatePlacidusIntermediateCusps } from "../src/placidus-cusps.js";

const fixture = JSON.parse(readFileSync(
  new URL("./fixtures/placidus-erfa-controls.json", import.meta.url),
  "utf8"
));
const JD_UNIX_EPOCH = 2440587.5;
const DAY_MS = 86400000;
const difference = (actual, expected) =>
  Math.abs(((actual - expected + 540) % 360) - 180);

test("Placidus intermediate cusps agree with independent ERFA house vectors", () => {
  assert.equal(fixture.controls.length, 5);
  const stats = { count: 0, maxResidualDegrees: 0, residualsArcsec: [] };
  for (const control of fixture.controls) {
    // The reference vector supplies UT1 for Earth rotation and TT for the
    // precession-nutation model. Astronomy Engine's Date interface uses UTC;
    // treating UT1 as UTC introduces at most the sub-second UT1-UTC offset.
    const instant = new Date((control.jdUt1 - JD_UNIX_EPOCH) * DAY_MS);
    const frame = calculateAnglesAndHouses({
      instant,
      latitude: control.latitude,
      longitude: control.longitude
    });
    const result = calculatePlacidusIntermediateCusps({
      localSiderealTime: frame.ramc,
      geographicLatitude: control.latitude,
      obliquity: e_tilt(new AstroTime(instant)).tobl,
      samples: 2880
    });
    assert.equal(result.status, "solved", control.id);
    for (const house of [5, 6, 11, 12]) {
      const residual = difference(result.cusps[house], control.cusps[house - 1]);
      const residualArcsec = residual * 3600;
      stats.count++;
      stats.maxResidualDegrees = Math.max(stats.maxResidualDegrees, residual);
      stats.residualsArcsec.push(residualArcsec);
      assert.ok(residualArcsec < fixture.toleranceArcsec,
        control.id + " house " + house + " residual " + residualArcsec + " arcsec");
    }
  }
  console.log("Independent ERFA Placidus maximum residual:",
    stats.maxResidualDegrees * 3600, "arcsec across", stats.count, "intermediate cusps");
  assert.equal(stats.count, 20);
});


test("ERFA validation does not imply that unimplemented Placidus cusps are available", () => {
  const control = fixture.controls[0];
  const instant = new Date((control.jdUt1 - JD_UNIX_EPOCH) * DAY_MS);
  const frame = calculateAnglesAndHouses({
    instant,
    latitude: control.latitude,
    longitude: control.longitude
  });
  const result = calculatePlacidusIntermediateCusps({
    localSiderealTime: frame.ramc,
    geographicLatitude: control.latitude,
    obliquity: e_tilt(new AstroTime(instant)).tobl,
    samples: 2880
  });
  assert.equal(result.status, "solved");
  assert.deepEqual(Object.keys(result.cusps).sort(), ["11", "12", "5", "6"]);
  for (const house of [2, 3, 8, 9]) assert.equal(result.cusps[house], undefined);
});
