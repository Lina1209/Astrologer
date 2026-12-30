import test from "node:test";
import assert from "node:assert/strict";
import { parseGermesReferenceJSON, validateGermesReference } from "../src/germes-reference-import.js";
function fixture(){return {
 schemaVersion:1,
 reference:{software:"GERMES",version:"2.43",sourceFile:"SYNTHETIC_TEST_FIXTURE_NOT_A_GERMES_EXPORT.json",capturedAt:"2026-12-29T00:00:00Z",notes:"SYNTHETIC TEST DATA ONLY; not measured in GERMES 2.43; importer schema test only."},
 settings:{dateLocal:"2000-01-01",timeLocal:"12:00:00",timeZone:"Europe/Zurich",utcOffset:"+01:00",daylightSaving:false,latitudeDeg:47.38,longitudeDeg:8.55,zodiac:"tropical",ayanamsha:null,center:"geocentric",houseSystem:"P",nodeType:"true",apogeeType:"mean",deltaTSource:"GERMES"},
 epochs:{jdUT:2451545,jdTT:2451545.0007},
 positions:{Sun:{longitudeDeg:280.3689,latitudeDeg:0,longitudeSpeedDegPerDay:1.019}},
 angles:{ascendantDeg:36.8,midheavenDeg:279.6,vertexDeg:0,armcDeg:280,houseCuspsDeg:Array(12).fill(0)}
};}
test("accepts a synthetic schema fixture for importer validation only (not an accuracy reference)",()=>{const p=parseGermesReferenceJSON(JSON.stringify(fixture()));assert.equal(p.provenance.version,"2.43");assert.match(p.provenance.sourceFile,/SYNTHETIC_TEST_FIXTURE/);assert.ok(p.populatedValues>0);assert.equal(p.missingValues,0);});
test("deep-freezes imported nested reference data", () => {
 const parsed=parseGermesReferenceJSON(JSON.stringify(fixture()));
 assert.equal(Object.isFrozen(parsed.document),true);
 assert.equal(Object.isFrozen(parsed.document.positions),true);
 assert.equal(Object.isFrozen(parsed.document.positions.Sun),true);
 assert.throws(()=>{parsed.document.positions.Sun.longitudeDeg=0;},TypeError);
});
test("rejects blank template",()=>{const d=fixture();d.positions.Sun={longitudeDeg:null,latitudeDeg:null,longitudeSpeedDegPerDay:null};d.angles={ascendantDeg:null,midheavenDeg:null,vertexDeg:null,armcDeg:null,houseCuspsDeg:Array(12).fill(null)};assert.throws(()=>parseGermesReferenceJSON(JSON.stringify(d)),/пустой шаблон/);});
test("rejects wrong version and missing provenance",()=>{const d=fixture();d.reference.version="2.42";d.reference.sourceFile="";const r=validateGermesReference(d);assert.equal(r.valid,false);assert.ok(r.errors.some(e=>e.includes("GERMES 2.43")));assert.ok(r.errors.some(e=>e.includes("исходный файл")));});
test("rejects out-of-range coordinates and angles",()=>{const d=fixture();d.settings.latitudeDeg=95;d.angles.ascendantDeg=360;assert.equal(validateGermesReference(d).valid,false);});
test("rejects invalid JSON",()=>{assert.throws(()=>parseGermesReferenceJSON(""),/пуст/);assert.throws(()=>parseGermesReferenceJSON("{bad"),/JSON/);});
test("rejects malformed body and cusp data",()=>{const d=fixture();delete d.positions.Sun.longitudeDeg;d.angles.houseCuspsDeg=[1,2,3];const r=validateGermesReference(d);assert.equal(r.valid,false);assert.ok(r.errors.some(e=>e.includes("longitudeDeg")));assert.ok(r.errors.some(e=>e.includes("12 куспидов")));});
