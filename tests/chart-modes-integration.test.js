import test from "node:test";
import assert from "node:assert/strict";
import { localTimeToUtc } from "../src/timezone.js";
import { calculateGeocentricPositions } from "../src/ephemeris.js";
import { calculateAnglesAndHouses, calculateSensitivePoints } from "../src/houses.js";
import { calculateSynastry } from "../src/synastry.js";
import { calculateTransits } from "../src/transits.js";
import { calculateSecondaryProgressions } from "../src/progressions.js";
import { calculateSolarReturn, calculateLunarReturn, calculateSolarArcDirections } from "../src/returns-directions.js";
import { calculateMeridianPrimaryDirections } from "../src/primary-directions.js";

const birthA=()=>localTimeToUtc({date:"2000-01-15",time:"12:00",timeZone:"Asia/Almaty"});
const birthB=()=>localTimeToUtc({date:"1985-06-20",time:"08:30",timeZone:"Europe/Moscow"});
const coordsA={latitude:50.41,longitude:80.23};
const coordsB={latitude:55.75,longitude:37.62};

test("synastry pipeline converts both local births independently and builds both house overlays",()=>{
 const instantA=birthA(),instantB=birthB(); assert.notEqual(instantA.toISOString(),instantB.toISOString());
 const chartA=calculateGeocentricPositions(instantA),chartB=calculateGeocentricPositions(instantB);
 const housesA=calculateAnglesAndHouses({instant:instantA,...coordsA,houseSystem:"whole-sign"});
 const housesB=calculateAnglesAndHouses({instant:instantB,...coordsB,houseSystem:"whole-sign"});
 const synastry=calculateSynastry({personA:chartA.positions,personB:chartB.positions,cuspsA:housesA.cusps,cuspsB:housesB.cusps});
 assert.ok(synastry.interAspects.length>0);
 assert.ok(synastry.aInB.every(item=>Number.isInteger(item.house)&&item.house>=1&&item.house<=12));
 assert.ok(synastry.bInA.every(item=>Number.isInteger(item.house)&&item.house>=1&&item.house<=12));
});

test("transit pipeline converts the selected local moment independently of natal time zone",()=>{
 const natalInstant=birthA(),transitInstant=localTimeToUtc({date:"2026-12-28",time:"09:00",timeZone:"Asia/Almaty"});
 const natal=calculateGeocentricPositions(natalInstant);
 const houses=calculateAnglesAndHouses({instant:natalInstant,...coordsA,houseSystem:"equal"});
 const result=calculateTransits({natalPositions:natal.positions,transitInstant,cusps:houses.cusps});
 assert.equal(result.instant,transitInstant.toISOString()); assert.ok(Object.keys(result.positions).length>0);
 assert.ok(result.aspects.every(item=>Number.isFinite(item.orb)&&item.orb>=0));
});

test("secondary progression pipeline uses independently converted target wall time",()=>{
 const natalInstant=birthA(),targetInstant=localTimeToUtc({date:"2030-01-15",time:"12:00",timeZone:"Asia/Almaty"});
 const natal=calculateGeocentricPositions(natalInstant);
 const result=calculateSecondaryProgressions({natalInstant,targetInstant,natalPositions:natal.positions});
 assert.equal(result.targetInstant,targetInstant.toISOString()); assert.ok(result.ageYears>29&&result.ageYears<31);
 assert.ok(result.progressedDays>29&&result.progressedDays<31); assert.ok(Object.keys(result.positions).length>0);
});

test("solar and lunar return plus solar-arc pipeline produce finite chart data",()=>{
 const natalInstant=birthA(),targetInstant=localTimeToUtc({date:"2026-06-20",time:"12:00",timeZone:"Asia/Almaty"});
 const natal=calculateGeocentricPositions(natalInstant);
 const houses=calculateAnglesAndHouses({instant:natalInstant,...coordsA,houseSystem:"equal"});
 const solar=calculateSolarReturn({natalInstant,targetYear:2026}); const lunar=calculateLunarReturn({natalInstant,targetInstant});
 const arc=calculateSolarArcDirections({natalInstant,targetInstant,natalPositions:natal.positions,natalAngles:{Asc:houses.ascendant,Desc:houses.descendant,MC:houses.midheaven,IC:houses.imumCoeli}});
 assert.equal(new Date(solar.instant).getUTCFullYear(),2026);
 assert.ok(Math.abs(Date.parse(lunar.instant)-targetInstant.getTime())<17*86400000);
 assert.ok(Number.isFinite(arc.arc)); assert.ok(Number.isFinite(arc.positions["Солнце"].longitude)); assert.ok(Number.isFinite(arc.angles.Asc));
});

test("meridian primary-directions pipeline returns dated events from calculated natal MC",()=>{
 const natalInstant=birthA(),natal=calculateGeocentricPositions(natalInstant);
 const houses=calculateAnglesAndHouses({instant:natalInstant,...coordsA,houseSystem:"equal"});
 const result=calculateMeridianPrimaryDirections({natalInstant,natalPositions:natal.positions,natalAngles:{mc:houses.midheaven},key:"naibod",maxYears:100,includeConverse:true,latitudeMode:"zodiacal"});
 assert.equal(result.natalInstant,natalInstant.toISOString()); assert.ok(result.directions.length>0);
 assert.ok(result.directions.every(item=>Number.isFinite(Date.parse(item.date))&&item.ageYears>=0&&item.ageYears<=100));
});

test("synastry remains available when either birth time is unknown, without inventing house overlays",()=>{
 const instantA=localTimeToUtc({date:"2000-01-15",time:"12:00",timeZone:"Asia/Almaty"});
 const instantB=localTimeToUtc({date:"1985-06-20",time:"12:00",timeZone:"Europe/Moscow"});
 const chartA=calculateGeocentricPositions(instantA),chartB=calculateGeocentricPositions(instantB);
 const synastry=calculateSynastry({personA:chartA.positions,personB:chartB.positions,cuspsA:[],cuspsB:[]});
 assert.ok(synastry.interAspects.length>0);
 assert.ok(synastry.aInB.every(item=>item.house===null));
 assert.ok(synastry.bInA.every(item=>item.house===null));
});


test("progressed chart pipeline recalculates angles, houses, Vertex and Part of Fortune at the progressed instant",()=>{
 const natalInstant=birthA();
 const targetInstant=localTimeToUtc({date:"2030-01-15",time:"12:00",timeZone:"Asia/Almaty"});
 const natal=calculateGeocentricPositions(natalInstant);
 const progression=calculateSecondaryProgressions({natalInstant,targetInstant,natalPositions:natal.positions});
 const progressedHouses=calculateAnglesAndHouses({
  instant:progression.progressedInstant,...coordsA,houseSystem:"whole-sign"
 });
 const progressedSensitive=calculateSensitivePoints({
  instant:progression.progressedInstant,...coordsA,ascendant:progressedHouses.ascendant,
  sunLongitude:progression.positions["Солнце"].longitude,
  moonLongitude:progression.positions["Луна"].longitude
 });
 assert.equal(progressedHouses.instant,progression.progressedInstant);
 assert.equal(progressedHouses.cusps.length,12);
 assert.ok(Number.isFinite(progressedSensitive.vertex));
 assert.ok(Number.isFinite(progressedSensitive.partOfFortune));
 assert.ok(["day","night","horizon"].includes(progressedSensitive.sect));
 assert.ok(Number.isFinite(progressedSensitive.solarAltitude));
 assert.ok(progressedSensitive.vertex>=0&&progressedSensitive.vertex<360);
 assert.ok(progressedSensitive.partOfFortune>=0&&progressedSensitive.partOfFortune<360);
});
