import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateHorizonAnglePrimaryDirections,
  classifyHorizonArc,
  horizonAscensionalDifference,
  normalizeHorizonAngle,
  signedHorizonArc
} from "../src/horizon-angle-directions.js";
import { trueObliquity } from "../src/primary-directions.js";

function eclipticLongitudeForEquatorial(ra, obliquity) {
  const radians = Math.PI / 180;
  const angle = ra * radians;
  const epsilon = obliquity * radians;
  return ((Math.atan2(Math.sin(angle), Math.cos(angle) * Math.cos(epsilon)) / radians) % 360 + 360) % 360;
}

test("integrates the published zodiacal OA direction to ASC example through the production calculator", () => {
  const natalInstant = "2000-01-01T12:00:00Z";
  const obliquity = trueObliquity(natalInstant);
  const result = calculateHorizonAnglePrimaryDirections({
    natalInstant,
    natalPositions: { "Контрольный промиссор": { longitude: eclipticLongitudeForEquatorial(139.02, obliquity) } },
    natalAngles: { mc: eclipticLongitudeForEquatorial(12.37, obliquity) },
    geographicLatitude: 51.5,
    key: "ptolemy",
    maxYears: 150,
    includeAnglesAsPromissors: false
  });
  const direction = result.directions.find(item => item.promissor === "Контрольный промиссор" && item.significator === "ASC");
  assert.ok(direction, "the worked-example OA/ASC pair must be calculated");
  assert.ok(Math.abs(direction.declination - 15.88) < 0.02);
  assert.ok(Math.abs(direction.ascensionalDifference - 20.95) < 0.02);
  assert.ok(Math.abs(direction.obliqueCoordinate - 118.07) < 0.03);
  assert.ok(Math.abs(direction.natalAngleCoordinate - 102.37) < 0.03);
  assert.ok(Math.abs(direction.arc - 15.70) < 0.04);
});

test("integrates the published zodiacal OD direction to DSC example through the production calculator", () => {
  const natalInstant = "2000-01-01T12:00:00Z";
  const obliquity = trueObliquity(natalInstant);
  const result = calculateHorizonAnglePrimaryDirections({
    natalInstant,
    natalPositions: { "Контрольный промиссор": { longitude: eclipticLongitudeForEquatorial(269.87, obliquity) } },
    natalAngles: { mc: eclipticLongitudeForEquatorial(12.37, obliquity) },
    geographicLatitude: 51.5,
    key: "ptolemy",
    maxYears: 150,
    includeAnglesAsPromissors: false
  });
  const direction = result.directions.find(item => item.promissor === "Контрольный промиссор" && item.significator === "DSC");
  assert.ok(direction, "the worked-example OD/DSC pair must be calculated");
  assert.ok(Math.abs(direction.declination - (-23.45)) < 0.02);
  assert.ok(Math.abs(direction.ascensionalDifference - (-33.04)) < 0.02);
  assert.ok(Math.abs(direction.obliqueCoordinate - 236.83) < 0.03);
  assert.ok(Math.abs(direction.natalAngleCoordinate - 282.37) < 0.03);
  assert.ok(Math.abs(direction.arc - (-45.54)) < 0.04);
});

test("returns an explicit unsupported status for circumpolar and tangent points", () => {
  assert.deepEqual(horizonAscensionalDifference(80, 60), {
    supported: false, reason: "circumpolar"
  });
  assert.deepEqual(horizonAscensionalDifference(90, 45), {
    supported: false, reason: "circumpolar"
  });
  assert.deepEqual(horizonAscensionalDifference(90, 0), {
    supported: false, reason: "horizon-tangent"
  });
});

test("validates signed declination and geographic latitude", () => {
  assert.throws(() => horizonAscensionalDifference(91, 45), /корректными углами/);
  assert.throws(() => horizonAscensionalDifference(10, 90), /корректными углами/);
});

test("calculates distinct OA and OD directions for the supplied natal chart", () => {
  const result = calculateHorizonAnglePrimaryDirections({
    natalInstant: "2000-01-01T12:00:00Z",
    natalPositions: { "Солнце": { longitude: 280 }, "Луна": { longitude: 45 } },
    natalAngles: { mc: 180 },
    geographicLatitude: 51.5,
    key: "ptolemy",
    maxYears: 150
  });
  assert.ok(result.directions.length >= 1);
  assert.deepEqual(new Set(result.directions.map(item => item.significator)), new Set(["ASC", "DSC"]));
  assert.ok(result.directions.every(item => ["OA", "OD"].includes(item.coordinate)));
  assert.ok(result.directions.every(item => ["Прямая", "Обратная", "Совпадение"].includes(item.motion)));
  assert.ok(result.directions.every(item => Number.isFinite(item.arc) && Number.isFinite(Date.parse(item.date))));
});

test("returns normalized OA/OD coordinates across the 0/360 boundary", () => {
  const result = calculateHorizonAnglePrimaryDirections({
    natalInstant: "2000-01-01T12:00:00Z",
    natalPositions: { "Солнце": { longitude: 359.9 }, "Луна": { longitude: 0.1 } },
    natalAngles: { mc: 359.9 },
    geographicLatitude: 10,
    maxYears: 150
  });
  assert.ok(result.directions.length > 0);
  for (const item of result.directions) {
    assert.ok(item.obliqueCoordinate >= 0 && item.obliqueCoordinate < 360);
    assert.ok(item.natalAngleCoordinate >= 0 && item.natalAngleCoordinate < 360);
  }
});

test("normalizes offset birth instants to UTC before deriving key dates", () => {
  const base = {
    natalPositions: { "Солнце": { longitude: 280 } },
    natalAngles: { mc: 180 },
    geographicLatitude: 51.5,
    maxYears: 150
  };
  const utc = calculateHorizonAnglePrimaryDirections({
    ...base, natalInstant: "2000-01-01T12:00:00Z"
  });
  const offset = calculateHorizonAnglePrimaryDirections({
    ...base, natalInstant: "2000-01-01T15:00:00+03:00"
  });
  assert.equal(offset.natalInstant, utc.natalInstant);
  assert.deepEqual(offset.directions.map(x => x.date), utc.directions.map(x => x.date));
});

test("does not silently assume ecliptic latitude in ecliptic mode", () => {
  const result = calculateHorizonAnglePrimaryDirections({
    natalInstant: "2000-01-01T12:00:00Z",
    natalPositions: { "Луна": { longitude: 45 } },
    natalAngles: { mc: 0 },
    geographicLatitude: 51.5,
    latitudeMode: "ecliptic",
    includeAnglesAsPromissors: false
  });
  assert.equal(result.directions.length, 0);
  assert.deepEqual(result.excludedObjects, [{
    name: "Луна", reason: "missing-or-invalid-ecliptic-latitude"
  }]);
});

test("rejects invalid chart inputs and unsupported keys", () => {
  const base = {
    natalInstant: "2000-01-01T12:00:00Z",
    natalPositions: { "Солнце": { longitude: 280 } },
    natalAngles: { mc: 0 },
    geographicLatitude: 51.5
  };
  assert.throws(() => calculateHorizonAnglePrimaryDirections({ ...base, key: "bad" }), /ключи/);
  assert.throws(() => calculateHorizonAnglePrimaryDirections({ ...base, geographicLatitude: 90 }), /Географическая широта/);
  assert.throws(() => calculateHorizonAnglePrimaryDirections({ ...base, natalAngles: {} }), /натального MC/);
  assert.throws(() => calculateHorizonAnglePrimaryDirections({ ...base, natalInstant: "2000-01-01T12:00:00" }), /часовым поясом/);
  assert.throws(() => calculateHorizonAnglePrimaryDirections({ ...base, natalInstant: "2026-02-30T12:00:00Z" }), /существующую календарную дату/);
});


test("normalizes RA/OA/OD wraparound and preserves signed short arcs", () => {
  assert.equal(normalizeHorizonAngle(450), 90);
  assert.equal(normalizeHorizonAngle(-10), 350);
  assert.equal(signedHorizonArc(2, 350), 12);
  assert.equal(signedHorizonArc(350, 2), -12);
  assert.equal(signedHorizonArc(360, 0), 0);
});

test("keeps near-polar but non-circumpolar geometry supported", () => {
  const result = horizonAscensionalDifference(9, 80);
  assert.equal(result.supported, true);
  assert.ok(Number.isFinite(result.value));
  assert.ok(Math.abs(result.value) < 90);
});


test("labels exact 180-degree horizon arcs as directionally ambiguous", () => {
  assert.deepEqual(classifyHorizonArc(-180), {
    motion: "Прямая/обратная",
    arcBoundary: "half-circle",
    arcSignAmbiguous: true
  });
  assert.deepEqual(classifyHorizonArc(180), {
    motion: "Прямая/обратная",
    arcBoundary: "half-circle",
    arcSignAmbiguous: true
  });
});

test("classifies exact conjunctions and unambiguous signed arcs", () => {
  assert.deepEqual(classifyHorizonArc(0), {
    motion: "Совпадение", arcBoundary: "conjunction", arcSignAmbiguous: false
  });
  assert.deepEqual(classifyHorizonArc(12), {
    motion: "Прямая", arcBoundary: null, arcSignAmbiguous: false
  });
  assert.deepEqual(classifyHorizonArc(-12), {
    motion: "Обратная", arcBoundary: null, arcSignAmbiguous: false
  });
  assert.throws(() => classifyHorizonArc(181), /знаковая дуга/i);
});

test("labels exact horizon-angle conjunctions without inventing a motion", () => {
  const result = calculateHorizonAnglePrimaryDirections({
    natalInstant: "2000-01-01T12:00:00Z",
    natalPositions: { "Солнце": { longitude: 90 } },
    natalAngles: { mc: 0 },
    geographicLatitude: 0,
    maxYears: 150
  });
  for (const item of result.directions.filter(row => Math.abs(row.arc) < 1e-8)) {
    assert.equal(item.motion, "Совпадение");
    assert.equal(item.arcBoundary, "conjunction");
    assert.equal(item.arcSignAmbiguous, false);
    assert.equal(item.ageYears, 0);
  }
});

test("integrated OA/OD arcs match independently recomputed equatorial geometry",()=>{
  const input={
    natalInstant:"2000-01-01T12:00:00Z",
    natalPositions:{
      "Солнце":{longitude:280},
      "Луна":{longitude:45},
      "Марс":{longitude:135}
    },
    natalAngles:{mc:180},
    geographicLatitude:51.5,
    key:"naibod",
    maxYears:150
  };
  const result=calculateHorizonAnglePrimaryDirections(input);
  const rad=Math.PI/180, eps=result.obliquity*rad;
  const mcLambda=input.natalAngles.mc*rad;
  const mcRa=((Math.atan2(Math.sin(mcLambda)*Math.cos(eps),Math.cos(mcLambda))/rad)%360+360)%360;
  const oaAsc=(mcRa+90)%360;
  const odDsc=(mcRa+270)%360;
  const norm=x=>((x%360)+360)%360;
  const signed=(from,to)=>((norm(from-to)+540)%360)-180;
  assert.ok(result.directions.length>0);
  for(const d of result.directions){
    const ad=Math.asin(Math.tan(input.geographicLatitude*rad)*Math.tan(d.declination*rad))/rad;
    const expectedCoordinate=d.coordinate==="OA"?norm(d.rightAscension-ad):norm(d.rightAscension+ad);
    const expectedTarget=d.significator==="ASC"?oaAsc:odDsc;
    const expectedArc=signed(expectedCoordinate,expectedTarget);
    assert.ok(Math.abs(signed(d.obliqueCoordinate,expectedCoordinate))<1e-7);
    assert.ok(Math.abs(signed(d.natalAngleCoordinate,expectedTarget))<1e-7);
    assert.ok(Math.abs(d.arc-expectedArc)<1e-7);
    assert.ok(Math.abs(d.ageYears-Math.abs(expectedArc)/0.98564736)<1e-5);
  }
});

test("includes all four natal angles as explicit zodiacal OA/OD promissors without self-pairs",()=>{
  const result=calculateHorizonAnglePrimaryDirections({
    natalInstant:"2000-01-01T12:00:00Z",
    natalPositions:{"Солнце":{longitude:280,latitude:0}},
    natalAngles:{mc:180,asc:0},
    geographicLatitude:0,
    maxYears:150,
    latitudeMode:"ecliptic"
  });
  const angleRows=result.directions.filter(d=>d.promissorSource==="angle");
  assert.deepEqual(new Set(angleRows.map(d=>d.promissor)),new Set(["ASC","DSC","MC","IC"]));
  assert.ok(angleRows.every(d=>["ASC","DSC"].includes(d.significator)));
  assert.ok(!angleRows.some(d=>d.promissor===d.significator));
  assert.ok(angleRows.every(d=>Number.isFinite(d.arc)));
  assert.deepEqual(result.excludedObjects,[]);
});
test("angle promissors can be disabled and malformed natal Ascendant is rejected",()=>{
  const base={
    natalInstant:"2000-01-01T12:00:00Z",
    natalPositions:{"Солнце":{longitude:280}},
    natalAngles:{mc:180,asc:0},
    geographicLatitude:0,
    maxYears:150
  };
  const withoutAngles=calculateHorizonAnglePrimaryDirections({...base,includeAnglesAsPromissors:false});
  assert.ok(withoutAngles.directions.every(d=>d.promissorSource==="planet"));
  assert.throws(()=>calculateHorizonAnglePrimaryDirections({...base,natalAngles:{mc:180,asc:360}}),/натального MC/);
});
