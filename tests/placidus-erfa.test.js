import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { calculateAnglesAndHouses } from "../src/houses.js";
import { calculatePlacidusIntermediateCusps } from "../src/placidus-cusps.js";
import { initializeSwissEphemeris } from "../src/swiss-ephemeris.js";

const swe = await initializeSwissEphemeris();
const fixture = JSON.parse(readFileSync(
  new URL("./fixtures/placidus-erfa-controls.json", import.meta.url),
  "utf8"
));
const difference = (actual, expected) =>
  Math.abs(((actual - expected + 540) % 360) - 180);
const utcDateFromUt1 = jd => {
  const u = swe.jdut1_to_utc(jd, swe.SE_GREG_CAL);
  return new Date(Date.UTC(
    u.iyear, u.imonth - 1, u.iday, u.ihour, u.imin,
    Math.floor(u.dsec), Math.round((u.dsec % 1) * 1000)
  ));
};
function chartFrame(control) {
  const instant = utcDateFromUt1(control.jdUt1);
  const frame = calculateAnglesAndHouses({
    instant, latitude: control.latitude, longitude: control.longitude
  });
  const obliquity = swe.calc_ut(frame.julianDayUT, swe.SE_ECL_NUT, 0).xx[0];
  return { instant, frame, obliquity };
}

test("Placidus intermediate cusps agree with independent ERFA house vectors", () => {
  assert.equal(fixture.controls.length, 5);
  const stats = { count: 0, maxResidualDegrees: 0 };
  for (const control of fixture.controls) {
    const { frame, obliquity } = chartFrame(control);
    const result = calculatePlacidusIntermediateCusps({
      localSiderealTime: frame.ramc,
      geographicLatitude: control.latitude,
      obliquity,
      samples: 2880
    });
    assert.equal(result.status, "solved", control.id);
    for (const house of [2, 3, 5, 6, 8, 9, 11, 12]) {
      const residual = difference(result.cusps[house], control.cusps[house - 1]);
      const residualArcsec = residual * 3600;
      stats.count++;
      stats.maxResidualDegrees = Math.max(stats.maxResidualDegrees, residual);
      assert.ok(residualArcsec < fixture.toleranceArcsec,
        control.id + " house " + house + " residual " + residualArcsec + " arcsec");
    }
  }
  console.log("Swiss/ERFA Placidus intermediate cusp maximum residual:",
    stats.maxResidualDegrees * 3600, "arcsec across", stats.count, "cusps");
  assert.equal(stats.count, 40);
});

test("all twelve Placidus cusps assemble from validated Swiss angles and intermediate controls", () => {
  let count = 0, maxResidualArcsec = 0;
  for (const control of fixture.controls) {
    const { frame, obliquity } = chartFrame(control);
    const result = calculatePlacidusIntermediateCusps({
      localSiderealTime: frame.ramc,
      geographicLatitude: control.latitude,
      obliquity,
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
  console.log("Swiss/ERFA full Placidus twelve-cusp maximum residual:",
    maxResidualArcsec, "arcsec across", count, "cusps");
  assert.equal(count, 60);
});
