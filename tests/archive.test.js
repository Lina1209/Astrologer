import test from "node:test";
import assert from "node:assert/strict";
import { ARCHIVE_KEY, saveArchivedChart, listArchivedCharts, deleteArchivedChart, exportArchive, importArchive } from "../src/archive.js";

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
 assert.throws(()=>listArchivedCharts(s),/JSON|position|JSON/);
});
