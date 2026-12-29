test("natal interpretation keeps interpolated lunar apsides distinct from mean and osculating points",()=>{
 const result=interpretNatalChart({positions:{
  "Лилит (интерполированный естественный апогей)":{longitude:42},
  "Приап (интерполированный лунный перигей)":{longitude:222}
 }});
 assert.equal(result.placements.length,2);
 assert.match(result.placements[0].text,/интерполированный естественный лунный апогей/);
 assert.match(result.placements[1].text,/интерполированный естественный лунный перигей/);
 assert.ok(result.aspects.length===0);
});

import test from "node:test";
import assert from "node:assert/strict";
import { houseOf, interpretNatalChart, interpretSensitivePoints, summarizeChartPatterns, synthesizeNatalChart } from "../src/interpretations.js";

const equalCusps = Array.from({ length: 12 }, (_, i) => i * 30);

test("assigns a longitude to the correct house across the 360-degree boundary", () => {
  assert.equal(houseOf(15, equalCusps), 1);
  assert.equal(houseOf(30, equalCusps), 2);
  assert.equal(houseOf(359, equalCusps), 12);
  assert.equal(houseOf(0, equalCusps), 1);
});

test("does not invent house placements when cusps are missing or invalid", () => {
  assert.equal(houseOf(15, []), null);
  assert.equal(houseOf(15, [0, 30]), null);
  assert.equal(houseOf(Number.NaN, equalCusps), null);
});

test("builds interpretations from actual planetary longitude, house and aspect data", () => {
  const result = interpretNatalChart({
    positions: {
      "Солнце": { longitude: 15 },
      "Луна": { longitude: 125 },
      "Марс": { longitude: 95 }
    },
    cusps: equalCusps,
    aspects: [
      { a: "Солнце", b: "Луна", name: "Трин", orb: 0 },
      { a: "Солнце", b: "Марс", name: "Квадрат", orb: 0 }
    ]
  });
  assert.equal(result.placements.length, 3);
  assert.equal(result.placements[0].sign, "Овен");
  assert.equal(result.placements[0].house, 1);
  assert.match(result.placements[0].text, /самоопределение/);
  assert.equal(result.aspects.length, 2);
  assert.match(result.aspects[0].text, /естественный поток/);
  assert.match(result.note, /не научно подтверждённое/);
});

test("omits unknown house placement rather than assigning a fabricated house", () => {
  const result = interpretNatalChart({
    positions: { "Солнце": { longitude: 15 } },
    cusps: []
  });
  assert.equal(result.placements[0].house, null);
  assert.match(result.placements[0].text, /по домам не трактуется/);
});

test("interprets mean lunar nodes as symbolic points without claiming destiny", () => {
  const result = interpretNatalChart({
    positions: { "Северный узел": { longitude: 15 }, "Южный узел": { longitude: 195 } },
    cusps: equalCusps
  });
  assert.equal(result.placements.length, 2);
  assert.match(result.placements[0].text, /вектор развития/);
  assert.match(result.placements[1].text, /привычные стратегии/);
});

test("interprets Vertex and Part of Fortune without predictive certainty", () => {
  const result = interpretSensitivePoints({
    vertex: 125,
    partOfFortune: 250,
    cusps: equalCusps,
    sect: "night"
  });
  assert.equal(result.length, 2);
  assert.equal(result[0].point, "Vertex");
  assert.match(result[0].text, /не означает предопределённость/);
  assert.equal(result[1].point, "Парс Фортуны");
  assert.match(result[1].text, /Ночная карта/);
});

test("interprets mean and osculating lunar apogees and true nodes distinctly", () => {
  const result = interpretNatalChart({
    positions: {
      "Истинный Северный узел": { longitude: 15 },
      "Истинный Южный узел": { longitude: 195 },
      "Лилит (средний апогей)": { longitude: 125 },
      "Лилит (истинный апогей)": { longitude: 250 }
    },
    cusps: equalCusps
  });
  assert.equal(result.placements.length, 4);
  assert.match(result.placements[0].text, /изменчивый символический вектор/);
  assert.match(result.placements[2].text, /средний лунный апогей/);
  assert.match(result.placements[3].text, /осциллирующая точка лунного апогея/);
});

test("interprets hypothetical Selena h56 without equating it to lunar perigee", () => {
  const result = interpretNatalChart({
    positions: { "Селена (гипотетическая h56)": { longitude: 125 } },
    cusps: equalCusps
  });
  assert.equal(result.placements.length, 1);
  assert.match(result.placements[0].text, /гипотетическая точка/);
  assert.match(result.placements[0].text, /не физическое небесное тело/);
});


test("summarizes element and modality distribution for the ten main planets only", () => {
  const result = summarizeChartPatterns({
    "Солнце": { longitude: 0 },       // Aries: Fire, cardinal
    "Луна": { longitude: 30 },        // Taurus: Earth, fixed
    "Меркурий": { longitude: 60 },    // Gemini: Air, mutable
    "Венера": { longitude: 90 },      // Cancer: Water, cardinal
    "Марс": { longitude: 120 },       // Leo: Fire, fixed
    "Юпитер": { longitude: 150 },     // Virgo: Earth, mutable
    "Сатурн": { longitude: 180 },     // Libra: Air, cardinal
    "Уран": { longitude: 210 },       // Scorpio: Water, fixed
    "Нептун": { longitude: 240 },     // Sagittarius: Fire, mutable
    "Плутон": { longitude: 270 },     // Capricorn: Earth, cardinal
    "Северный узел": { longitude: 0 },
    "Лилит (средний апогей)": { longitude: 0 }
  }, equalCusps);
  assert.equal(result.count, 10);
  assert.deepEqual(result.elements, { "Огонь": 3, "Земля": 3, "Воздух": 2, "Вода": 2 });
  assert.deepEqual(result.modalities, { "Кардинальный": 4, "Фиксированный": 3, "Мутабельный": 3 });
  assert.deepEqual(result.leadingElements, ["Огонь", "Земля"]);
  assert.deepEqual(result.emphasizedHouses, [ "1", "2", "3", "4", "5", "6", "7", "8", "9", "10" ]);
  assert.match(result.note, /не является измерением личности/);
});

test("does not claim emphasized houses when valid planet positions have no house cusps", () => {
  const result = summarizeChartPatterns({
    "Солнце": { longitude: 15 },
    "Луна": { longitude: 125 }
  }, []);
  assert.equal(result.count, 2);
  assert.deepEqual(result.emphasizedHouses, []);
  assert.deepEqual(result.houses, Object.fromEntries(Array.from({ length: 12 }, (_, i) => [String(i + 1), 0])));
});

test("does not fabricate chart pattern counts for missing or invalid positions", () => {
  const result = summarizeChartPatterns({ "Солнце": { longitude: Number.NaN } }, []);
  assert.equal(result.count, 0);
  assert.deepEqual(result.leadingElements, []);
  assert.deepEqual(result.leadingModalities, []);
  assert.deepEqual(result.emphasizedHouses, []);
});

test("builds a cautious chart-level synthesis from counted placements and supported aspects",()=>{
 const result=synthesizeNatalChart({positions:{"Солнце":{longitude:0},"Луна":{longitude:120},"Меркурий":{longitude:30},"Венера":{longitude:150},"Марс":{longitude:60},"Юпитер":{longitude:120},"Сатурн":{longitude:90},"Уран":{longitude:210},"Нептун":{longitude:240},"Плутон":{longitude:270}},cusps:equalCusps,aspects:[{a:"Солнце",b:"Марс",name:"Квадрат",orb:1.2},{a:"Луна",b:"Венера",name:"Трин",orb:2.1},{a:"Меркурий",b:"Юпитер",name:"Оппозиция",orb:0.8},{a:"Сатурн",b:"Плутон",name:"Соединение",orb:3},{a:"Солнце",b:"Неизвестная точка",name:"Квадрат",orb:0}]});
 assert.equal(result.sections.length,4);assert.equal(result.counts.supportedAspects,4);assert.equal(result.counts.tense,2);assert.equal(result.counts.flowing,1);assert.equal(result.counts.conjunctions,1);
 assert.match(result.sections[0].text,/Чаще других представлена стихия/);assert.match(result.sections[3].text,/напряжённые связи/);assert.match(result.note,/не является психологической диагностикой/);
});
test("does not fabricate synthesis for incomplete chart data",()=>{
 const result=synthesizeNatalChart({positions:{},cusps:[],aspects:[]});assert.equal(result.sections.length,4);
 assert.match(result.sections[0].text,/Недостаточно валидных положений/);assert.match(result.sections[2].text,/не переданы/);assert.match(result.sections[3].text,/не делается/);assert.equal(result.counts.supportedAspects,0);
});


test("interprets Chiron and the four main asteroids as distinct symbolic factors",()=>{
 const names=["Хирон","Фол","Церера","Паллада","Юнона","Веста"];
 const positions=Object.fromEntries(names.map((name,index)=>[name,{longitude:15+index*30}]));
 const result=interpretNatalChart({positions,cusps:equalCusps});
 assert.equal(result.placements.length,names.length);
 for(const item of result.placements){
  assert.ok(item.text.length>60,item.planet);
  assert.ok(item.theme.length>5,item.planet);
 }
});
