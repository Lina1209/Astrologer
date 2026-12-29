import test from "node:test";
import assert from "node:assert/strict";
import { calculatePlacidianTemporalHourChart } from "../src/placidian-temporal-hour-adapter.js";
import { renderPlacidianTemporalHourChart } from "../src/placidian-temporal-hour-chart.js";

const chartInput={
 natalInstant:"2000-01-15T06:00:00.000Z",
 positions:{Солнце:{longitude:0,latitude:0},Луна:{longitude:180,latitude:0}},
 geographicLatitude:40,midheaven:0,latitudeMode:"zodiacal"
};

test("derives day/night speculum and cross-horizon pairs from the supplied natal chart",()=>{
 const result=calculatePlacidianTemporalHourChart(chartInput);
 assert.equal(result.pointCount,2);
 assert.equal(result.dayPointCount,1);
 assert.equal(result.nightPointCount,1);
 assert.equal(result.count,2);
 assert.ok(result.directions.every(item=>item.status==="ok"));
 assert.ok(result.directions.every(item=>item.promissorSide!==item.significatorSide));
 assert.ok(result.directions.every(item=>Number.isFinite(item.directionalArcMagnitude)));
 assert.ok(result.directions.every(item=>item.interpretation.rows.length===7));
});

test("renders a separate calculated temporal-hour chart and its numeric interpretation",()=>{
 const result=calculatePlacidianTemporalHourChart(chartInput);
 const html=renderPlacidianTemporalHourChart(result.directions[0]);
 assert.match(html,/Солнце|Луна/);
 assert.match(html,/<svg/);
 assert.match(html,/Горизонт/);
 assert.match(html,/Временной час промиссора/);
 assert.match(html,/Полная величина дуги/);
 assert.match(html,/не определены этим расчётом/);
});

test("honors ecliptic latitude mode and reports missing latitude instead of assuming zero",()=>{
 const result=calculatePlacidianTemporalHourChart({
  ...chartInput,latitudeMode:"ecliptic",
  positions:{Солнце:{longitude:0},Луна:{longitude:180}}
 });
 assert.equal(result.count,0);
 assert.equal(result.unsupportedPoints.length,2);
 assert.ok(result.unsupportedPoints.every(item=>/широта/.test(item.reason)));
});

test("rejects non-Placidus-compatible invalid inputs",()=>{
 assert.throws(()=>calculatePlacidianTemporalHourChart({...chartInput,geographicLatitude:90}),/широта/);
 assert.throws(()=>calculatePlacidianTemporalHourChart({...chartInput,latitudeMode:"bad"}),/Режим широты/);
});
