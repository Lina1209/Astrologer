import test from "node:test";
import assert from "node:assert/strict";
import { calculateSynastry } from "../src/synastry.js";

const cusps=Array.from({length:12},(_,i)=>i*30);
const chartA={
  "Солнце":{longitude:15},
  "Луна":{longitude:120},
  "Венера":{longitude:61}
};
const chartB={
  "Солнце":{longitude:16},
  "Марс":{longitude:105},
  "Венера":{longitude:181}
};

test("calculates inter-chart aspects and sorts them by orb",()=>{
  const result=calculateSynastry({personA:chartA,personB:chartB,cuspsA:cusps,cuspsB:cusps});
  assert.ok(result.interAspects.length>0);
  assert.ok(result.interAspects.some(a=>a.planetA==="Солнце"&&a.planetB==="Солнце"&&a.name==="Соединение"&&a.orb===1));
  assert.ok(result.interAspects.every((a,i,arr)=>i===0||arr[i-1].orb<=a.orb));
});

test("maps each person's planets into the other person's houses",()=>{
  const result=calculateSynastry({personA:chartA,personB:chartB,cuspsA:cusps,cuspsB:cusps});
  assert.equal(result.aInB.find(x=>x.planet==="Солнце").house,1);
  assert.equal(result.bInA.find(x=>x.planet==="Солнце").house,1);
  assert.equal(result.aInB[0].from,"A");
  assert.equal(result.bInA[0].to,"A");
});

test("does not fabricate houses or accept empty charts",()=>{
  const result=calculateSynastry({personA:chartA,personB:chartB});
  assert.ok(result.aInB.every(x=>x.house===null));
  assert.throws(()=>calculateSynastry({personA:{},personB:chartB}),/нет корректных долгот/);
  assert.throws(()=>calculateSynastry({personA:chartA}),/карта: B/);
});

test("synastry preserves the distinct hypothetical Selena h56 point", () => {
  const personA = { "Селена (гипотетическая h56)": { longitude: 10 } };
  const personB = { "Селена (гипотетическая h56)": { longitude: 12 } };
  const result = calculateSynastry({ personA, personB });
  assert.ok(result.aInB.some(item => item.planet === "Селена (гипотетическая h56)"));
  assert.ok(result.bInA.some(item => item.planet === "Селена (гипотетическая h56)"));
});
