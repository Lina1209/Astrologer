import test from "node:test";
import assert from "node:assert/strict";
import { localTimeToUtc } from "../src/timezone.js";
import { calculateGeocentricPositions } from "../src/ephemeris.js";
import { calculateAnglesAndHouses, calculateSensitivePoints } from "../src/houses.js";
import { findAspects } from "../src/astro-math.js";

test("birth wall time flows through UTC, ephemeris, angles, houses, sensitive points and aspects",()=>{
  const instant=localTimeToUtc({
    date:"2025-01-15",time:"12:00",timeZone:"Asia/Almaty"
  });
  assert.equal(instant.toISOString(),"2025-01-15T07:00:00.000Z");

  const ephemeris=calculateGeocentricPositions(instant);
  assert.equal(ephemeris.instant,instant.toISOString());
  assert.ok(ephemeris.positions["Солнце"]);
  assert.ok(ephemeris.positions["Луна"]);

  const houses=calculateAnglesAndHouses({
    instant,latitude:50.41,longitude:80.23,houseSystem:"whole-sign"
  });
  assert.equal(houses.instant,instant.toISOString());
  assert.equal(houses.cusps.length,12);
  assert.ok(Number.isFinite(houses.ascendant));
  assert.ok(Number.isFinite(houses.midheaven));

  const sensitive=calculateSensitivePoints({
    instant,latitude:50.41,longitude:80.23,ascendant:houses.ascendant,
    sunLongitude:ephemeris.positions["Солнце"].longitude,
    moonLongitude:ephemeris.positions["Луна"].longitude
  });
  assert.ok(Number.isFinite(sensitive.vertex));
  assert.ok(Number.isFinite(sensitive.partOfFortune));

  const points=Object.fromEntries(
    Object.entries(ephemeris.positions).map(([name,item])=>[name,item.longitude])
  );
  points.Ascendant=houses.ascendant;
  points.MC=houses.midheaven;
  points.Vertex=sensitive.vertex;
  points["Парс Фортуны"]=sensitive.partOfFortune;
  const aspects=findAspects(points);
  assert.ok(Array.isArray(aspects));
  for(const aspect of aspects){
    assert.ok(Number.isFinite(aspect.separation));
    assert.ok(Number.isFinite(aspect.orb));
  }
});

test("east-positive longitude convention changes local sidereal angle in the expected direction",()=>{
  const instant="2025-01-15T07:00:00Z";
  const east=calculateAnglesAndHouses({instant,latitude:50,longitude:80});
  const west=calculateAnglesAndHouses({instant,latitude:50,longitude:-80});
  const delta=((east.ramc-west.ramc+540)%360)-180;
  assert.ok(Math.abs(delta-160)<1e-10);
});

test("same absolute birth instant produces identical chart regardless of input time-zone notation",()=>{
  const iana=localTimeToUtc({date:"2025-01-15",time:"12:00",timeZone:"Asia/Almaty"});
  const fixed=localTimeToUtc({date:"2025-01-15",time:"12:00",timeZone:"+05:00"});
  const a=calculateGeocentricPositions(iana);
  const b=calculateGeocentricPositions(fixed);
  assert.deepEqual(a.positions,b.positions);
  const anglesA=calculateAnglesAndHouses({instant:iana,latitude:50.41,longitude:80.23});
  const anglesB=calculateAnglesAndHouses({instant:fixed,latitude:50.41,longitude:80.23});
  assert.equal(anglesA.ascendant,anglesB.ascendant);
  assert.equal(anglesA.midheaven,anglesB.midheaven);
});
