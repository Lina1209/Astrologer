import test from "node:test";
import assert from "node:assert/strict";
import { calculateGeocentricPositions } from "../src/ephemeris.js";
import { calculateTransitCalendar, refineStationaryTime } from "../src/transit-calendar.js";

test("finds exact transit contacts when natal positions are copied from the interval start", () => {
  const start="2024-04-08T18:00:00.000Z";
  const current=calculateGeocentricPositions(start);
  const natalPositions=Object.fromEntries(Object.entries(current.positions).map(([name,p])=>[name,{longitude:p.longitude}]));
  const result=calculateTransitCalendar({natalPositions,startInstant:start,endInstant:"2024-04-10T18:00:00.000Z"});
  assert.ok(result.events.some(e=>e.transitPlanet==="Солнце"&&e.natalPlanet==="Солнце"&&e.name==="Соединение"));
  assert.ok(result.events.every(e=>Number.isFinite(Date.parse(e.instant))&&e.orb===0));
  assert.ok(result.events.every(e=>e.instant>=result.window.start&&e.instant<=result.window.end));
  assert.ok(result.events.every(e=>["прямое","ретроградное"].includes(e.motion)));
});

test("requires explicit time zones for string date-time inputs", () => {
  const base={natalPositions:{"Солнце":{longitude:10}},startInstant:"2024-01-01T00:00:00Z",endInstant:"2024-01-03T00:00:00Z"};
  assert.throws(()=>calculateTransitCalendar({...base,startInstant:"2024-01-01T00:00:00"}),/часовой пояс/);
  assert.throws(()=>calculateTransitCalendar({...base,endInstant:"2024-01-03T00:00:00"}),/часовой пояс/);
  assert.doesNotThrow(()=>calculateTransitCalendar({...base,startInstant:"2024-01-01T05:00:00+05:00"}));
});

test("validates date ranges, natal data and sampling interval", () => {
  assert.throws(()=>calculateTransitCalendar({natalPositions:{},startInstant:"2024-01-01Z",endInstant:"2024-02-01Z"}),/нет корректных долгот/);
  assert.throws(()=>calculateTransitCalendar({natalPositions:{"Солнце":{longitude:10}},startInstant:"2024-02-01T00:00:00Z",endInstant:"2024-01-01T00:00:00Z"}),/позже начала/);
  assert.throws(()=>calculateTransitCalendar({natalPositions:{"Солнце":{longitude:10}},startInstant:"2024-01-01T00:00:00Z",endInstant:"2024-02-01T00:00:00Z",stepDays:4}),/от 0,25 до 3/);
});

test("rejects every malformed natal coordinate instead of silently dropping it", () => {
  const base={startInstant:"2024-01-01T00:00:00Z",endInstant:"2024-01-03T00:00:00Z"};
  for (const bad of [
    {"Солнце":{longitude:-0.01}}, {"Солнце":{longitude:360}},
    {"Солнце":{longitude:"10"}}, {"Солнце":null},
    {"Солнце":[]}, {"Солнце":{longitude:NaN}}
  ]) {
    assert.throws(()=>calculateTransitCalendar({...base,natalPositions:bad}),/Долгота натального объекта/);
  }
  assert.throws(()=>calculateTransitCalendar({...base,natalPositions:[]}),/в виде объекта/);
});

test("finds repeated exact contacts in a retrograde-capable multi-month interval", () => {
  const natalPositions={"Меркурий":{longitude:20.0}};
  const result=calculateTransitCalendar({
    natalPositions,startInstant:"2024-01-01T00:00:00Z",endInstant:"2024-06-01T00:00:00Z",stepDays:0.5
  });
  const mercury=result.events.filter(e=>e.transitPlanet==="Меркурий"&&e.natalPlanet==="Меркурий"&&e.name==="Соединение");
  assert.equal(mercury.length, 3,
    "Mercury must make three exact conjunction contacts with 20° Aries across its 2024 retrograde loop");
  assert.ok(mercury.every(e=>Math.abs(e.orb)<1e-9));
  assert.deepEqual(mercury.map(e=>e.motion), ["прямое", "ретроградное", "прямое"],
    "chronological order must be direct pass, retrograde return, then direct pass");
  assert.ok(mercury[0].instant < mercury[1].instant && mercury[1].instant < mercury[2].instant,
    "the three exact contacts must be strictly chronological");
  assert.ok(mercury.every(e=>Math.abs(e.transitLongitude-20)<1e-7),
    "each reported contact must match the 20° Aries natal longitude");
});

test("includes exact transit contacts at both inclusive calendar boundaries", () => {
  const start="2024-04-08T18:00:00.000Z";
  const end="2024-04-09T18:00:00.000Z";
  const startSun=calculateGeocentricPositions(start).positions["Солнце"].longitude;
  const endSun=calculateGeocentricPositions(end).positions["Солнце"].longitude;
  const result=calculateTransitCalendar({
    natalPositions:{
      "Контакт начала":{longitude:startSun},
      "Контакт конца":{longitude:endSun}
    },
    startInstant:start,
    endInstant:end,
    stepDays:1
  });
  const atStart=result.events.find(e=>e.transitPlanet==="Солнце"&&e.natalPlanet==="Контакт начала"&&e.name==="Соединение");
  const atEnd=result.events.find(e=>e.transitPlanet==="Солнце"&&e.natalPlanet==="Контакт конца"&&e.name==="Соединение");
  assert.ok(atStart,"an exact contact at the inclusive start must be retained");
  assert.ok(atEnd,"an exact contact at the inclusive end must be retained");
  assert.ok(Math.abs(Date.parse(atStart.instant)-Date.parse(start))<10,
    "the start-boundary contact must retain its exact instant");
  assert.ok(Math.abs(Date.parse(atEnd.instant)-Date.parse(end))<10,
    "the end-boundary contact must retain its exact instant");
});

test("transit calendar rejects malformed custom aspect orbs before scanning",()=>{
  const base={natalPositions:{"Солнце":{longitude:10}},startInstant:"2024-01-01T00:00:00Z",endInstant:"2024-01-03T00:00:00Z"};
  assert.throws(()=>calculateTransitCalendar({...base,customOrbs:null}),/должны быть объектом/);
  assert.throws(()=>calculateTransitCalendar({...base,customOrbs:{"Соединение":-1}}),/от 0° до 180°/);
  assert.throws(()=>calculateTransitCalendar({...base,customOrbs:{"Квинконс":NaN}}),/от 0° до 180°/);
  assert.throws(()=>calculateTransitCalendar({...base,customOrbs:{"Неизвестный":3}}),/Неизвестный аспект/);
});

test("describes the exact object scope without claiming apogee points are excluded", () => {
  const result=calculateTransitCalendar({
    natalPositions:{"Солнце":{longitude:10}},
    startInstant:"2024-01-01T00:00:00Z",
    endInstant:"2024-01-02T00:00:00Z"
  });
  const notes=result.limitations.join(" ");
  assert.match(notes,/средние и истинные узлы/);
  assert.match(notes,/лунного апогея\/перигея/);
  assert.match(notes,/Углы карты и куспиды домов не включены/);
  assert.doesNotMatch(notes,/апогей не включен/i);
});


test("refines an exact opposition on one continuous angular branch", async () => {
  const { refineUnwrappedContact } = await import("../src/transit-calendar.js");
  const root = refineUnwrappedContact({
    longitudeAt: time => (179 + time * 0.2 + 360) % 360,
    longitude0: 179,
    relative0: 179,
    target: 180,
    left: 0,
    right: 10
  });
  assert.ok(Math.abs(root - 5) < 1e-7, `expected exact opposition at t=5, got ${root}`);
});

test("does not turn the signed-angle boundary into a false opposition root", async () => {
  const { refineUnwrappedContact } = await import("../src/transit-calendar.js");
  const root = refineUnwrappedContact({
    longitudeAt: time => (179 + time * 0.2 + 360) % 360,
    longitude0: 179,
    relative0: 179,
    target: 181,
    left: 0,
    right: 10
  });
  assert.ok(Math.abs(root - 10) < 1e-7, `expected branch target at t=10, got ${root}`);
});


test("refines a speed reversal at the stationary point", async () => {
  const { refineStationaryTime } = await import("../src/transit-calendar.js");
  const station = refineStationaryTime({ speedAt: time => 2 * (5 - time), left: 0, right: 10 });
  assert.ok(Math.abs(station - 5) < 1e-7, `expected station at t=5, got ${station}`);
});

test("recognizes an exact aspect touch at a station without a sign crossing", async () => {
  const { refineStationaryTime, stationaryAspectResidual } = await import("../src/transit-calendar.js");
  const longitudeAt = time => 20 - 0.02 * (time - 5) ** 2;
  const speedAt = time => -0.04 * (time - 5);
  const station = refineStationaryTime({ speedAt, left: 0, right: 10 });
  const residual = stationaryAspectResidual(longitudeAt(station), 20);
  assert.ok(residual <= 1e-5, `expected zero residual at station, got ${residual}`);
  assert.ok(longitudeAt(0) < 20 && longitudeAt(10) < 20,
    "both interval endpoints stay on the same side of the exact aspect");
});

test("does not classify a near miss at a station as an exact contact", async () => {
  const { stationaryAspectResidual } = await import("../src/transit-calendar.js");
  assert.ok(stationaryAspectResidual(19.999, 20) > 1e-5);
});


test("finds a real Mercury station touch against its exact Swiss Ephemeris longitude", () => {
  const cache = new Map();
  const positionsAt = time => {
    const key = Math.round(time);
    if (!cache.has(key)) cache.set(key, calculateGeocentricPositions(new Date(key)).positions);
    return cache.get(key);
  };
  const left = Date.parse("2024-08-04T00:00:00Z");
  const right = Date.parse("2024-08-06T00:00:00Z");
  const station = refineStationaryTime({
    speedAt: time => positionsAt(time)["Меркурий"]?.speed,
    left,
    right
  });
  assert.ok(Number.isFinite(station), "Mercury must have a refined station in the control interval");
  const stationLongitude = positionsAt(station)["Меркурий"].longitude;
  const result = calculateTransitCalendar({
    natalPositions: { "Меркурий": { longitude: stationLongitude } },
    startInstant: new Date(station - 12 * 60 * 60 * 1000),
    endInstant: new Date(station + 12 * 60 * 60 * 1000),
    stepDays: 0.25
  });
  const touches = result.events.filter(event =>
    event.transitPlanet === "Меркурий" &&
    event.natalPlanet === "Меркурий" &&
    event.name === "Соединение" &&
    event.motion === "стационарное касание"
  );
  assert.equal(touches.length, 1, "the real station must be emitted once as an exact touch");
  assert.ok(Math.abs(Date.parse(touches[0].instant) - station) < 1000,
    "the reported touch must be within one second of the refined station");
});


test("does not report a real Swiss Ephemeris station near miss as an exact touch", () => {
  const cache = new Map();
  const positionsAt = time => {
    const key = Math.round(time);
    if (!cache.has(key)) cache.set(key, calculateGeocentricPositions(new Date(key)).positions);
    return cache.get(key);
  };
  const left = Date.parse("2024-08-04T00:00:00Z");
  const right = Date.parse("2024-08-06T00:00:00Z");
  const station = refineStationaryTime({
    speedAt: time => positionsAt(time)["Меркурий"]?.speed,
    left,
    right
  });
  assert.ok(Number.isFinite(station), "Mercury must have a refined station in the control interval");
  const stationLongitude = positionsAt(station)["Меркурий"].longitude;
  const before = positionsAt(station - 60_000)["Меркурий"].longitude;
  const after = positionsAt(station + 60_000)["Меркурий"].longitude;
  const curvatureDirection = Math.sign(((before + 360) % 360) + ((after + 360) % 360) - 2 * ((stationLongitude + 360) % 360));
  assert.notEqual(curvatureDirection, 0, "the station must have a measurable local extremum");
  const outsideOffset = curvatureDirection * 0.00002;
  const result = calculateTransitCalendar({
    natalPositions: { "Меркурий": { longitude: (stationLongitude + outsideOffset + 360) % 360 } },
    startInstant: new Date(station - 12 * 60 * 60 * 1000),
    endInstant: new Date(station + 12 * 60 * 60 * 1000),
    stepDays: 0.25
  });
  const falseTouches = result.events.filter(event =>
    event.transitPlanet === "Меркурий" &&
    event.natalPlanet === "Меркурий" &&
    event.name === "Соединение" &&
    event.motion === "стационарное касание"
  );
  assert.equal(falseTouches.length, 0,
    "a real station missing the exact natal longitude by 0.00002° must not be classified as a touch");
});
