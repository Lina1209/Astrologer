test("Swiss Ephemeris built-in minor-body data remain finite at four epochs from 1201 to 2399", () => {
  const bodies = ["Хирон", "Фол", "Церера", "Паллада", "Юнона", "Веста"];
  const epochs = [
    "1201-01-01T00:00:00Z",
    "1600-01-01T00:00:00Z",
    "2000-01-01T12:00:00Z",
    "2399-01-01T00:00:00Z"
  ];
  for (const instant of epochs) {
    const result = calculateSwissGeocentricPositionsSync(instant);
    assert.equal(result.engineVersion, "3.02.00", instant);
    assert.equal(result.builtInCoverage, "1200–2400 CE", instant);
    for (const name of bodies) {
      const point = result.positions[name];
      assert.ok(point, instant + " missing " + name);
      for (const field of ["longitude", "latitude", "distance", "speed", "latitudeSpeed", "distanceSpeed"]) {
        assert.ok(Number.isFinite(point[field]), instant + " " + name + " invalid " + field);
      }
      assert.ok(point.longitude >= 0 && point.longitude < 360, instant + " " + name + " longitude");
      assert.ok(point.latitude >= -90 && point.latitude <= 90, instant + " " + name + " latitude");
      assert.ok(point.distance > 0, instant + " " + name + " distance");
    }
  }
});
import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateSwissGeocentricPositionsSync,
  calculateSwissHousesSync,
  swissEphemeris
} from "../src/swiss-ephemeris.js";

// Published example from the official Swiss Ephemeris 3 Dart binding.
// Important: julday(2000-01-01 12:00) is used as the example's UT Julian day.
// It is not interchangeable with converting a UTC civil instant to UT1.
test("Swiss Ephemeris 3 reproduces the published J2000 Sun and Placidus controls", () => {
  assert.equal(swissEphemeris.version(), "3.02.00");
  const publishedJdUt = swissEphemeris.julday(2000, 1, 1, 12.0);
  const sun = swissEphemeris.calc_ut(
    publishedJdUt,
    swissEphemeris.SE_SUN,
    swissEphemeris.SEFLG_SWIEPH | swissEphemeris.SEFLG_SPEED
  );
  assert.ok(Math.abs(sun.xx[0] - 280.3689185) < 0.00002,
    "Sun longitude differs from published Swiss Ephemeris 3 control: " + sun.xx[0]);
  assert.ok(Math.abs(sun.xx[1]) < 0.0003,
    "Sun latitude differs from published near-zero control: " + sun.xx[1]);

  // The source example specifies Zurich-area coordinates as 47.38 N, 8.55 E.
  const publishedHouses = swissEphemeris.houses_ex2(
    publishedJdUt, 0, 47.38, 8.55, "P"
  );
  assert.notEqual(publishedHouses.retflag, swissEphemeris.ERR,
    publishedHouses.serr || "Published Placidus control must calculate.");
  const publishedAscendant = publishedHouses.ascmc[swissEphemeris.SE_ASC];
  assert.ok(Math.abs(publishedAscendant - 36.8082245) < 1e-7,
    "Direct Swiss Ephemeris Placidus result differs from published control: " + publishedAscendant);
  assert.equal(publishedHouses.cusps.length >= 13, true);
});

// The public adapter accepts a UTC instant and correctly converts it to UT1
// before calling the house function. Compare it with a direct call at that
// exact UT1 Julian day; do not compare it to a nominal-UT example as if UTC=UT1.
test("UTC house adapter uses its converted UT1 epoch and Swiss house argument order", () => {
  const instant = "2000-01-01T12:00:00Z";
  const houses = calculateSwissHousesSync(instant, 47.38, 8.55, "P");
  const direct = swissEphemeris.houses_ex2(
    houses.julianDayUT, 0, 47.38, 8.55, "P"
  );
  assert.notEqual(direct.retflag, swissEphemeris.ERR, direct.serr);
  const directAscendant = direct.ascmc[swissEphemeris.SE_ASC];
  const difference = Math.abs(houses.angles.ascendant - directAscendant);
  assert.ok(difference < 1e-10,
    "Adapter ASC differs from direct Swiss call at the same UT1 epoch: " + difference);
  assert.equal(houses.cusps.length, 12);
  assert.ok(houses.cusps.every(Number.isFinite));
  assert.ok(Number.isFinite(houses.julianDayTT));
  assert.ok(Number.isFinite(houses.julianDayUT));
  assert.ok(Number.isFinite(houses.angles.ramc));
});

test("all Swiss Ephemeris planetary and built-in minor-body vectors include finite coordinates and speeds", () => {
  const result = calculateSwissGeocentricPositionsSync("2000-01-01T12:00:00Z");
  const expectedBodies = [
    "Солнце", "Луна", "Меркурий", "Венера", "Марс", "Юпитер",
    "Сатурн", "Уран", "Нептун", "Плутон", "Северный узел",
    "Истинный Северный узел", "Лилит (средний апогей)",
    "Лилит (истинный апогей)",
    "Лилит (интерполированный естественный апогей)",
    "Приап (интерполированный лунный перигей)",
    "Хирон", "Фол", "Церера",
    "Паллада", "Юнона", "Веста", "Южный узел", "Истинный Южный узел"
  ];
  for (const name of expectedBodies) {
    const point = result.positions[name];
    assert.ok(point, "Missing Swiss Ephemeris body: " + name);
    for (const field of ["longitude", "latitude", "distance", "speed", "latitudeSpeed", "distanceSpeed"]) {
      assert.ok(Number.isFinite(point[field]), name + " has non-finite " + field);
    }
    assert.ok(point.longitude >= 0 && point.longitude < 360, name + " longitude is not normalized");
    assert.ok(point.latitude >= -90 && point.latitude <= 90, name + " latitude is outside [-90, 90]");
    assert.ok(point.distance > 0, name + " distance must be positive");
    assert.equal(point.retrograde, point.speed < 0, name + " retrograde state must follow longitudinal speed");
    assert.match(point.method, /SEFLG_SPEED/, name + " method must identify speed calculation");
  }
});


// Printed Astronomical Almanac 2016 values, quoted in Appendix D of the
// official Swiss Ephemeris 3.02.00 manual. Expected coordinates below are
// converted from the Almanac's printed sexagesimal RA/Dec, not copied from
// the manual's more precise swetest output. Tolerances reflect the Almanac's
// displayed rounding. The supplied UT Julian days correspond to the printed
// TT epochs and Delta-T values documented in Appendix D.
test("reproduces printed Astronomical Almanac 2016 Mars and Venus controls", () => {
  const flags = swissEphemeris.SEFLG_SWIEPH |
    swissEphemeris.SEFLG_SPEED |
    swissEphemeris.SEFLG_EQUATORIAL;
  const cases = [
    {
      name: "Mars 2016-10-25 00:00 TT",
      jdUT: 2457686.499207094,
      // AA: 19h 23m 24.488s, −24° 07′ 29.03″
      raDeg: 290.85203333333334,
      decDeg: -24.124730555555555,
      raToleranceArcsec: 0.008,
      decToleranceArcsec: 0.006
    },
    {
      name: "Venus 2016-04-17 12:01:08 TT",
      jdUT: 2457495.999997064,
      // AA: 0h 55m 53.8912s, +4° 23′ 25.333″
      raDeg: 13.974546666666665,
      decDeg: 4.390370277777778,
      raToleranceArcsec: 0.0016,
      decToleranceArcsec: 0.0006
    }
  ];
  for (const control of cases) {
    const result = swissEphemeris.calc_ut(
      control.jdUT,
      control.name.startsWith("Mars")
        ? swissEphemeris.SE_MARS
        : swissEphemeris.SE_VENUS,
      flags
    );
    assert.notEqual(result.retflag, swissEphemeris.ERR, control.name + ": " + result.serr);
    const raResidualArcsec = Math.abs(result.xx[0] - control.raDeg) * 3600;
    const decResidualArcsec = Math.abs(result.xx[1] - control.decDeg) * 3600;
    assert.ok(raResidualArcsec <= control.raToleranceArcsec,
      control.name + " RA residual exceeds printed Almanac precision: " + raResidualArcsec + " arcsec");
    assert.ok(decResidualArcsec <= control.decToleranceArcsec,
      control.name + " declination residual exceeds printed Almanac precision: " + decResidualArcsec + " arcsec");
    assert.ok(Number.isFinite(result.xx[3]), control.name + " RA speed must be finite");
  }
});

// Internal consistency check only: compare Swiss Ephemeris' analytic speed
// components with a centered finite difference of the same engine around the
// epoch. This can catch speed/sign/unit wiring defects, but is not an external
// accuracy benchmark because all three positions come from Swiss Ephemeris.
test("analytic Swiss speeds agree with centered finite differences for planets and lunar points", () => {
  const epoch = Date.parse("2026-06-15T12:00:00Z");
  const halfStepDays = 1 / 144; // ten minutes on either side
  const halfStepMs = halfStepDays * 86400000;
  const before = calculateSwissGeocentricPositionsSync(new Date(epoch - halfStepMs));
  const center = calculateSwissGeocentricPositionsSync(new Date(epoch));
  const after = calculateSwissGeocentricPositionsSync(new Date(epoch + halfStepMs));
  const names = [
    "Солнце", "Луна", "Меркурий", "Венера", "Марс", "Юпитер",
    "Сатурн", "Уран", "Нептун", "Плутон", "Северный узел",
    "Истинный Северный узел", "Лилит (средний апогей)",
    "Лилит (истинный апогей)",
    "Лилит (интерполированный естественный апогей)",
    "Приап (интерполированный лунный перигей)",
    "Хирон", "Фол", "Церера", "Паллада", "Юнона", "Веста",
    "Южный узел", "Истинный Южный узел"
  ];
  const wrap = angle => ((angle + 180) % 360 + 360) % 360 - 180;
  for (const name of names) {
    const a = before.positions[name];
    const c = center.positions[name];
    const b = after.positions[name];
    const longitudeRate = wrap(b.longitude - a.longitude) / (2 * halfStepDays);
    const latitudeRate = (b.latitude - a.latitude) / (2 * halfStepDays);
    assert.ok(Math.abs(longitudeRate - c.speed) < 0.001,
      name + " longitude speed differs from centered finite difference: " + (longitudeRate - c.speed));
    assert.ok(Math.abs(latitudeRate - c.latitudeSpeed) < 0.001,
      name + " latitude speed differs from centered finite difference: " + (latitudeRate - c.latitudeSpeed));
  }
});


import { calculateSwissTrueObliquity } from "../src/swiss-ephemeris.js";

// Exercise the public production adapter (not only direct calc_ut calls).
// The official manual publishes AA apparent equatorial coordinates; transform
// adapter ecliptic-of-date coordinates back using Swiss true obliquity.
function eclipticToEquatorial(lonDeg, latDeg, obliqDeg) {
  const r = Math.PI / 180;
  const l = lonDeg * r, b = latDeg * r, e = obliqDeg * r;
  const x = Math.cos(b) * Math.cos(l);
  const y = Math.cos(b) * Math.sin(l) * Math.cos(e) - Math.sin(b) * Math.sin(e);
  const z = Math.cos(b) * Math.sin(l) * Math.sin(e) + Math.sin(b) * Math.cos(e);
  return {
    ra: (Math.atan2(y, x) / r + 360) % 360,
    dec: Math.asin(z) / r
  };
}
const hmsDeg = (h, m, s) => 15 * (h + m / 60 + s / 3600);
const dmsDeg = (sign, d, m, s) => sign * (d + m / 60 + s / 3600);

for (const control of [
  {
    body: "Марс", instant: "2016-10-24T23:58:51.816Z",
    tt: 2457686.5, ra: hmsDeg(19, 23, 24.488),
    dec: dmsDeg(-1, 24, 7, 29.03)
  },
  {
    body: "Венера", instant: "2016-04-17T11:59:59.813Z",
    tt: 2457496.000787, ra: hmsDeg(0, 55, 53.8912),
    dec: dmsDeg(1, 4, 23, 25.333)
  }
]) {
  test("production adapter reproduces published Astronomical Almanac coordinates: " + control.body, () => {
    const result = calculateSwissGeocentricPositionsSync(control.instant);
    assert.ok(Math.abs(result.julianDayTT - control.tt) < 1e-7,
      "TT epoch differs from the published Almanac example");
    const obliquity = calculateSwissTrueObliquity(control.instant);
    const point = result.positions[control.body];
    const eq = eclipticToEquatorial(point.longitude, point.latitude, obliquity);
    const wrap = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
    const tolerance = 0.15 / 3600;
    assert.ok(wrap(eq.ra, control.ra) < tolerance, "right ascension differs from Almanac");
    assert.ok(Math.abs(eq.dec - control.dec) < tolerance, "declination differs from Almanac");
  });
}
