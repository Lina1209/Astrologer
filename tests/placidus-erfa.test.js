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


test("full twelve-cusp Placidus assembly agrees with independent ERFA vectors", () => {
  assert.equal(fixture.controls.length, 5);
  let count = 0;
  let maxResidualArcsec = 0;
  for (const control of fixture.controls) {
    const instant = new Date((control.jdUt1 - JD_UNIX_EPOCH) * DAY_MS);
    const frame = calculateAnglesAndHouses({
      instant,
      latitude: control.latitude,
      longitude: control.longitude
    });
    const intermediate = calculatePlacidusIntermediateCusps({
      localSiderealTime: frame.ramc,
      geographicLatitude: control.latitude,
      obliquity: e_tilt(new AstroTime(instant)).tobl,
      samples: 2880
    });
    assert.equal(intermediate.status, "solved", control.id);
    const assembled = [
      frame.ascendant,
      intermediate.cusps[2],
      intermediate.cusps[3],
      frame.imumCoeli,
      intermediate.cusps[5],
      intermediate.cusps[6],
      frame.descendant,
      intermediate.cusps[8],
      intermediate.cusps[9],
      frame.midheaven,
      intermediate.cusps[11],
      intermediate.cusps[12]
    ];
    assert.equal(assembled.length, 12);
    for (let index = 0; index < 12; index++) {
      const residualArcsec = difference(assembled[index], control.cusps[index]) * 3600;
      maxResidualArcsec = Math.max(maxResidualArcsec, residualArcsec);
      count++;
      assert.ok(residualArcsec < fixture.toleranceArcsec,
        control.id + " house " + (index + 1) + " residual " + residualArcsec + " arcsec");
    }
  }
  console.log("Full twelve-cusp Placidus maximum residual:",
    maxResidualArcsec, "arcsec across", count, "cusps");
  assert.equal(count, 60);
});
