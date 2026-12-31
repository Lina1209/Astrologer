import test from "node:test";
import assert from "node:assert/strict";
import { findSecondaryProgressionEvents, classifyProgressionAspectMotion } from "../src/progression-events.js";
import { calculateGeocentricPositions } from "../src/ephemeris.js";

const DAY=86400000,YEAR=365.2422*DAY;

test("root-solves an exact progressed square and reports both date axes",()=>{
  const natalInstant="2000-01-01T00:00:00.000Z",natalMs=Date.parse(natalInstant);
  const natalPositions={"Солнце":{longitude:0}};
  const positionCalculator=instant=>{
    const ephDays=(instant.getTime()-natalMs)/DAY;
    return {positions:{"Солнце":{longitude:((ephDays*360)%360+360)%360}}};
  };
  const result=findSecondaryProgressionEvents({
    natalInstant,natalPositions,
    startInstant:new Date(natalMs+0.2*YEAR),
    endInstant:new Date(natalMs+0.3*YEAR),
    stepYears:0.1,positionCalculator
  });
  const event=result.events.find(e=>e.progressedPlanet==="Солнце"&&e.natalPlanet==="Солнце"&&e.aspect==="Квадрат");
  assert.ok(event,"expected a square contact");
  assert.ok(Math.abs(Date.parse(event.targetInstant)-(natalMs+0.25*YEAR))<2000);
  assert.ok(Math.abs(Date.parse(event.progressedInstant)-(natalMs+0.25*DAY))<2000);
  assert.equal(event.orb,0);
});

test("rejects timezone-less date-time strings",()=>{
  const base={natalInstant:"2000-01-01T00:00:00Z",startInstant:"2000-01-02T00:00:00Z",endInstant:"2000-02-01T00:00:00Z"};
  assert.throws(()=>findSecondaryProgressionEvents({...base,natalInstant:"2000-01-01T00:00:00"}),/часовой пояс/);
  assert.throws(()=>findSecondaryProgressionEvents({...base,startInstant:"2000-01-02T00:00:00"}),/часовой пояс/);
  assert.throws(()=>classifyProgressionAspectMotion({natalInstant:base.natalInstant,targetInstant:"2000-01-03T00:00:00"}),/часовой пояс/);
});

test("rejects invalid event windows and search steps",()=>{
  assert.throws(()=>findSecondaryProgressionEvents({
    natalInstant:"2000-01-01T00:00:00Z",
    startInstant:"1999-12-31T00:00:00Z",endInstant:"2001-01-01T00:00:00Z"
  }),/не раньше рождения/);
  assert.throws(()=>findSecondaryProgressionEvents({
    natalInstant:"2000-01-01T00:00:00Z",
    startInstant:"2000-01-01T00:00:00Z",endInstant:"2001-01-01T00:00:00Z",stepYears:3
  }),/Шаг поиска/);
});

test("classifies current progressed aspects using a forward ephemeris probe",()=>{
  const natalInstant="2000-01-01T00:00:00Z",targetInstant="2002-01-01T00:00:00Z";
  const natal=calculateGeocentricPositions(natalInstant).positions;
  const result=classifyProgressionAspectMotion({
    natalInstant,targetInstant,natalPositions:natal,
    aspects:[{progressedPlanet:"Солнце",natalPlanet:"Солнце",exactAngle:0,orb:1,name:"Соединение"}]
  });
  assert.equal(result.length,1);
  assert.ok(["сходящийся","расходящийся","почти точный аспект"].includes(result[0].motion));
  assert.ok(Number.isFinite(result[0].orbChange));
});


test("validates custom orb overrides and rejects malformed natal maps", () => {
  const base={natalInstant:"2000-01-01T00:00:00Z",startInstant:"2000-01-01T00:00:00Z",endInstant:"2001-01-01T00:00:00Z",natalPositions:{"Солнце":{longitude:10}}};
  assert.throws(()=>findSecondaryProgressionEvents({...base,customOrbs:null}),/должны быть объектом/);
  assert.throws(()=>findSecondaryProgressionEvents({...base,customOrbs:{"Квадрат":-1}}),/от 0° до 180°/);
  assert.throws(()=>findSecondaryProgressionEvents({...base,customOrbs:{"Неизвестный":2}}),/Неизвестный аспект/);
  assert.throws(()=>findSecondaryProgressionEvents({...base,natalPositions:[]}),/должны быть объектом/);
  assert.throws(()=>findSecondaryProgressionEvents({...base,positionCalculator:null}),/должен быть функцией/);
});


test("progression event search rejects every malformed supplied natal coordinate",()=>{
 const base={natalInstant:"2000-01-01T00:00:00Z",startInstant:"2000-01-01T00:00:00Z",endInstant:"2001-01-01T00:00:00Z"};
 for(const natalPositions of [
  {"Солнце":{longitude:-1}}, {"Солнце":{longitude:360}},
  {"Солнце":{longitude:"12"}}, {"Солнце":null},
  {"Солнце":[]}, {"Солнце":{longitude:NaN}}, []
 ]){
  assert.throws(()=>findSecondaryProgressionEvents({...base,natalPositions}),/Долгота объекта|должны быть объектом/);
 }
});

test("progression motion classification validates supplied natal coordinates and aspect list",()=>{
 const base={natalInstant:"2000-01-01T00:00:00Z",targetInstant:"2001-01-01T00:00:00Z"};
 assert.throws(()=>classifyProgressionAspectMotion({...base,natalPositions:{"Солнце":{longitude:360}},aspects:[]}),/Долгота объекта/);
 assert.throws(()=>classifyProgressionAspectMotion({...base,aspects:{}}),/должен быть массивом/);
});

test("progression motion classification rejects malformed aspect records",()=>{
 const base={natalInstant:"2000-01-01T00:00:00Z",targetInstant:"2001-01-01T00:00:00Z"};
 for(const aspects of [[null],[[]],[{}],[{progressedPlanet:"Солнце",natalPlanet:"Солнце",exactAngle:NaN}],
  [{progressedPlanet:"Солнце",natalPlanet:"Солнце",exactAngle:181}],
  [{progressedPlanet:"",natalPlanet:"Солнце",exactAngle:0}],
  [{progressedPlanet:"Солнце",natalPlanet:"",exactAngle:0}]]){
  assert.throws(()=>classifyProgressionAspectMotion({...base,aspects}),/должен быть объектом|должен содержать названия|должен быть числом/);
 }
 assert.doesNotThrow(()=>classifyProgressionAspectMotion({...base,aspects:[
  {progressedPlanet:"Солнце",natalPlanet:"Солнце",exactAngle:0}
 ]}));
});


test("does not report a false conjunction when relative longitude crosses the 180-degree wrap",()=>{
 const natalInstant="2000-01-01T00:00:00.000Z",natalMs=Date.parse(natalInstant);
 const natalPositions={"Солнце":{longitude:0}};
 const positionCalculator=instant=>{
  const ephDays=(instant.getTime()-natalMs)/DAY;
  return {positions:{"Солнце":{longitude:179+8*ephDays}}};
 };
 const result=findSecondaryProgressionEvents({
  natalInstant,natalPositions,
  startInstant:new Date(natalMs),
  endInstant:new Date(natalMs+0.25*YEAR),
  stepYears:0.25,positionCalculator
 });
 assert.equal(result.events.filter(e=>e.aspect==="Соединение").length,0,
  "the wrap at 180 degrees is not a conjunction");
 const opposition=result.events.find(e=>e.aspect==="Оппозиция");
 assert.ok(opposition,"the actual opposition at 180 degrees must be found");
 assert.ok(Math.abs(Date.parse(opposition.targetInstant)-(natalMs+0.125*YEAR))<2000);
});

test("finds a real conjunction while the progressed longitude wraps through zero",()=>{
 const natalInstant="2000-01-01T00:00:00.000Z",natalMs=Date.parse(natalInstant);
 const natalPositions={"Солнце":{longitude:0}};
 const positionCalculator=instant=>{
  const ephDays=(instant.getTime()-natalMs)/DAY;
  return {positions:{"Солнце":{longitude:(359+8*ephDays)%360}}};
 };
 const result=findSecondaryProgressionEvents({
  natalInstant,natalPositions,
  startInstant:new Date(natalMs),
  endInstant:new Date(natalMs+0.25*YEAR),
  stepYears:0.25,positionCalculator
 });
 const conjunction=result.events.find(e=>e.aspect==="Соединение");
 assert.ok(conjunction,"the true conjunction across 0/360 must be found");
 assert.ok(Math.abs(Date.parse(conjunction.targetInstant)-(natalMs+0.125*YEAR))<2000);
});
