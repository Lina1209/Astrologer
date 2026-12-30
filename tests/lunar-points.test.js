import test from "node:test";
import assert from "node:assert/strict";
import { calculateGeocentricPositions } from "../src/ephemeris.js";
import { calculateSwissGeocentricPositionsSync } from "../src/swiss-ephemeris.js";

const wrap=(x)=>((x+540)%360)-180;

test("adds mean lunar apogee with Meeus inclination projection",()=>{
  const p=calculateGeocentricPositions("2000-01-01T12:00:00Z").positions["Лилит (средний апогей)"];
  assert.ok(Number.isFinite(p.longitude));
  assert.ok(p.longitude>=0&&p.longitude<360);
  assert.ok(Number.isFinite(p.latitude));
  assert.ok(Math.abs(p.longitude-263.47)<0.15);
  assert.ok(Math.abs(p.latitude-3.42)<0.15);
  assert.match(p.method,/Swiss Ephemeris/);
});

test("calculates true osculating lunar nodes as opposite points",()=>{
  const p=calculateGeocentricPositions("2024-04-08T18:00:00Z").positions;
  const north=p["Истинный Северный узел"],south=p["Истинный Южный узел"];
  assert.ok(Number.isFinite(north.longitude));
  assert.ok(Number.isFinite(south.longitude));
  assert.ok(Math.abs(Math.abs(wrap(south.longitude-north.longitude))-180)<1e-9);
  assert.match(north.method,/осциллирующий узел/);
  assert.match(north.method,/Astronomy Engine/);
  assert.match(north.method,/не прямой Swiss Ephemeris/);
  assert.match(south.method,/Astronomy Engine/);
});

test("calculates osculating lunar apogee separately from mean Lilith",()=>{
  const p=calculateGeocentricPositions("2024-04-08T18:00:00Z").positions;
  const mean=p["Лилит (средний апогей)"],truth=p["Лилит (истинный апогей)"];
  assert.ok(Number.isFinite(truth.longitude));
  assert.ok(Number.isFinite(truth.latitude));
  assert.ok(Number.isFinite(truth.speed));
  assert.match(truth.method,/вектору эксцентриситета/);
  assert.match(truth.method,/Astronomy Engine/);
  assert.match(truth.method,/не прямой Swiss Ephemeris/);
  assert.notEqual(truth.longitude,mean.longitude);
});

test("keeps interpolated natural lunar apogee and interpolated perigee as distinct Swiss models",()=>{
  const p=calculateGeocentricPositions("2024-04-08T18:00:00Z").positions;
  const natural=p["Лилит (интерполированный естественный апогей)"];
  const priapus=p["Приап (интерполированный лунный перигей)"];
  const mean=p["Лилит (средний апогей)"];
  const osculating=p["Лилит (истинный апогей)"];
  for (const [name,point] of [["natural",natural],["Priapus",priapus]]) {
    assert.ok(point, name + " must be present");
    for (const field of ["longitude","latitude","distance","speed","latitudeSpeed","distanceSpeed"]) {
      assert.ok(Number.isFinite(point[field]), name + " must have finite " + field);
    }
    assert.ok(point.longitude >= 0 && point.longitude < 360, name + " longitude must be normalized");
  }
  assert.match(natural.method,/SE_INTP_APOG/);
  assert.match(priapus.method,/SE_INTP_PERG/);
  assert.match(natural.method,/не средний и не осциллирующий апогей/);
  assert.match(priapus.method,/не просто противоположная точка среднего апогея/);
  assert.notEqual(natural.longitude,mean.longitude);
  assert.notEqual(natural.longitude,osculating.longitude);
  assert.notEqual(priapus.longitude,(mean.longitude+180)%360);
});


test("diagnostic: compare Astronomy Engine osculating lunar points with Swiss Ephemeris across epochs", () => {
  const epochs = [
    "1900-01-01T00:00:00Z",
    "1950-01-01T00:00:00Z",
    "2000-01-01T12:00:00Z",
    "2016-10-25T00:00:00Z",
    "2024-04-08T18:00:00Z",
    "2050-01-01T00:00:00Z",
    "2100-01-01T00:00:00Z"
  ];
  const angleDelta = (a,b) => Math.abs(((a-b+540)%360)-180);
  for (const iso of epochs) {
    const ae = calculateGeocentricPositions(iso).positions;
    const se = calculateSwissGeocentricPositionsSync(iso).positions;
    const values = {
      epoch: iso,
      trueNodeLongitudeDeltaDeg: angleDelta(ae["Истинный Северный узел"].longitude,se["Истинный Северный узел"].longitude),
      trueApogeeLongitudeDeltaDeg: angleDelta(ae["Лилит (истинный апогей)"].longitude,se["Лилит (истинный апогей)"].longitude),
      trueApogeeLatitudeDeltaDeg: Math.abs(ae["Лилит (истинный апогей)"].latitude-se["Лилит (истинный апогей)"].latitude),
      aeNodeLongitude: ae["Истинный Северный узел"].longitude,
      seNodeLongitude: se["Истинный Северный узел"].longitude,
      aeApogeeLongitude: ae["Лилит (истинный апогей)"].longitude,
      seApogeeLongitude: se["Лилит (истинный апогей)"].longitude,
      aeApogeeLatitude: ae["Лилит (истинный апогей)"].latitude,
      seApogeeLatitude: se["Лилит (истинный апогей)"].latitude
    };
    console.log("LUNAR_OSCULATING_CROSS_ENGINE " + JSON.stringify(values));
    for (const key of ["trueNodeLongitudeDeltaDeg","trueApogeeLongitudeDeltaDeg","trueApogeeLatitudeDeltaDeg"]) {
      assert.ok(Number.isFinite(values[key]), iso + " " + key);
    }
  }
});
