import test from "node:test";
import assert from "node:assert/strict";
import { calculateGeocentricPositions } from "../src/ephemeris.js";

const wrap=(x)=>((x%360)+360)%360;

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
  assert.ok(Math.abs(wrap(south.longitude-north.longitude)-180)<1e-9);
  assert.match(north.method,/осцулирующий узел/);
});

test("calculates osculating lunar apogee separately from mean Lilith",()=>{
  const p=calculateGeocentricPositions("2024-04-08T18:00:00Z").positions;
  const mean=p["Лилит (средний апогей)"],truth=p["Лилит (истинный апогей)"];
  assert.ok(Number.isFinite(truth.longitude));
  assert.ok(Number.isFinite(truth.latitude));
  assert.ok(Number.isFinite(truth.speed));
  assert.match(truth.method,/вектора эксцентриситета/);
  assert.notEqual(truth.longitude,mean.longitude);
});
