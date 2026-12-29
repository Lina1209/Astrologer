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
 assert.match(result.source,/Swiss Ephemeris 3\.02\.00/);
 assert.equal(result.engineVersion,"3.02.00");
 assert.match(result.ephemeris,/DE441-derived/);
 assert.equal(result.builtInCoverage,"1200–2400 CE");
});
test("lunar return solves natal lunar longitude recurrence near target date",()=>{
 const natalInstant="2000-01-01T12:00:00Z",targetInstant="2025-06-01T00:00:00Z";
 const result=calculateLunarReturn({natalInstant,targetInstant});
 const moon=calculateGeocentricPositions(result.instant).positions["Луна"].longitude;
 assert.ok(Math.abs(((moon-result.natalLongitude+540)%360)-180)<1e-6, JSON.stringify({instant:result.instant,moon,natal:result.natalLongitude,diff:moon-result.natalLongitude}));
 assert.ok(Math.abs(Date.parse(result.instant)-Date.parse(targetInstant))<17*86400000);
 assert.match(result.source,/Swiss Ephemeris 3\.02\.00/);
 assert.equal(result.engineVersion,"3.02.00");
});
test("solar arc directions shift natal longitudes by progressed solar arc",()=>{
 const natalInstant="2000-01-01T00:00:00Z",targetInstant="2010-01-01T00:00:00Z";
 const natal=calculateGeocentricPositions(natalInstant);
 const result=calculateSolarArcDirections({natalInstant,targetInstant,natalPositions:natal.positions,natalAngles:{Asc:123}});
 assert.ok(Number.isFinite(result.arc));
 assert.ok(Math.abs(((result.positions["Солнце"].longitude-natal.positions["Солнце"].longitude-result.arc+540)%360)-180)<1e-7);
 assert.equal(result.angles.Asc,(123+result.arc+360)%360);
 assert.match(result.source,/Swiss Ephemeris 3\.02\.00/);
 assert.equal(result.engineVersion,"3.02.00");
 assert.match(result.ephemeris,/DE441-derived/);
});
test("solar return validates requested year",()=>{
 assert.throws(()=>calculateSolarReturn({natalInstant:"2000-01-01T00:00:00Z",targetYear:1990}),/допустимом диапазоне/);
});


test("solar arc rejects malformed natal position maps and invalid longitudes",()=>{
 const base={natalInstant:"2000-01-01T00:00:00Z",targetInstant:"2005-01-01T00:00:00Z"};
 assert.throws(()=>calculateSolarArcDirections({...base,natalPositions:[]}),/должны быть объектом/);
 assert.throws(()=>calculateSolarArcDirections({...base,natalPositions:{"Солнце":{longitude:360}}}),/от 0° включительно до 360°/);
 assert.throws(()=>calculateSolarArcDirections({...base,natalPositions:{"Солнце":{longitude:NaN}}}),/от 0° включительно до 360°/);
 assert.throws(()=>calculateSolarArcDirections({...base,natalPositions:{"Солнце":{longitude:10}} ,natalAngles:null}),/Натальные углы должны быть объектом/);
 assert.throws(()=>calculateSolarArcDirections({...base,natalPositions:{"Солнце":{longitude:10}},natalAngles:{Asc:-1}}),/Угол «Asc»/);
});

test("solar arc preserves supplied natal positions and angles",()=>{
 const base={natalInstant:"2000-01-01T00:00:00Z",targetInstant:"2005-01-01T00:00:00Z"};
 const natalPositions={"Солнце":{longitude:280}, "Луна":{longitude:45}};
 const natalAngles={Asc:123,MC:210};
 const positionsBefore=JSON.stringify(natalPositions),anglesBefore=JSON.stringify(natalAngles);
 const result=calculateSolarArcDirections({...base,natalPositions,natalAngles});
 assert.equal(JSON.stringify(natalPositions),positionsBefore);
 assert.equal(JSON.stringify(natalAngles),anglesBefore);
 assert.equal(result.angles.Asc,(123+result.arc+360)%360);
 assert.equal(result.angles.MC,(210+result.arc+360)%360);
});

test("solar arc rejects a target before birth",()=>{
 assert.throws(()=>calculateSolarArcDirections({
  natalInstant:"2000-01-01T00:00:00Z",targetInstant:"1999-12-31T00:00:00Z"
 }),/раньше момента рождения/);
});

test("lunar return chooses the closest root when the search window contains two returns",()=>{
 const natalInstant="2000-01-01T12:00:00Z";
 const first=calculateLunarReturn({natalInstant,targetInstant:"2025-06-01T00:00:00Z"});
 const firstMs=Date.parse(first.instant);
 const targetInstant=new Date(firstMs+14*86400000).toISOString();
 const nearest=calculateLunarReturn({natalInstant,targetInstant});
 assert.ok(Math.abs(Date.parse(nearest.instant)-Date.parse(targetInstant)) <
   Math.abs(firstMs-Date.parse(targetInstant)));
 assert.ok(Math.abs(Date.parse(nearest.instant)-Date.parse(targetInstant)) < 17*86400000);
});


test("return calculations reject timezone-less date-time strings",()=>{
 assert.throws(()=>calculateSolarReturn({natalInstant:"2000-01-01T12:00:00",targetYear:2025}),/должна содержать часовой пояс/);
 assert.throws(()=>calculateLunarReturn({natalInstant:"2000-01-01T12:00:00Z",targetInstant:"2025-06-01T00:00:00"}),/должна содержать часовой пояс/);
 assert.doesNotThrow(()=>calculateLunarReturn({natalInstant:"2000-01-01T12:00:00+05:00",targetInstant:"2025-06-01T00:00:00Z"}));
});


test("solar return is invariant to equivalent ISO timezone representations",()=>{
 const utc=calculateSolarReturn({natalInstant:"2000-01-01T12:00:00Z",targetYear:2025});
 const offset=calculateSolarReturn({natalInstant:"2000-01-01T17:00:00+05:00",targetYear:2025});
 assert.equal(offset.instant,utc.instant);
});

test("lunar return is invariant to equivalent ISO timezone representations",()=>{
 const utc=calculateLunarReturn({natalInstant:"2000-01-01T12:00:00Z",targetInstant:"2025-06-01T00:00:00Z"});
 const offset=calculateLunarReturn({natalInstant:"2000-01-01T17:00:00+05:00",targetInstant:"2025-06-01T05:00:00+05:00"});
 assert.equal(offset.instant,utc.instant);
});

test("lunar return rejects target dates before birth",()=>{
 assert.throws(()=>calculateLunarReturn({
  natalInstant:"2000-01-01T12:00:00Z",
  targetInstant:"1999-12-31T12:00:00Z"
 }),/раньше момента рождения/);
});

test("solar arc rejects an explicitly null natal position map",()=>{
 assert.throws(()=>calculateSolarArcDirections({
  natalInstant:"2000-01-01T00:00:00Z",
  targetInstant:"2005-01-01T00:00:00Z",
  natalPositions:null
 }),/должны быть объектом/);
});


test("solar return handles a leap-day birth in a non-leap target year",()=>{
 const result=calculateSolarReturn({
  natalInstant:"2000-02-29T12:00:00Z",
  targetYear:2025
 });
 const sun=calculateGeocentricPositions(result.instant).positions["Солнце"].longitude;
 assert.equal(new Date(result.instant).getUTCFullYear(),2025);
 assert.ok(Math.abs(((sun-result.natalLongitude+540)%360)-180)<1e-5);
 assert.ok(Math.abs(Date.parse(result.instant)-Date.UTC(2025,1,28,12))<3*86400000);
});

test("solar return locates the natal recurrence when the target year is the birth year",()=>{
 const natalInstant="2000-03-20T07:00:00Z";
 const result=calculateSolarReturn({natalInstant,targetYear:2000});
 assert.ok(Math.abs(Date.parse(result.instant)-Date.parse(natalInstant))<1000);
});

test("return and solar-arc inputs reject impossible Gregorian calendar dates",()=>{
 assert.throws(()=>calculateSolarReturn({natalInstant:"2025-02-30T12:00:00Z",targetYear:2030}),/несуществующий календарный день/);
 assert.throws(()=>calculateLunarReturn({natalInstant:"1900-02-29T12:00:00Z",targetInstant:"2025-06-01T00:00:00Z"}),/несуществующий календарный день/);
 assert.throws(()=>calculateSolarArcDirections({natalInstant:"2025-04-31T00:00:00Z",targetInstant:"2030-01-01T00:00:00Z"}),/несуществующий календарный день/);
 assert.doesNotThrow(()=>calculateSolarReturn({natalInstant:"2000-02-29T12:00:00Z",targetYear:2025}));
});


test("solar return reports missing extended ephemeris files outside built-in SE3 coverage",()=>{
 const natalInstant="0099-03-20T07:00:00Z";
 assert.throws(
  ()=>calculateSolarReturn({natalInstant,targetYear:99}),
  /sepl_00\\.se3|not found|не найден/i
 );
});
