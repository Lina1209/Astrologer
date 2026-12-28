import test from "node:test";
import assert from "node:assert/strict";
import { calculateGeocentricPositions, BODY_MAP } from "../src/ephemeris.js";
import { AstroTime, Body, Ecliptic, EclipticGeoMoon, GeoMoonState, GeoVector, Rotation_EQJ_ECT, RotateVector, e_tilt } from "astronomy-engine";
import { meanToTrueEcliptic } from "../src/ephemeris.js";

test("calculates finite geocentric ecliptic positions for all classical planets", () => {
  const result = calculateGeocentricPositions("2000-01-01T12:00:00Z");
  assert.equal(Object.keys(result.positions).length, 18);
  for (const [name, item] of Object.entries(result.positions)) {
    assert.ok(Number.isFinite(item.longitude), name + " longitude");
    assert.ok(item.longitude >= 0 && item.longitude < 360, name + " range");
    assert.ok(Number.isFinite(item.speed), name + " speed");
    assert.ok(Number.isFinite(item.latitude), name + " latitude");
    assert.ok(item.latitude >= -90 && item.latitude <= 90, name + " latitude range");
    assert.equal(typeof item.retrograde, "boolean");
  }
  assert.equal(result.instant, "2000-01-01T12:00:00.000Z");
  const north=result.positions["Северный узел"], south=result.positions["Южный узел"];
  assert.ok(Math.abs(north.longitude-125.0445)<0.01);
  assert.ok(Math.abs((((south.longitude-north.longitude-180)+540)%360)-180)<1e-9);
  assert.ok(north.method.includes("средний лунный узел"));
  assert.ok(north.speed<0);
});

test("rejects invalid and timezone-less date input instead of interpreting local time", () => {
  assert.throws(() => calculateGeocentricPositions("not-a-date"), /корректную дату/);
  assert.throws(() => calculateGeocentricPositions("2024-04-08T18:00:00"), /часовой пояс/);
  assert.doesNotThrow(() => calculateGeocentricPositions("2024-04-08T18:00:00+05:00"));
});

test("accepts Date objects and reports calculation limitations", () => {
  const result = calculateGeocentricPositions(new Date("2024-04-08T18:00:00Z"));
  assert.ok(result.limitations.some(item => item.includes("Дома")));
});

test("calculates the separate hypothetical Selena h56 and documents its seven-year convention", () => {
  const epochDate = new Date("2000-01-01T11:58:55.816Z");
  const epoch = calculateGeocentricPositions(epochDate).positions["Селена (гипотетическая h56)"];
  const epochExpected = meanToTrueEcliptic(242.2205555, 0, epochDate);
  assert.ok(Math.abs(epoch.longitude - epochExpected.longitude) < 0.001);
  assert.ok(Math.abs(epoch.latitude - epochExpected.latitude) < 1e-10);
  assert.match(epoch.method, /не физическое небесное тело/);
  const laterDate = new Date(epochDate.getTime() + 2540.8314 * 86400000);
  const later = calculateGeocentricPositions(laterDate).positions["Селена (гипотетическая h56)"];
  const laterExpected = meanToTrueEcliptic(242.2205555 + 360 * 2540.8314 / 2540.8314, 0, laterDate);
  assert.ok(Math.abs(later.longitude - laterExpected.longitude) < 0.01);
  assert.ok(Number.isFinite(later.latitude));
});

test("keeps mean lunar perigee distinct and opposite to mean apogee", () => {
  const { positions } = calculateGeocentricPositions("2000-01-01T12:00:00Z");
  const apogee = positions["Лилит (средний апогей)"];
  const perigee = positions["Средний лунный перигей"];
  const opposite = ((perigee.longitude - apogee.longitude + 540) % 360) - 180;
  assert.ok(Math.abs(Math.abs(opposite) - 180) < 1e-8);
  assert.ok(Math.abs(perigee.latitude + apogee.latitude) < 1e-5);
  assert.match(perigee.method, /противоположная/);
});


test("true lunar node is the intersection of the lunar orbital plane and true ecliptic of date", () => {
  const instant = new Date("2026-06-15T12:00:00Z");
  const state = GeoMoonState(instant);
  const r = { x: state.x, y: state.y, z: state.z };
  const v = { x: state.vx, y: state.vy, z: state.vz };
  const h = { x: r.y*v.z-r.z*v.y, y: r.z*v.x-r.x*v.z, z: r.x*v.y-r.y*v.x };
  const hEcliptic = RotateVector(Rotation_EQJ_ECT(instant), h);
  const expected = (Math.atan2(hEcliptic.x, -hEcliptic.y) * 180 / Math.PI + 360) % 360;
  const actual = calculateGeocentricPositions(instant).positions["Истинный Северный узел"].longitude;
  const delta = ((actual - expected + 540) % 360) - 180;
  assert.ok(Math.abs(delta) < 1e-9, `node longitude mismatch: ${actual} vs ${expected}`);
});

test("mean-to-true ecliptic transform applies the Astronomy Engine nutation rotation", () => {
  for (const iso of ["1900-01-01T00:00:00Z", "2000-01-01T12:00:00Z", "2026-06-15T12:00:00Z", "2100-01-01T00:00:00Z"]) {
    const date = new Date(iso);
    const tilt = e_tilt(new AstroTime(date));
    const psi = tilt.dpsi * Math.PI / (180 * 3600);
    const eps0 = tilt.mobl * Math.PI / 180, eps = tilt.tobl * Math.PI / 180;
    const cp = Math.cos(psi), sp = Math.sin(psi);
    const c0 = Math.cos(eps0), s0 = Math.sin(eps0), ct = Math.cos(eps), st = Math.sin(eps);
    const xe = cp;
    const ye = -sp*c0;
    const ze = -sp*s0;
    const expectedY = ye*ct + ze*st;
    const expectedZ = -ye*st + ze*ct;
    const expectedLon = (Math.atan2(expectedY, xe) * 180 / Math.PI + 360) % 360;
    const expectedLat = Math.atan2(expectedZ, Math.hypot(xe, expectedY)) * 180 / Math.PI;
    const actual = meanToTrueEcliptic(0, 0, date);
    assert.ok(Math.abs(actual.longitude - expectedLon) < 1e-10, iso + " longitude");
    assert.ok(Math.abs(actual.latitude - expectedLat) < 1e-10, iso + " latitude");
  }
});
test("mean lunar points are returned in the same true ecliptic-of-date frame as planets", () => {
  const { positions } = calculateGeocentricPositions("2026-06-15T12:00:00Z");
  for (const name of ["Северный узел", "Южный узел", "Лилит (средний апогей)", "Средний лунный перигей", "Селена (гипотетическая h56)"]) {
    assert.equal(positions[name].coordinateSystem, "геоцентрическая эклиптическая долгота, истинная эклиптика даты");
    assert.ok(Number.isFinite(positions[name].latitude));
  }
});

test("true lunar apogee longitude and latitude follow the independently reconstructed eccentricity vector",()=>{
  const mu=403503.24187*86400*86400/(149597870.7**3);
  const cross=(a,b)=>({x:a.y*b.z-a.z*b.y,y:a.z*b.x-a.x*b.z,z:a.x*b.y-a.y*b.x});
  for(const iso of ["1900-01-01T00:00:00Z","2000-01-01T12:00:00Z","2026-06-15T12:00:00Z","2100-01-01T00:00:00Z"]){
    const date=new Date(iso),state=GeoMoonState(date);
    const r={x:state.x,y:state.y,z:state.z},v={x:state.vx,y:state.vy,z:state.vz};
    const h=cross(r,v),rmag=Math.hypot(r.x,r.y,r.z),vxh=cross(v,h);
    const e={x:vxh.x/mu-r.x/rmag,y:vxh.y/mu-r.y/rmag,z:vxh.z/mu-r.z/rmag};
    const apogee=RotateVector(Rotation_EQJ_ECT(date),{x:-e.x,y:-e.y,z:-e.z});
    const expectedLon=(Math.atan2(apogee.y,apogee.x)*180/Math.PI+360)%360;
    const expectedLat=Math.atan2(apogee.z,Math.hypot(apogee.x,apogee.y))*180/Math.PI;
    const actual=calculateGeocentricPositions(date).positions["Лилит (истинный апогей)"];
    const delta=((actual.longitude-expectedLon+540)%360)-180;
    assert.ok(Math.abs(delta)<1e-9,iso+" longitude");
    assert.ok(Math.abs(actual.latitude-expectedLat)<1e-9,iso+" latitude");
  }
});

test("matches published Meeus lunar apparent-position example at a TT epoch",()=>{
  // Meeus, Astronomical Algorithms, example 47.a: 1992-04-12 0h TD.
  // AstroTime.FromTerrestrialTime accepts days from J2000 in TT.
  const epoch=AstroTime.FromTerrestrialTime(-2820.5).date;
  const moon=calculateGeocentricPositions(epoch).positions["Луна"];
  const angularDifference=((moon.longitude-133.167264+540)%360)-180;
  assert.ok(Math.abs(angularDifference)<0.02,"longitude residual: "+angularDifference+" deg");
  assert.ok(Math.abs(moon.latitude-(-3.229126))<0.02,"latitude residual: "+moon.latitude+" deg");
});

test("matches published Meeus solar apparent-longitude example at a TT epoch",()=>{
  // Meeus, Astronomical Algorithms, example 25.a: 1992-10-13 0h TD.
  const epoch=AstroTime.FromTerrestrialTime(-2636.5).date;
  const sun=calculateGeocentricPositions(epoch).positions["Солнце"];
  const expected=199+54/60+21.548/3600;
  const angularDifference=((sun.longitude-expected+540)%360)-180;
  assert.ok(Math.abs(angularDifference)<0.02,"longitude residual: "+angularDifference+" deg");
});


test("matches published JPL Horizons geocentric apparent Mars positions (IAU 1976/1980 frame)",()=>{
  // Horizons quantity 31, center 500@399, TT JD, target Mars (499).
  // Published Horizons values reproduced in Swiss Ephemeris 3.02 documentation, section 8.3.5.
  // Astronomy Engine uses a modern precession/nutation frame, so this is a coarse
  // independent cross-check, not a milliarcsecond frame-equivalence assertion.
  const samples=[
    {jd:2457686.5,longitude:288.9700709,latitude:-2.0525054},
    {jd:2457687.5,longitude:289.6832955,latitude:-2.0365322},
    {jd:2457688.5,longitude:290.3981125,latitude:-2.0204724}
  ];
  for(const sample of samples){
    const instant=AstroTime.FromTerrestrialTime(sample.jd-2451545.0).date;
    const mars=calculateGeocentricPositions(instant).positions["Марс"];
    const longitudeResidual=((mars.longitude-sample.longitude+540)%360)-180;
    const latitudeResidual=mars.latitude-sample.latitude;
    assert.ok(Math.abs(longitudeResidual)<0.02,
      `JD TT ${sample.jd}: longitude residual ${longitudeResidual} deg`);
    assert.ok(Math.abs(latitudeResidual)<0.02,
      `JD TT ${sample.jd}: latitude residual ${latitudeResidual} deg`);
  }
});

test("reports physical ecliptic latitudes instead of silently forcing them to zero",()=>{
  const date=new Date("2026-06-15T12:00:00Z");
  const actual=calculateGeocentricPositions(date).positions;
  const moon=EclipticGeoMoon(date);
  assert.ok(Math.abs(actual["Луна"].latitude-moon.lat)<1e-12);
  for(const [name,body] of Object.entries(BODY_MAP)){
    const expected=Ecliptic(GeoVector(body,date,true)).elat;
    assert.ok(Math.abs(actual[name].latitude-expected)<1e-12,name+" latitude");
  }
  assert.ok(Math.abs(actual["Луна"].latitude)>0.1,"Moon latitude must not be hard-coded to zero");
  assert.ok(Math.abs(actual["Меркурий"].latitude)>0.001,"planet latitude must not be hard-coded to zero");
});


test("matches the published Astronomical Almanac apparent Venus position at a TT epoch",()=>{
  // Astronomical Almanac 2016, p. B70; 17 Apr 2016, 12:01:08 TT.
  // Published apparent geocentric equatorial coordinates:
  // RA 00h55m53.8912s, Dec +04°23'25.333".
  // Convert the independent RA/Dec pair to ecliptic coordinates using
  // the published true obliquity at that epoch (23°26'13.7749").
  const epoch=AstroTime.FromTerrestrialTime(2457496.000787-2451545.0).date;
  const ra=(0+55/60+53.8912/3600)*15*Math.PI/180;
  const dec=(4+23/60+25.333/3600)*Math.PI/180;
  const epsilon=(23+26/60+13.7749/3600)*Math.PI/180;
  const expectedLongitude=Math.atan2(
    Math.sin(ra)*Math.cos(epsilon)+Math.tan(dec)*Math.sin(epsilon),
    Math.cos(ra)
  )*180/Math.PI;
  const expectedLatitude=Math.asin(
    Math.sin(dec)*Math.cos(epsilon)-Math.cos(dec)*Math.sin(epsilon)*Math.sin(ra)
  )*180/Math.PI;
  const venus=calculateGeocentricPositions(epoch).positions["Венера"];
  const longitudeResidual=((venus.longitude-expectedLongitude+540)%360)-180;
  assert.ok(Math.abs(longitudeResidual)<0.02,
    "longitude residual: "+longitudeResidual+" deg");
  assert.ok(Math.abs(venus.latitude-expectedLatitude)<0.02,
    "latitude residual: "+(venus.latitude-expectedLatitude)+" deg");
});
