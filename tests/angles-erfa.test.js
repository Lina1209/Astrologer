import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { calculateAnglesAndHouses } from "../src/houses.js";
import { initializeSwissEphemeris } from "../src/swiss-ephemeris.js";
const swe = await initializeSwissEphemeris();

const fixture = JSON.parse(readFileSync(
  new URL("./fixtures/angles-erfa-controls.json", import.meta.url),
  "utf8"
));
const JD_UNIX_EPOCH = 2440587.5;
const DAY_MS = 86400000;
const difference = (actual, expected) =>
  Math.abs(((actual - expected + 540) % 360) - 180);

test("Ascendant and MC agree with 60 independent ERFA angle controls", () => {
  assert.equal(fixture.controls.length, 60);
  const stats = {
    count: 0,
    maxAscendantArcsec: 0,
    maxMidheavenArcsec: 0
  };
  for (const control of fixture.controls) {
    const utc = swe.jdut1_to_utc(control.jdUt1, swe.SE_GREG_CAL);
    const instant = new Date(Date.UTC(utc.iyear, utc.imonth - 1, utc.iday, utc.ihour, utc.imin, Math.floor(utc.dsec), Math.round((utc.dsec % 1) * 1000)));
    const actual = calculateAnglesAndHouses({
      instant,
      latitude: control.latitude,
      longitude: control.longitude
    });
    const ascResidual = difference(actual.ascendant, control.ascendant) * 3600;
    const mcResidual = difference(actual.midheaven, control.midheaven) * 3600;
    stats.count += 2;
    stats.maxAscendantArcsec = Math.max(stats.maxAscendantArcsec, ascResidual);
    stats.maxMidheavenArcsec = Math.max(stats.maxMidheavenArcsec, mcResidual);
    assert.ok(ascResidual < fixture.toleranceArcsec,
      control.id + " Ascendant residual " + ascResidual + " arcsec");
    assert.ok(mcResidual < fixture.toleranceArcsec,
      control.id + " MC residual " + mcResidual + " arcsec");
  }
  console.log("Independent ERFA angle maximum residuals (arcsec):",
    JSON.stringify(stats));
  assert.equal(stats.count, 120);
});
