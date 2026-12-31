import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");

test("unknown birth time disables the native time requirement without inventing a time", () => {
  assert.match(html, /id="unknownTime"[^>]*type="checkbox"|type="checkbox"[^>]*id="unknownTime"/);
  assert.match(html, /birthTimeControl\.required=!unknownTimeControl\.checked/);
  assert.match(html, /birthTimeControl\.disabled=unknownTimeControl\.checked/);
  assert.match(html, /unknownTimeControl\.addEventListener\("change",syncUnknownTimeControl\)/);
});

test("unknown-time natal chart shows planetary positions only and explicitly omits angles and houses", () => {
  assert.match(html, /if\(birthTimeUnknown && mode==="natal"\)/);
  assert.match(html, /interpretNatalChart\(\{positions:result\.positions,cusps:\[\],aspects\}\)/);
  assert.match(html, /renderWheel\(\{positions:wheelPoints,cusps:\[\],title:"Натальная карта · без времени рождения"\}\)/);
  assert.match(html, /Ascendant, MC, дома, Vertex и Парс Фортуны не рассчитаны/);
});

test("unknown-time birth is rejected for modes that require natal angles or houses", () => {
  assert.match(html, /birthTimeUnknown && !\["natal","progressions","synastry"\]\.includes\(mode\)/);
  assert.match(html, /требуются точные углы или дома натальной карты/);
  assert.match(html, /Неизвестное время нельзя заменять полуднем для расчёта углов/);
});

test("synastry exposes a separate unknown-time control for the second person", () => {
  assert.match(html, /id="unknownTimeB"[^>]*type="checkbox"|type="checkbox"[^>]*id="unknownTimeB"/);
  assert.match(html, /birthTimeBControl\.required=mode==="synastry"&&!unknownTimeBControl\.checked/);
  assert.match(html, /birthTimeBControl\.disabled=mode!=="synastry"\|\|unknownTimeBControl\.checked/);
  assert.match(html, /syncUnknownTimeBControl\(\);document\.querySelectorAll/);
  assert.match(html, /cuspsA:houses\?\.cusps\|\|\[\],cuspsB:housesB\?\.cusps\|\|\[\]/);
});


test("return-place latitude validation matches the supported equal and whole-sign house range", () => {
  assert.match(html, /returnLatitude <= -90\|\|returnLatitude >= 90/);
  assert.match(html, /широта строго между −90° и \+90°/);
  assert.doesNotMatch(html, /returnLatitude < -66\|\|returnLatitude>66/);
});

test("natal aspect table labels match all seven rendered data columns", () => {
  assert.match(html, /<th>Объект 1<\/th><th>Аспект<\/th><th>Объект 2<\/th><th>Угол<\/th><th>Орбис<\/th><th>Динамика<\/th><th>Изменение орбиса<\/th>/);
  assert.match(html, /a\.motion===\"Сходящийся\"\?\"Сходящийся\"/);
  assert.match(html, /a\.orbChangeDegPerDay\.toFixed\(5\)/);
});


test("changing birth date reuses the resolved birthplace and does not repeat geocoding", () => {
  assert.match(html, /function currentBirthPlaceKey\(\)\{return document\.getElementById\("birthPlace"\)\.value\.trim\(\)\.toLocaleLowerCase\("ru"\);\}/);
  assert.match(html, /document\.getElementById\("birthDate"\)\.addEventListener\("change",\(\)=>\{\s*showBirthZoneOffset\(\);\s*\}\);/);
  assert.doesNotMatch(html, /birthDate"\)\.addEventListener\("change",\(\)=>\{\s*resolvedBirthPlaceKey="";\s*if\(document\.getElementById\("birthPlace"\)\.value\.trim\(\)\)resolveBirthPlace\(\)/);
});


test("birth timezone remains manually editable when external place lookup is unavailable", () => {
  const timezoneField = html.match(/<input id="timezone"[^>]*>/)?.[0] || "";
  assert.match(timezoneField, /required/);
  assert.doesNotMatch(timezoneField, /readonly|disabled/);
  assert.ok(timezoneField.includes("Asia/Almaty"));
  assert.match(html, /Можно продолжить с ручным вводом координат и часового пояса/);
});


test("switching from unknown-time natal mode to moment mode re-enables the time field", () => {
  assert.match(html, /if\(mode==="moment"\)document\.getElementById\("unknownTime"\)\.checked=false;syncUnknownTimeControl\(\);/);
  assert.match(html, /function syncUnknownTimeControl\(\)\{birthTimeControl\.required=!unknownTimeControl\.checked;birthTimeControl\.disabled=unknownTimeControl\.checked;/);
});


test("opening an archived calculation restores its saved snapshot without silently recalculating", () => {
  assert.match(html, /data-view-chart/);
  assert.match(html, /Это сохранённый снимок исходного расчёта/);
  assert.match(html, /record\.snapshot\.reportText/);
  assert.doesNotMatch(html, /data-view-chart[\s\S]{0,1500}requestSubmit\(\)/);
});


test("progression and return archive records retain their own calculated chart geometry", () => {
  assert.match(html, /latitude:latitudeText\?Number\(latitudeText\):null,longitude:longitudeText\?Number\(longitudeText\):null/);
  assert.match(html, /angles:progressedHouses\?\{Asc:progressedHouses\.ascendant,Desc:progressedHouses\.descendant,MC:progressedHouses\.midheaven,IC:progressedHouses\.imumCoeli/);
  assert.match(html, /cusps,aspects:findAspects\(progression\.positions\)/);
  assert.match(html, /latitude:returnLatitude,longitude:returnLongitude,houseSystem:solarHouses\.houseSystem/);
  assert.match(html, /positions:solar\.positions,angles:\{Asc:solarHouses\.ascendant,Desc:solarHouses\.descendant,MC:solarHouses\.midheaven,IC:solarHouses\.imumCoeli/);
  assert.match(html, /cusps:solarHouses\.cusps,aspects:solarAspects/);
});

test("dynamic archive records store the actual calculated positions for each mode", () => {
  assert.match(html, /name:"Вторичные прогрессии[^;]+instant:progression\.progressedInstant,positions:progression\.positions/);
  assert.match(html, /name:"Транзиты[^;]+instant:transit\.instant,positions:transit\.positions/);
  assert.match(html, /name:"Синастрия[^;]+positions:Object\.fromEntries\(\[\.\.\.Object\.entries\(result\.positions\)[\s\S]{0,220}Object\.entries\(chartB\.positions\)/);
  assert.match(html, /name:"Соляр, лунар и солнечная дуга[^;]+instant:solar\.instant,positions:solar\.positions/);
  assert.match(html, /name:"Первичные дирекции[^;]+positions:result\.positions,angles:\{Asc:houses\.ascendant,MC:houses\.midheaven\}/);
});

test("welcome notice accurately distinguishes available Placidus houses from unvalidated full primary directions", () => {
  assert.match(html, /Placidus также можно выбрать для расчёта домов на поддерживаемых широтах/);
  assert.match(html, /численная сверка с GERMES ещё не завершена/);
  assert.match(html, /Полный профессионально проверенный движок первичных дирекций пока не реализован/);
});

test("unknown-time natal aspect rows match all seven table columns and preserve motion metadata",()=>{
  assert.match(html,/const aspectRows=detailedAspects\.map\(item=>[\s\S]{0,500}item\.motion\|\|\"Фаза не определена\"[\s\S]{0,300}item\.orbChangeDegPerDay\.toFixed\(5\)/);
  assert.ok(html.includes("<th>Объект A</th><th>Аспект</th><th>Объект B</th><th>Орбис</th><th>Динамика</th><th>Изменение орбиса</th><th>Символическое чтение</th>"));
});


test("house-system selector exposes Koch and Regiomontanus and describes their real limits", () => {
  assert.match(html, /<option value="koch">Кох<\/option>/);
  assert.match(html, /<option value="regiomontanus">Региомонтан<\/option>/);
  assert.match(html, /"koch":"Кох"/);
  assert.match(html, /"regiomontanus":"Региомонтан"/);
  assert.match(html, /Кох при таком fallback отклоняется, без подмены/);
  assert.match(html, /Региомонтан рассчитывается отдельно и доступен на полярных широтах/);
});
