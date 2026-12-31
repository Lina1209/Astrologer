import test from "node:test";
import assert from "node:assert/strict";
import { ARCHIVE_KEY, saveArchivedChart, listArchivedCharts, deleteArchivedChart, exportArchive, importArchive, escapeArchiveHtml } from "../src/archive.js";

function memoryStorage(){const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};}
const chart=(id,name="Карта")=>({id,name,instant:"2000-01-01T12:00:00Z",birthDate:"2000-01-01",birthTime:"12:00",birthPlace:"Семей",timezone:"Asia/Almaty",latitude:50.41,longitude:80.23,houseSystem:"whole-sign",positions:{Солнце:{longitude:280,speed:1,retrograde:false}},angles:{Asc:212},cusps:Array.from({length:12},(_,i)=>i*30),aspects:[]});

test("saves, lists, replaces and deletes local chart records",()=>{
 const s=memoryStorage();saveArchivedChart(chart("a"),s);saveArchivedChart(chart("a","Обновлённая"),s);
 assert.equal(listArchivedCharts(s).length,1);assert.equal(listArchivedCharts(s)[0].name,"Обновлённая");
 assert.deepEqual(deleteArchivedChart("a",s),[]);assert.equal(s.getItem(ARCHIVE_KEY).includes('"a"'),false);
});
test("exports and imports a validated portable backup",()=>{
 const a=memoryStorage(),b=memoryStorage();saveArchivedChart(chart("a"),a);
 const restored=importArchive(exportArchive(a),{storage:b});
 assert.equal(restored.length,1);assert.equal(listArchivedCharts(b)[0].birthPlace,"Семей");
});
test("merges imported records by id and can replace the archive",()=>{
 const s=memoryStorage();saveArchivedChart(chart("old"),s);
 importArchive(JSON.stringify({schema:"astrologer-chart-archive",version:1,items:[chart("new")]}),{storage:s});
 assert.deepEqual(listArchivedCharts(s).map(x=>x.id).sort(),["new","old"]);
 importArchive(JSON.stringify({schema:"astrologer-chart-archive",version:1,items:[chart("only")]}),{storage:s,replace:true});
 assert.deepEqual(listArchivedCharts(s).map(x=>x.id),["only"]);
});
test("rejects unsupported backups and invalid planetary longitudes",()=>{
 const s=memoryStorage();
 assert.throws(()=>importArchive("{}",{storage:s}),/не распознан/);
 assert.throws(()=>saveArchivedChart({...chart("bad"),positions:{Солнце:{longitude:400}}},s),/некорректное положение/);
});
test("rejects corrupted stored JSON without silently erasing it",()=>{
 const s=memoryStorage();s.setItem(ARCHIVE_KEY,"{bad");
 assert.throws(()=>listArchivedCharts(s),SyntaxError);
});

test("rejects malformed angles, geographic coordinates, cusps and aspect containers on import",()=> {
 const s=memoryStorage();
 const invalid = [
  {...chart("bad-angle"),angles:[]},
  {...chart("bad-angle-range"),angles:{Asc:360}},
  {...chart("bad-latitude"),latitude:91},
  {...chart("bad-longitude"),longitude:-181},
  {...chart("bad-cusps"),cusps:[...Array(11).fill(0),360]},
  {...chart("bad-cusps-shape"),cusps:[0,30]},
  {...chart("bad-aspects"),aspects:{}}
 ];
 for(const item of invalid){
  const payload=JSON.stringify({schema:"astrologer-chart-archive",version:1,items:[item]});
  assert.throws(()=>importArchive(payload,{storage:s}),undefined,item.id);
 }
 assert.equal(listArchivedCharts(s).length,0,"invalid imports must not partially write the archive");
});

test("validates individual aspect records before importing an archive",()=> {
 const s=memoryStorage();
 const valid={a:"Солнце",b:"Луна",name:"Соединение",angle:0,symbol:"☌",separation:1.25,orb:1.25,applying:null};
 const payload=items=>JSON.stringify({schema:"astrologer-chart-archive",version:1,items:[{...chart("aspects"),aspects:items}]});
 assert.equal(importArchive(payload([valid]),{storage:s})[0].aspects.length,1);
 const invalid=[
  {...valid,a:""},
  {...valid,name:"Неизвестный аспект"},
  {...valid,angle:181},
  {...valid,separation:-1},
  {...valid,orb:181},
  {...valid,symbol:""},
  {...valid,applying:"да"},
  {}
 ];
 for(const item of invalid) {
  assert.throws(()=>importArchive(payload([item]),{storage:s}),/аспект/i);
 }
 assert.equal(listArchivedCharts(s).length,1,"invalid imports must not alter an existing archive");
});

test("rejects internally inconsistent aspect geometry in archive records",()=> {
 const s=memoryStorage();
 const valid={a:"Солнце",b:"Луна",name:"Трин",angle:120,symbol:"△",separation:121.25,orb:1.25,applying:null};
 const payload=item=>JSON.stringify({schema:"astrologer-chart-archive",version:1,items:[{...chart("aspect-geometry"),aspects:[item]}]});
 assert.equal(importArchive(payload(valid),{storage:s})[0].aspects[0].name,"Трин");
 const invalid=[
  {...valid,angle:0},
  {...valid,symbol:"☌"},
  {...valid,orb:2},
  {...valid,separation:180},
  {...valid,a:"Луна",b:"Луна"}
 ];
 for(const item of invalid) assert.throws(()=>importArchive(payload(item),{storage:s}),/аспект/i);
 assert.equal(listArchivedCharts(s).length,1,"inconsistent imports must not alter the archive");
});

test("accepts archives without optional angles and coordinates",()=> {
 const s=memoryStorage(),item=chart("minimal");
 delete item.angles;delete item.latitude;delete item.longitude;delete item.cusps;
 const restored=importArchive(JSON.stringify({schema:"astrologer-chart-archive",version:1,items:[item]}),{storage:s});
 assert.equal(restored[0].latitude,null);assert.equal(restored[0].longitude,null);
 assert.deepEqual(restored[0].angles,{});assert.deepEqual(restored[0].cusps,[]);
});


test("rejects timezone-less, impossible and out-of-range archive instants without changing stored data",()=> {
 const s=memoryStorage();saveArchivedChart(chart("stable"),s);
 const invalidInstants=[
  "2000-01-01T12:00:00",
  "2000-02-30T12:00:00Z",
  "1900-02-29T12:00:00Z",
  "2000-01-01T24:00:00Z",
  "2000-01-01T12:00:00+14:01",
  "2000-01-01"
 ];
 for(const instant of invalidInstants){
  const payload=JSON.stringify({schema:"astrologer-chart-archive",version:1,items:[{...chart("bad"),instant}]});
  assert.throws(()=>importArchive(payload,{storage:s}),/обязательные данные карты/);
 }
 assert.deepEqual(listArchivedCharts(s).map(item=>item.id),["stable"]);
});

test("rejects empty chart records while accepting explicit UTC offsets",()=> {
 const s=memoryStorage();
 const emptyPositions={...chart("empty"),positions:{}};
 const emptyName={...chart("empty-name"),name:"   "};
 for(const item of [emptyPositions,emptyName]){
  const payload=JSON.stringify({schema:"astrologer-chart-archive",version:1,items:[item]});
  assert.throws(()=>importArchive(payload,{storage:s}),/обязательные данные карты/);
 }
 const offsetRecord={...chart("offset"),instant:"2000-01-01T17:00:00+05:00"};
 const restored=importArchive(JSON.stringify({schema:"astrologer-chart-archive",version:1,items:[offsetRecord]}),{storage:s});
 assert.equal(restored[0].instant,"2000-01-01T12:00:00.000Z");
});

test("escapes every HTML-sensitive character in imported archive values",()=>{
 assert.equal(escapeArchiveHtml(`<&>"'`), "&lt;&amp;&gt;&quot;&#39;");
 assert.equal(escapeArchiveHtml(null), "");
});

test("preserves Swiss Ephemeris calculation metadata through archive and backup round-trips",()=>{
 const s=memoryStorage(),backup=memoryStorage();
 const calculationMetadata={
  engine:"Swiss Ephemeris 3.02.00 via swe3wasm 3.2.0",
  engineVersion:"3.02.00",
  ephemeris:"DE441-derived built-in data",
  builtInCoverage:"1200–2400 CE",
  coordinateFrame:"Геоцентрические эклиптические координаты даты",
  zodiac:"Тропический",
  houseSystem:"Placidus",
  extendedFiles:"Не загружались"
 };
 const saved=saveArchivedChart({...chart("metadata"),calculationMetadata},s)[0];
 assert.deepEqual(saved.calculationMetadata,calculationMetadata);
 const exported=exportArchive(s);
 assert.deepEqual(JSON.parse(exported).items[0].calculationMetadata,calculationMetadata);
 const restored=importArchive(exported,{storage:backup})[0];
 assert.deepEqual(restored.calculationMetadata,calculationMetadata);
 assert.deepEqual(listArchivedCharts(backup)[0].calculationMetadata,calculationMetadata);
});

test("rejects malformed calculation metadata without changing an existing archive",()=>{
 const s=memoryStorage();
 saveArchivedChart(chart("stable"),s);
 const valid={engine:"Swiss Ephemeris",engineVersion:"3.02.00"};
 const invalid=[
  null,[],{}, {...valid,engineVersion:" "},
  {...valid,engine:42},
  {...valid,unknown:"value"},
  {...valid,ephemeris:"x".repeat(513)}
 ];
 for(const calculationMetadata of invalid){
  const payload=JSON.stringify({schema:"astrologer-chart-archive",version:1,items:[{...chart("bad"),calculationMetadata}]});
  assert.throws(()=>importArchive(payload,{storage:s}),/метаданн/i);
 }
 assert.deepEqual(listArchivedCharts(s).map(item=>item.id),["stable"]);
});

test("preserves a validated report and each chart SVG in calculation snapshots",()=>{
 const s=memoryStorage();
 const snapshot={mode:"returns",reportText:"Соляр · Лунар · Солнечная дуга",charts:[
  {title:"Соляр",svg:'<svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="2"/></svg>'},
  {title:"Лунар",svg:'<svg viewBox="0 0 10 10"><path d="M0 0L10 10"/></svg>'}
 ]};
 const saved=saveArchivedChart({...chart("snapshot"),snapshot},s)[0];
 assert.deepEqual(saved.snapshot,snapshot);
 const restored=importArchive(exportArchive(s),{storage:memoryStorage()})[0];
 assert.deepEqual(restored.snapshot,snapshot);
});
test("rejects malformed or oversized calculation snapshots without altering archive",()=>{
 const s=memoryStorage();saveArchivedChart(chart("stable"),s);
 const invalid=[
  {mode:"invented",reportText:"x",charts:[]},
  {mode:"returns",reportText:"x",charts:[{title:"bad",svg:"<script>"}]},
  {mode:"returns",reportText:"x",charts:[{title:"",svg:"<svg></svg>"}]},
  {mode:"returns",reportText:"x".repeat(200001),charts:[]},
  {mode:"returns",reportText:"x",charts:Array.from({length:251},(_,i)=>({title:"Карта "+i,svg:"<svg></svg>"}))},
  {mode:"returns",reportText:"x",charts:Array.from({length:9},(_,i)=>({title:"Карта "+i,svg:"<svg>"+ "x".repeat(499990) +"</svg>"}))}
 ];
 for(const snapshot of invalid){
  const payload=JSON.stringify({schema:"astrologer-chart-archive",version:1,items:[{...chart("bad"),snapshot}]});
  assert.throws(()=>importArchive(payload,{storage:s}));
 }
 assert.deepEqual(listArchivedCharts(s).map(item=>item.id),["stable"]);
});
