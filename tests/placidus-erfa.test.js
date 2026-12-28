import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { AstroTime, e_tilt } from "astronomy-engine";
import { calculateAnglesAndHouses } from "../src/houses.js";
import { initializeSwissEphemeris } from "../src/swiss-ephemeris.js";
const swe = await initializeSwissEphemeris();
import { calculatePlacidusIntermediateCusps } from "../src/placidus-cusps.js";

const fixture = JSON.parse(readFileSync(
  new URL("./fixtures/placidus-erfa-controls.json", import.meta.url),
  "utf8"
));
const JD_UNIX_EPOCH = 2440587.5;
const DAY_MS = 86400000;
const utcDateFromUt1 = jd => {\n  const u = swe.jdut1_to_utc(jd, swe.SE_GREG_CAL);\n  return new Date(Date.UTC(u.iyear, u.imonth - 1, u.iday, u.ihour, u.imin, Math.floor(u.dsec), Math.round((u.dsec % 1) * 1000)));\n};\nconst difference = (actual, expected) =>
  Math.abs(((actual - expected + 540) % 360) - 180);

test("Placidus intermediate cusps agree with independent ERFA house vectors", () => {
  assert.equal(fixture.controls.length, 5);
  const stats = { count: 0, maxResidualDegrees: 0, residualsArcsec: [] };
  for (const control of fixture.controls) {
    // The reference vector supplies UT1 for Earth rotation and TT for the
    // precession-nutation model. Astronomy Engine's Date interface uses UTC;
    // treating UT1 as UTC introduces at most the sub-second UT1-UTC offset.
    const instant = new Date((control.jdUt1 - JD_UNIX_EPOCH) * DAY_MS);
    const time = new AstroTime(instant);
    const frame = {
      ramc: ((SiderealTime(time) * 15 + control.longitude) % 360 + 360) % 360
    };
    const result = calculatePlacidusIntermediateCusps({
      localSiderealTime: frame.ramc,
      geographicLatitude: control.latitude,
      obliquity: e_tilt(new AstroTime(instant)).tobl,
      samples: 2880
    });
    assert.equal(result.status, "solved", control.id);
    for (const house of [2, 3, 5, 6, 8, 9, 11, 12]) {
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
  assert.equal(stats.count, 40);
});


test("all twelve Placidus cusps assemble from validated angles and intermediate controls", () => {
  let count = 0, maxResidualArcsec = 0;
  for (const control of fixture.controls) {
    const instant = new Date((control.jdUt1 - JD_UNIX_EPOCH) * DAY_MS);
    const time = new AstroTime(instant);
    const frame = {
      ramc: ((SiderealTime(time) * 15 + control.longitude) % 360 + 360) % 360,
      ascendant: null, imumCoeli: null, descendant: null, midheaven: null
    };
    const result = calculatePlacidusIntermediateCusps({
      localSiderealTime: frame.ramc,
      geographicLatitude: control.latitude,
      obliquity: e_tilt(new AstroTime(instant)).tobl,
      samples: 2880
    });
    assert.equal(result.status, "solved", control.id);
    const assembled = [
      frame.ascendant, result.cusps[2], result.cusps[3], frame.imumCoeli,
      result.cusps[5], result.cusps[6], frame.descendant,
      result.cusps[8], result.cusps[9], frame.midheaven,
      result.cusps[11], result.cusps[12]
    ];
    assert.equal(assembled.length, 12);
    for (let index = 0; index < 12; index++) {
      const residual = difference(assembled[index], control.cusps[index]) * 3600;
      maxResidualArcsec = Math.max(maxResidualArcsec, residual);
      count++;
      assert.ok(residual < fixture.toleranceArcsec,
        control.id + " house " + (index + 1) + " residual " + residual + " arcsec");
    }
  }
  console.log("Full Placidus twelve-cusp maximum residual:",
    maxResidualArcsec, "arcsec across", count, "cusps");
  assert.equal(count, 60);
});
