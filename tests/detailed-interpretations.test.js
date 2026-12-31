import test from "node:test";
import assert from "node:assert/strict";
import {
  interpretDetailedPlacements, interpretDetailedAspects, interpretDetailedAngles, interpretHouseCusps, interpretHouseRulers, interpretDispositorChains, interpretTraditionalReceptions,
  interpretSynastryDetails, interpretTransitDetails, interpretTraditionalDignities, interpretChartRuler, synthesizeTraditionalChart, interpretProgressionAspects, interpretMeridianDirections, interpretHorizonAngleDirections, detectAspectConfigurations, interpretAspectConfigurationContext,
  DETAILED_INTERPRETATION_COVERAGE
} from "../src/detailed-interpretations.js";

const cusps=Array.from({length:12},(_,i)=>i*30);

test("detailed coverage includes all twelve signs, twelve houses, supported planets and major aspects",()=>{
 assert.equal(DETAILED_INTERPRETATION_COVERAGE.signs.length,12);
 assert.equal(DETAILED_INTERPRETATION_COVERAGE.houses,12);
 assert.ok(DETAILED_INTERPRETATION_COVERAGE.planets.includes("Селена (гипотетическая h56)"));
 assert.deepEqual(DETAILED_INTERPRETATION_COVERAGE.aspects,["Соединение","Секстиль","Квадрат","Трин","Квинконс","Оппозиция"]);
});

test("placement interpretation combines actual planet, sign, house and retrograde state",()=>{
 const result=interpretDetailedPlacements({positions:{
  "Солнце":{longitude:15,retrograde:false},
  "Меркурий":{longitude:75,retrograde:true},
  "Селена (гипотетическая h56)":{longitude:345}
 },cusps});
 assert.equal(result.length,3);
 assert.match(result[0].text,/В знаке Овен/);
 assert.match(result[0].text,/В 1-м доме/);
 assert.match(result[1].text,/ретроградный/);
 assert.match(result[2].text,/не физическое тело/);
});

test("interpolated lunar apogee and Priapus have distinct, method-specific readings",()=> {
 const result=interpretDetailedPlacements({positions:{
  "Лилит (интерполированный естественный апогей)":{longitude:42},
  "Приап (интерполированный лунный перигей)":{longitude:222}
 },cusps:[]});
 assert.equal(result.length,2);
 assert.match(result[0].text,/интерполированный естественный лунный апогей/);
 assert.match(result[0].text,/не совпадающая с осциллирующим апогеем/);
 assert.match(result[1].text,/интерполированный естественный лунный перигей/);
 assert.match(result[1].text,/не считать его средним перигеем/);
});

test("placement interpretation does not invent a house when cusps are absent",()=>{
 const [item]=interpretDetailedPlacements({positions:{"Луна":{longitude:42}},cusps:[]});
 assert.equal(item.house,null);
 assert.match(item.text,/Дом не указан/);
});

test("aspect interpretation is specific to the actual pair, exact orb and aspect",()=>{
 const [item]=interpretDetailedAspects([{a:"Венера",b:"Сатурн",name:"Квадрат",orb:0.4}]);
 assert.match(item.text,/Венера/);
 assert.match(item.text,/Сатурн/);
 assert.match(item.text,/очень точный/);
 assert.match(item.text,/границы|напряжение|навык/);
});
test("aspect interpretation distinguishes applying, separating, exact and unknown motion phases",()=>{
 const [applying]=interpretDetailedAspects([{a:"Марс",b:"Солнце",name:"Квадрат",orb:0.8,motion:"Сходящийся",orbChangeDegPerDay:-0.12}]);
 const [separating]=interpretDetailedAspects([{a:"Марс",b:"Солнце",name:"Квадрат",orb:0.8,motion:"Расходящийся",orbChangeDegPerDay:0.12}]);
 const [exact]=interpretDetailedAspects([{a:"Марс",b:"Солнце",name:"Квадрат",orb:0,motion:"Расходящийся",orbChangeDegPerDay:0}]);
 const [unknown]=interpretDetailedAspects([{a:"Марс",b:"Солнце",name:"Квадрат",orb:0.8,motion:"Скорость не указана",applying:null}]);
 assert.match(applying.text,/сходящийся/);
 assert.match(applying.text,/уменьшения/);
 assert.match(separating.text,/расходящийся/);
 assert.match(separating.text,/увеличения/);
 assert.match(exact.text,/точном геометрическом контакте/);
 assert.match(unknown.text,/Фаза не определена/);
});

test("natal aspect context relates both actual positions to sign, house, dignity and chart ruler",()=>{
 const positions={"Марс":{longitude:95},"Солнце":{longitude:15},"Венера":{longitude:45}};
 const [item]=interpretDetailedAspects([{a:"Марс",b:"Солнце",name:"Квадрат",orb:1}], "Натальный аспект", {positions,cusps,ascendant:15,sect:"day"});
 assert.match(item.chartContext,/Марс: Рак · 4-й дом/);
 assert.match(item.chartContext,/Солнце: Овен · 1-й дом/);
 assert.match(item.chartContext,/управитель Ascendant \(Марс\)/);
 assert.match(item.text,/Контекст карты/);
});

test("aspect chart context reports missing positions and never invents a house or chart ruler",()=>{
 const [item]=interpretDetailedAspects([{a:"Венера",b:"Сатурн",name:"Трин",orb:2}], "Натальный аспект", {positions:{"Венера":{longitude:45}}});
 assert.match(item.chartContext,/Сатурн: положение отсутствует/);
 assert.match(item.chartContext,/дом не определён/);
 assert.match(item.chartContext,/Ascendant не передан/);
});

test("synastry aspect context keeps same-named planets in separate charts",()=>{
 const result=interpretSynastryDetails({
  interAspects:[{planetA:"Марс",planetB:"Марс",name:"Трин",orb:1.2}],
  positionsA:{"Марс":{longitude:15}},positionsB:{"Марс":{longitude:95}},
  cuspsA:cusps,cuspsB:cusps,ascendantA:15,ascendantB:95
 });
 assert.match(result.aspects[0].chartContext,/карта A — Марс: Овен · 1-й дом/);
 assert.match(result.aspects[0].chartContext,/карта B — Марс: Рак · 4-й дом/);
 assert.match(result.aspects[0].chartContext,/Управитель Ascendant карты A — Марс/);
 assert.match(result.aspects[0].chartContext,/Управитель Ascendant карты B — Луна/);
});
test("synastry interpretation includes cross-chart aspects and both house overlays",()=>{
 const result=interpretSynastryDetails({
  interAspects:[{planetA:"Венера",planetB:"Марс",name:"Трин",orb:1.2}],
  aInB:[{planet:"Солнце",house:7,longitude:10}],
  bInA:[{planet:"Луна",house:4,longitude:100}]
 });
 assert.equal(result.aspects.length,1);
 assert.equal(result.aInB.length,1);
 assert.equal(result.bInA.length,1);
 assert.match(result.aInB[0].text,/7-й дом карты B/);
 assert.match(result.bInA[0].text,/4-й дом карты A/);
 assert.match(result.note,/не вычисляет вероятность брака/);
});

test("transit interpretation adds separate transit and natal sign/house context without mixing same-named planets",()=>{
 const result=interpretTransitDetails({
  positions:{"Марс":{longitude:95,house:4}},
  natalPositions:{"Марс":{longitude:15},"Солнце":{longitude:45}},
  cusps,ascendant:15,sect:"day",
  aspects:[{transitPlanet:"Марс",natalPlanet:"Солнце",name:"Квадрат",orb:0.8,exactAngle:90,motion:"сходящийся"}]
 });
 assert.match(result.aspects[0].chartContext,/транзитная Марс: Рак · 4-й дом/);
 assert.match(result.aspects[0].chartContext,/натальная Солнце: Телец · 2-й дом/);
 assert.match(result.aspects[0].chartContext,/Управитель Ascendant — Марс/);
 assert.match(result.aspects[0].text,/Контекст не меняет рассчитанные угол и орбис/);
});
test("transit interpretation distinguishes the transiting and natal planets and motion phase",()=>{
 const result=interpretTransitDetails({
  positions:{"Марс":{longitude:15,house:1,retrograde:false}},
  aspects:[{transitPlanet:"Марс",natalPlanet:"Солнце",name:"Квадрат",orb:0.8,exactAngle:90,motion:"сходящийся"}]
 });
 assert.equal(result.placements.length,1);
 assert.match(result.aspects[0].text,/Транзитная Марс/);
 assert.match(result.aspects[0].text,/сходится к точному аспекту/);
 assert.match(result.aspects[0].text,/90.00°/);
});

test("angle and cusp interpretations explain each supplied calculated value",()=>{
 const angles=interpretDetailedAngles({ascendant:15,descendant:195,midheaven:105,imumCoeli:285});
 const houses=interpretHouseCusps(cusps);
 assert.equal(angles.length,4);
 assert.equal(houses.length,12);
 assert.match(angles[0].text,/Ascendant/);
 assert.match(angles[2].text,/общественная роль/);
 assert.match(houses[0].text,/1-й дом/);
 assert.match(houses[11].text,/12-й дом/);
 assert.deepEqual(interpretHouseCusps([]),[]);
});

test("traditional dignity and chart ruler explanations are traceable to the selected traditional scheme",()=>{
 const dignities=interpretTraditionalDignities({sect:"night",positions:{
  "Солнце":{longitude:125},"Луна":{longitude:45},"Венера":{longitude:165},"Сатурн":{longitude:105}
 }});
 assert.equal(dignities.length,4);
 const mercury=interpretTraditionalDignities({positions:{"Меркурий":{longitude:165}}})[0];
 assert.equal(mercury.state,"обитель и экзальтация");
 assert.equal(dignities[0].state,"обитель");
 assert.equal(dignities[1].state,"экзальтация");
 const moon=interpretTraditionalDignities({sect:"night",positions:{"Луна":{longitude:45}}})[0];
 assert.ok(moon.modifiers.some(x=>x.includes("ночного триплицитета")));
 assert.ok(moon.modifiers.some(x=>x.includes("декана")));
 assert.match(dignities[2].text,/падение/);
 assert.ok(dignities[2].modifiers.includes("управитель египетского терма"));
 assert.ok(dignities[2].modifiers.includes("управитель декана в халдейском порядке"));
 const ruler=interpretChartRuler({ascendant:15,positions:{"Марс":{longitude:95}},cusps});
 assert.equal(ruler.ruler,"Марс");
 assert.equal(ruler.house,4);
 assert.match(ruler.text,/управитель карты/i);
});

test("secondary progression aspects identify the progressed and natal factors",()=>{
 const [item]=interpretProgressionAspects([{progressedPlanet:"Венера",natalPlanet:"Сатурн",name:"Оппозиция",orb:1.1}]);
 assert.match(item.heading,/Венера — Оппозиция — Сатурн/);
 assert.match(item.text,/Прогрессивная связь/);
});

test("meridian direction interpretation reports only supplied promissor, significator, arc and key age",()=>{
 const [item]=interpretMeridianDirections([{promissor:"Солнце",significator:"MC",arc:12.5,ageYears:12.3,motion:"direct",date:"1982-12-01"}]);
 assert.match(item.text,/Солнце/);
 assert.match(item.text,/MC/);
 assert.match(item.text,/12.50°/);
 assert.match(item.text,/полной системе первичных дирекций плацидуса/i);
});

test("detects major aspect configurations independent of planet ordering",()=>{
 const t=detectAspectConfigurations([
  {a:"Солнце",b:"Луна",name:"Оппозиция"},
  {a:"Солнце",b:"Марс",name:"Квадрат"},
  {a:"Луна",b:"Марс",name:"Квадрат"}
 ]);
 assert.equal(t[0].type,"Тау-квадрат");
 const trine=detectAspectConfigurations([
  {a:"Солнце",b:"Луна",name:"Трин"},
  {a:"Солнце",b:"Венера",name:"Трин"},
  {a:"Луна",b:"Венера",name:"Трин"}
 ]);
 assert.equal(trine[0].type,"Большой трин");
 const yod=detectAspectConfigurations([
  {a:"Солнце",b:"Луна",name:"Квинконс"},
  {a:"Солнце",b:"Венера",name:"Квинконс"},
  {a:"Луна",b:"Венера",name:"Секстиль"}
 ]);
 assert.equal(yod[0].type,"Йод");
});

test("house rulers trace each cusp sign to the ruler's calculated placement",()=>{
 const positions={"Марс":{longitude:95},"Венера":{longitude:45},"Меркурий":{longitude:75},"Луна":{longitude:105},"Солнце":{longitude:135},"Юпитер":{longitude:255},"Сатурн":{longitude:285}};
 const result=interpretHouseRulers({cusps,positions});
 assert.equal(result.length,12);
 assert.equal(result[0].ruler,"Марс");
 assert.equal(result[0].rulerHouse,4);
 assert.match(result[0].text,/управитель дома — Марс/);
 assert.deepEqual(interpretHouseRulers({cusps:[],positions}),[]);
});


test("detailed placements explain Chiron Pholus and the four main asteroids",()=>{
 const names=["Хирон","Фол","Церера","Паллада","Юнона","Веста"];
 const positions=Object.fromEntries(names.map((name,index)=>[name,{longitude:15+index*30,speed:0.1,retrograde:false}]));
 const result=interpretDetailedPlacements({positions,cusps});
 assert.equal(result.length,names.length);
 for(const item of result){
  assert.ok(item.text.length>100,item.planet);
  assert.ok(item.planetMeaning.length>10,item.planet);
 }
});


test("builds traditional seven-planet dispositor chains and detects domicile mutual reception",()=>{
 const positions={
  "Солнце":{longitude:15},      // Sun in Aries, disposed by Mars
  "Марс":{longitude:45},        // Mars in Taurus, disposed by Venus
  "Венера":{longitude:5},       // Venus in Aries: no mutual reception with Mars
  "Луна":{longitude:95},        // Moon in Cancer, own domicile
  "Меркурий":{longitude:185},   // Mercury in Libra, disposed by Venus
  "Юпитер":{longitude:215},     // Jupiter in Scorpio, disposed by Mars
  "Сатурн":{longitude:275}      // Saturn in Capricorn, own domicile
 };
 const result=interpretDispositorChains({positions});
 const sun=result.chains.find(x=>x.origin==="Солнце");
 const moon=result.chains.find(x=>x.origin==="Луна");
 assert.deepEqual(sun.path.slice(0,3).map(x=>x.planet),["Солнце","Марс","Венера"]);
 assert.equal(moon.status,"domicile");
 assert.ok(result.chains.some(x=>x.status==="cycle"));
 assert.equal(result.receptions.length,1);
 assert.equal(result.receptions[0].type,"взаимная рецепция по обители");
 assert.match(result.note,/семь традиционных управителей/);
});

test("detects a mutual domicile reception without claiming it from modern rulership",()=>{
 const result=interpretDispositorChains({positions:{
  "Венера":{longitude:15}, // Aries, ruled by Mars
  "Марс":{longitude:45}    // Taurus, ruled by Venus
 }});
 assert.equal(result.receptions.length,1);
 assert.equal(result.receptions[0].type,"взаимная рецепция по обители");
 assert.deepEqual(result.receptions[0].a,"Венера");
 assert.deepEqual(result.receptions[0].b,"Марс");
});


test("exaltation receptions are directed and mutual reception is detected",()=>{
 const result=interpretTraditionalReceptions({positions:{
  "Марс":{longitude:95},   // Mars in Cancer: Jupiter's exaltation
  "Юпитер":{longitude:275} // Jupiter in Capricorn: Mars's exaltation
 }});
 const jupiterReceivesMars=result.receptions.find(x=>x.host==="Юпитер"&&x.guest==="Марс");
 const marsReceivesJupiter=result.receptions.find(x=>x.host==="Марс"&&x.guest==="Юпитер");
 assert.ok(jupiterReceivesMars?.dignities.includes("экзальтация"));
 assert.ok(marsReceivesJupiter?.dignities.includes("экзальтация"));
 assert.ok(result.mutual.some(x=>x.a==="Марс"&&x.b==="Юпитер"));
 assert.match(result.note,/Аспект между планетами не подразумевается/);
});

test("reception triplicity is sect-aware and absent when sect is unknown",()=>{
 const positions={"Солнце":{longitude:15},"Юпитер":{longitude:15}};
 const day=interpretTraditionalReceptions({positions,sect:"day"});
 const unknown=interpretTraditionalReceptions({positions});
 assert.ok(day.receptions.some(x=>x.host==="Солнце"&&x.guest==="Юпитер"&&x.dignities.includes("дневной триплицитет")));
 assert.ok(!unknown.receptions.some(x=>x.host==="Солнце"&&x.guest==="Юпитер"&&x.dignities.includes("дневной триплицитет")));
});

test("house ruler interpretation includes the ruler's own dispositor chain",()=>{
 const positions={
  "Марс":{longitude:45},      // Taurus -> Venus
  "Венера":{longitude:75},    // Gemini -> Mercury
  "Меркурий":{longitude:105}, // Cancer -> Moon
  "Луна":{longitude:105}      // Cancer, own domicile
 };
 const result=interpretHouseRulers({cusps,positions});
 assert.deepEqual(result[0].dispositorChain.map(x=>x.planet),["Марс","Венера","Меркурий","Луна"]);
 assert.equal(result[0].dispositorStatus,"domicile");
 assert.match(result[0].text,/Цепочка диспозиторов управителя/);
});

test("integrated synthesis connects ruler, dignity, reception, dispositors, aspects and house rulers",()=>{
 const positions={"Солнце":{longitude:15},"Луна":{longitude:95},"Меркурий":{longitude:185},"Венера":{longitude:45},"Марс":{longitude:95},"Юпитер":{longitude:275},"Сатурн":{longitude:285}};
 const result=synthesizeTraditionalChart({ascendant:15,positions,cusps,aspects:[{a:"Марс",b:"Солнце",name:"Квадрат",orb:1.25,motion:"Сходящийся"}],sect:"day"});
 assert.equal(result.sections.length,5);
 assert.equal(result.coverage.hasAscendant,true);
 assert.match(result.sections[0].text,/Управитель карты/);
 assert.match(result.sections[0].text,/Квадрат с Солнце/);
 assert.match(result.sections[2].text,/рецепций/);
 assert.match(result.sections[3].text,/Определены управители 12 домов/);
 assert.ok(Object.isFrozen(result));
});
test("integrated synthesis reports missing data explicitly",()=>{
 const result=synthesizeTraditionalChart({});
 assert.equal(result.coverage.hasAscendant,false);
 assert.equal(result.coverage.dignityPlanets,0);
 assert.equal(result.coverage.houseRulers,0);
 assert.match(result.sections[0].text,/Асцендент не передан/);
 assert.match(result.sections[3].text,/не переданы/);
});

test("aspect configuration context identifies the apex and relates participants to houses and chart ruler",()=>{
 const positions={"Солнце":{longitude:15},"Луна":{longitude:95},"Марс":{longitude:185},"Венера":{longitude:45},"Меркурий":{longitude:75},"Юпитер":{longitude:255},"Сатурн":{longitude:285}};
 const aspects=[{a:"Солнце",b:"Луна",name:"Оппозиция"},{a:"Солнце",b:"Марс",name:"Квадрат"},{a:"Луна",b:"Марс",name:"Квадрат"}];
 const result=interpretAspectConfigurationContext({aspects,positions,cusps,ascendant:15,sect:"day"});
 assert.equal(result.length,1);
 assert.equal(result[0].type,"Тау-квадрат");
 assert.equal(result[0].apex,"Марс");
 assert.deepEqual([...result[0].base].sort(),["Солнце","Луна"].sort());
 assert.equal(result[0].rulerInvolved,true);
 assert.match(result[0].context,/управитель Ascendant/);
 assert.equal(result[0].planetDetails.length,3);
});
test("aspect context does not invent missing positions or configurations",()=>{
 const result=interpretAspectConfigurationContext({aspects:[{a:"Солнце",b:"Луна",name:"Оппозиция"},{a:"Солнце",b:"Марс",name:"Квадрат"},{a:"Луна",b:"Марс",name:"Квадрат"}],positions:{}});
 assert.equal(result.length,1);
 assert.ok(result[0].planetDetails.every(x=>x.includes("отсутствует")));
 assert.equal(result[0].rulerInvolved,false);
 assert.deepEqual(interpretAspectConfigurationContext({}),[]);
});

test("OA/OD readings explain the exact calculated promissor-angle pair and its geometry",()=>{
 const [item]=interpretHorizonAngleDirections([{
  promissor:"Марс",significator:"ASC",coordinate:"OA",rightAscension:123.456,
  declination:18.25,ascensionalDifference:12.5,obliqueCoordinate:110.956,
  natalAngleCoordinate:95.25,arc:15.706,motion:"Прямая",arcBoundary:null,
  arcSignAmbiguous:false,ageYears:15.706,date:"2015-09-18T00:00:00.000Z",key:"Ptolemy"
 }]);
 assert.equal(item.heading,"Марс → ASC · OA");
 assert.match(item.text,/косое восхождение \(OA\)/);
 assert.match(item.text,/123\.46°/);
 assert.match(item.text,/15\.71°/);
 assert.match(item.text,/2015-09-18/);
 assert.match(item.text,/Асцендент/);
 assert.match(item.text,/не является полной системой/);
});
test("OA/OD readings explicitly preserve the ambiguous 180-degree boundary",()=>{
 const [item]=interpretHorizonAngleDirections([{
  promissor:"Луна",significator:"DSC",coordinate:"OD",rightAscension:20,
  declination:-10,ascensionalDifference:-8,obliqueCoordinate:12,
  natalAngleCoordinate:192,arc:-180,motion:"Прямая/обратная",
  arcBoundary:"half-circle",arcSignAmbiguous:true,ageYears:180,
  date:"2180-01-01T00:00:00.000Z",key:"Ptolemy"
 }]);
 assert.match(item.text,/границе 180°/);
 assert.match(item.text,/знак направления неоднозначен/);
 assert.match(item.text,/Десцендент/);
});

test("OA/OD reading identifies a chart angle when it is the promissor",()=>{
 const [item]=interpretHorizonAngleDirections([{
  promissor:"MC",promissorSource:"angle",significator:"ASC",coordinate:"OA",
  rightAscension:180,declination:0,ascensionalDifference:0,
  obliqueCoordinate:180,natalAngleCoordinate:270,arc:-90,motion:"Обратная",
  arcBoundary:null,arcSignAmbiguous:false,ageYears:90,
  date:"2090-01-01T00:00:00.000Z",key:"Ptolemy"
 }]);
 assert.match(item.text,/MC \(натальный угол/);
});


test("current house-system cusps override stale cached planet house numbers",()=>{
 const result=interpretDetailedPlacements({
  positions:{"Солнце":{longitude:15,house:12}},
  cusps
 });
 assert.equal(result[0].house,1);
 assert.match(result[0].text,/В 1-м доме/);
 assert.ok(result[0].houseMeaning);
});

test("cached house numbers are only a fallback when no current cusps are available",()=>{
 const [item]=interpretDetailedPlacements({
  positions:{"Солнце":{longitude:15,house:12}},
  cusps:[]
 });
 assert.equal(item.house,12);
 assert.match(item.text,/В 12-м доме/);
});

test("exact transit event interpretation keeps transit and natal chart contexts separate",()=>{
 const transitPositions={"Солнце":{longitude:15},"Меркурий":{longitude:75}};
 const natalPositions={"Солнце":{longitude:195},"Меркурий":{longitude:255}};
 const result=interpretTransitDetails({
  positions:transitPositions,
  natalPositions,
  aspects:[{a:"Солнце",b:"Солнце",transitPlanet:"Солнце",natalPlanet:"Солнце",name:"Оппозиция",orb:0,exactAngle:180,motion:"ретроградное"}],
  transitCusps:cusps,
  natalCusps:cusps,
  ascendant:15,
  sect:"day"
 });
 const [reading]=result.aspects;
 assert.match(reading.text,/точном геометрическом контакте/);
 assert.match(reading.text,/характеристика движения, а не фаза сходящегося/);
 assert.match(reading.text,/транзитная Солнце: Овен/);
 assert.match(reading.text,/натальная Солнце: Весы/);
 assert.match(reading.text,/ретроградное/);
});
