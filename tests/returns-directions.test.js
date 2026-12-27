import test from "node:test";
import assert from "node:assert/strict";
import { calculateGeocentricPositions } from "../src/ephemeris.js";
import { calculateSolarReturn, calculateLunarReturn, calculateSolarArcDirections } from "../src/returns-directions.js";

test("solar return solves natal solar longitude recurrence",()=>{
 const natalInstant="2000-03-20T07:00:00Z";
 const result=calculateSolarReturn({natalInstant,targetYear:2025});
 const sun=calculateGeocentricPositions(result.instant).positions["Солнце"].longitude;
 assert.ok(Math.abs(((sun-result.natalLongitude+540)%360)-180)<1e-5);
 assert.equal(new Date(result.instant).getUTCFullYear(),2025);
});
test("lunar return solves natal lunar longitude recurrence near target date",()=>{
 const natalInstant="2000-01-01T12:00:00Z",targetInstant="2025-06-01T00:00:00Z";
 const result=calculateLunarReturn({natalInstant,targetInstant});
 const moon=calculateGeocentricPositions(result.instant).positions["Луна"].longitude;
 assert.ok(Math.abs(((moon-result.natalLongitude+540)%360)-180)<1e-5, JSON.stringify({instant:result.instant,moon,natal:result.natalLongitude,diff:moon-result.natalLongitude}));
 assert.ok(Math.abs(Date.parse(result.instant)-Date.parse(targetInstant))<17*86400000);
});
test("solar arc directions shift natal longitudes by progressed solar arc",()=>{
 const natalInstant="2000-01-01T00:00:00Z",targetInstant="2010-01-01T00:00:00Z";
 const natal=calculateGeocentricPositions(natalInstant);
 const result=calculateSolarArcDirections({natalInstant,targetInstant,natalPositions:natal.positions,natalAngles:{Asc:123}});
 assert.ok(Number.isFinite(result.arc));
 assert.ok(Math.abs(((result.positions["Солнце"].longitude-natal.positions["Солнце"].longitude-result.arc+540)%360)-180)<1e-7);
 assert.equal(result.angles.Asc,(123+result.arc+360)%360);
});
test("solar return validates requested year",()=>{
 assert.throws(()=>calculateSolarReturn({natalInstant:"2000-01-01T00:00:00Z",targetYear:1990}),/допустимом диапазоне/);
});
