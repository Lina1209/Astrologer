/**
 * Solar and lunar returns plus symbolic solar-arc directions.
 * Returns solve the exact longitude recurrence in a bounded UTC interval.
 */
import { calculateGeocentricPositions } from "./ephemeris.js";
import { norm } from "./astro-math.js";
import { calculateSecondaryProgressions } from "./progressions.js";

const DAY=86400000;
function utcMilliseconds(year,monthIndex,day,hour=0,minute=0,second=0){
 const date=new Date(0);
 date.setUTCFullYear(year,monthIndex,day);
 date.setUTCHours(hour,minute,second,0);
 return date.getTime();
}
const signed=a=>((a+180)%360+360)%360-180;
function validateCalendarDate(value){
 if(typeof value!=="string")return;
 const match=/^(\d{4})-(\d{2})-(\d{2})(?:$|T)/.exec(value);
 if(!match)return;
 const year=Number(match[1]),month=Number(match[2]),day=Number(match[3]);
 const leap=year%4===0&&(year%100!==0||year%400===0);
 const monthDays=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31];
 if(month<1||month>12||day<1||day>monthDays[month-1])
  throw new RangeError("Дата содержит несуществующий календарный день.");
}
const date=v=>{if(typeof v==="string"&&!/(?:Z|[+-]\d{2}:\d{2})$/i.test(v))throw new TypeError("Строковая дата должна содержать часовой пояс (Z или ±HH:MM).");validateCalendarDate(v);const d=v instanceof Date?new Date(v.getTime()):new Date(v);if(!Number.isFinite(d.getTime()))throw new TypeError("Укажите корректный момент UTC.");return d;};
function validatePositionMap(value,label){
 if(value===undefined)return null;
 if(value===null||typeof value!=="object"||Array.isArray(value))throw new TypeError(label+" должны быть объектом.");
 for(const [name,position] of Object.entries(value)){
  if(!position||typeof position!=="object"||!Number.isFinite(position.longitude)||position.longitude<0||position.longitude>=360)
   throw new RangeError("Долгота объекта «"+name+"» в "+label+" должна быть числом от 0° включительно до 360°.");
 }
 return value;
}
function validateAngleMap(value){
 if(value===undefined)return {};
 if(value===null||typeof value!=="object"||Array.isArray(value))throw new TypeError("Натальные углы должны быть объектом.");
 for(const [name,angle] of Object.entries(value)){
  if(!Number.isFinite(angle)||angle<0||angle>=360)throw new RangeError("Угол «"+name+"» должен быть числом от 0° включительно до 360°.");
 }
 return value;
}
function longitude(name,t,cache){if(!cache.has(t))cache.set(t,calculateGeocentricPositions(new Date(t)).positions);return cache.get(t)[name]?.longitude;}
function rootFor(name,target,start,end,stepHours=6){
 const cache=new Map(),step=stepHours*3600000,candidates=[];
 let left=start,previous=longitude(name,left,cache),relative=signed(previous-target);
 for(let right=Math.min(left+step,end);left<end;right=Math.min(left+step,end)){
  const current=longitude(name,right,cache),nextRelative=relative+signed(current-previous);
  const low=Math.min(relative,nextRelative),high=Math.max(relative,nextRelative);
  const firstCrossing=Math.ceil(low/360);
  for(let k=firstCrossing;360*k<=high+1e-10;k++){
   const crossing=360*k;
   let lo=left,hi=right,flo=relative-crossing;
   for(let i=0;i<52;i++){
    const mid=(lo+hi)/2;
    const midLongitude=longitude(name,mid,cache);
    const fm=relative+signed(midLongitude-previous)-crossing;
    if(Math.abs(fm)<1e-10||hi-lo<1) { lo=hi=mid; break; }
    if(flo*fm<=0)hi=mid;else{lo=mid;flo=fm;}
   }
   candidates.push(new Date((lo+hi)/2));
  }
  left=right;previous=current;relative=nextRelative;
 }
 if(!candidates.length)throw new RangeError("Точный возврат не найден в заданном окне. Расширьте окно поиска.");
 const center=(start+end)/2;
 candidates.sort((a,b)=>Math.abs(a.getTime()-center)-Math.abs(b.getTime()-center));
 return candidates[0];
}
export function calculateSolarReturn({natalInstant,targetYear}={}){
 const natal=date(natalInstant);if(!Number.isInteger(targetYear)||targetYear<natal.getUTCFullYear()-1||targetYear>natal.getUTCFullYear()+200)throw new RangeError("Укажите год возврата в допустимом диапазоне.");
 const sun=calculateGeocentricPositions(natal).positions["Солнце"].longitude;
 const center=utcMilliseconds(targetYear,natal.getUTCMonth(),natal.getUTCDate(),natal.getUTCHours(),natal.getUTCMinutes(),natal.getUTCSeconds());
 const instant=rootFor("Солнце",sun,center-5*DAY,center+5*DAY,6);
 const chart=calculateGeocentricPositions(instant);
 return Object.freeze({type:"solar",instant:instant.toISOString(),targetYear,natalLongitude:sun,positions:chart.positions,source:chart.source,engineVersion:chart.engineVersion,ephemeris:chart.ephemeris,builtInCoverage:chart.builtInCoverage,method:"Геоцентрический возврат видимой эклиптической долготы Солнца к натальной долготе; численное уточнение бисекцией.",limitations:Object.freeze(["Момент возврата рассчитан по UTC; для карты домов нужны географические координаты и локальная система времени места, где человек встречает возвращение.","Момент и положения рассчитаны Swiss Ephemeris; трактовки символические, не научный прогноз."])});
}
export function calculateLunarReturn({natalInstant,targetInstant}={}){
 const natal=date(natalInstant),target=date(targetInstant);
 if(target<natal)throw new RangeError("Дата лунного возврата не может быть раньше момента рождения.");
 const moon=calculateGeocentricPositions(natal).positions["Луна"].longitude;
 const instant=rootFor("Луна",moon,target.getTime()-17*DAY,target.getTime()+17*DAY,3);
 const chart=calculateGeocentricPositions(instant);
 return Object.freeze({type:"lunar",instant:instant.toISOString(),targetInstant:target.toISOString(),natalLongitude:moon,positions:chart.positions,source:chart.source,engineVersion:chart.engineVersion,ephemeris:chart.ephemeris,builtInCoverage:chart.builtInCoverage,method:"Геоцентрический возврат долготы Луны к натальной долготе; поиск в окне ±17 суток, шаг 3 часа, уточнение бисекцией.",limitations:Object.freeze(["Если в окне ±17 суток не найден корень, расчёт явно завершается ошибкой, а не подменяет момент.","Для домов нужны координаты места пребывания на момент возврата.","Астрологическая трактовка символическая, не научный прогноз."])});
}
export function calculateSolarArcDirections({natalInstant,targetInstant,natalPositions,natalAngles={}}={}){
 const natal=date(natalInstant),target=date(targetInstant);
 if(target<natal)throw new RangeError("Дата солнечной дуги не может быть раньше момента рождения.");
 const suppliedPositions=validatePositionMap(natalPositions,"натальные положения");
 const angles=validateAngleMap(natalAngles);
 const natalChart=suppliedPositions?{positions:suppliedPositions}:calculateGeocentricPositions(natal);
 const sunNatal=natalChart.positions["Солнце"]?.longitude;
 if(!Number.isFinite(sunNatal))throw new TypeError("Нужна натальная долгота Солнца.");
 const progression=calculateSecondaryProgressions({natalInstant:natal,targetInstant:target,natalPositions:natalChart.positions});
 const arc=signed(progression.positions["Солнце"].longitude-sunNatal);
 const directedPositions=Object.fromEntries(Object.entries(natalChart.positions).filter(([,p])=>Number.isFinite(p?.longitude)).map(([name,p])=>[name,Object.freeze({...p,longitude:norm(p.longitude+arc),directedFrom:norm(p.longitude)})]));
 const directedAngles=Object.fromEntries(Object.entries(angles).map(([name,v])=>[name,norm(v+arc)]));
 return Object.freeze({arc,ageYears:progression.ageYears,positions:Object.freeze(directedPositions),angles:Object.freeze(directedAngles),source:progression.source,engineVersion:progression.engineVersion,ephemeris:progression.ephemeris,builtInCoverage:progression.builtInCoverage,method:"Солнечная дуга: разность между вторично-прогрессивным и натальным Солнцем прибавляется ко всем натальным долготам.",limitations:Object.freeze(["Это символический метод солнечной дуги, не первичные дирекции и не дирекции по Плацидусу.","Скорости и статусы ретроградности не переносятся как направленные скорости; сдвигаются только долготы.","Требуется точная натальная карта для надёжной интерпретации углов."])});
}
