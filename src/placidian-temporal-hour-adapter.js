/**
 * Builds cross-horizon temporal-hour candidates from a real Placidus natal chart.
 * Each point's side, semi-arc and meridian distance are derived from RA/declination,
 * geographic latitude and RAMC; no manually supplied speculum is guessed.
 */
import { equatorialFromEcliptic, trueObliquity } from "./primary-directions.js";
import { calculatePlacidianCrossHorizonTemporalHourArc } from "./placidian-temporal-hour.js";
import { explainPlacidianTemporalHourResult } from "./placidian-temporal-hour-interpretation.js";

const DEG=Math.PI/180;
const norm=v=>((v%360)+360)%360;
const signed=v=>((v+540)%360)-180;

function pointSpeculum(name,position,obliquity,latitude,ramc,latitudeMode){
 if(!position||!Number.isFinite(position.longitude)||position.longitude<0||position.longitude>=360)
  return {status:"unsupported",name,reason:"Нет корректной эклиптической долготы."};
 const beta=latitudeMode==="ecliptic"?(Number.isFinite(position.latitude)?position.latitude:NaN):0;
 if(!Number.isFinite(beta)||Math.abs(beta)>90) return {status:"unsupported",name,reason:"Для режима ecliptic отсутствует корректная эклиптическая широта."};
 const eq=equatorialFromEcliptic(position.longitude,beta,obliquity);
 const phi=latitude*DEG,dec=eq.declination*DEG;
 const delta=signed(eq.rightAscension-ramc);
 const sinAlt=Math.sin(phi)*Math.sin(dec)+Math.cos(phi)*Math.cos(dec)*Math.cos(delta*DEG);
 const altitude=Math.asin(Math.max(-1,Math.min(1,sinAlt)))/DEG;
 if(Math.abs(altitude)<1e-8) return {status:"unsupported",name,reason:"Точка находится на горизонте; сторона и полу́дуга не определены.",altitude,...eq};
 const product=Math.tan(phi)*Math.tan(dec);
 if(!Number.isFinite(product)||Math.abs(product)>=1)
  return {status:"unsupported",name,reason:"Точка циркумполярна или касательна; конечная полу́дуга не определена.",altitude,...eq};
 const ad=Math.asin(product)/DEG;
 const side=altitude>0?"day":"night";
 const semiArc=side==="day"?90+ad:90-ad;
 const referenceMeridian=side==="day"?ramc:norm(ramc+180);
 const md=Math.abs(signed(eq.rightAscension-referenceMeridian));
 if(semiArc<=0||md>semiArc+1e-7)
  return {status:"unsupported",name,reason:"Меридианное расстояние не согласуется с выбранной полу́дугой.",altitude,...eq,side,semiArc,meridianDistance:md};
 return Object.freeze({status:"ok",name,side,altitude,...eq,ascensionalDifference:ad,semiArc,meridianDistance:md});
}

export function calculatePlacidianTemporalHourChart({natalInstant,positions,geographicLatitude,midheaven,latitudeMode="zodiacal"}={}){
 if(typeof natalInstant!=="string"||!Number.isFinite(Date.parse(natalInstant))) throw new TypeError("Нужен корректный натальный момент ISO.");
 if(!positions||typeof positions!=="object"||Array.isArray(positions)||!Object.keys(positions).length) throw new TypeError("Нужны натальные положения объектов.");
 if(!Number.isFinite(geographicLatitude)||geographicLatitude<=-90||geographicLatitude>=90) throw new RangeError("Нужна корректная географическая широта.");
 if(!Number.isFinite(midheaven)||midheaven<0||midheaven>=360) throw new RangeError("Нужна корректная долгота MC.");
 if(!["zodiacal","ecliptic"].includes(latitudeMode)) throw new RangeError("Режим широты должен быть zodiacal или ecliptic.");
 const obliquity=trueObliquity(natalInstant);
 const ramc=equatorialFromEcliptic(midheaven,0,obliquity).rightAscension;
 const points=Object.entries(positions).map(([name,p])=>pointSpeculum(name,p,obliquity,geographicLatitude,ramc,latitudeMode));
 const supportedPoints=points.filter(p=>p.status==="ok");
 const unsupportedPoints=points.filter(p=>p.status!=="ok");
 const day=supportedPoints.filter(p=>p.side==="day"),night=supportedPoints.filter(p=>p.side==="night");
 const directions=[];
 for(const promissor of supportedPoints){
  const opposite=promissor.side==="day"?night:day;
  for(const significator of opposite){
   try{
    const result=calculatePlacidianCrossHorizonTemporalHourArc({
     promissorSemiArcDeg:promissor.semiArc,
     promissorMeridianDistanceDeg:promissor.meridianDistance,
     promissorSide:promissor.side,
     significatorSemiArcDeg:significator.semiArc,
     significatorMeridianDistanceDeg:significator.meridianDistance,
     significatorSide:significator.side
    });
    directions.push(Object.freeze({
     promissor:promissor.name,significator:significator.name,
     promissorSpeculum:promissor,significatorSpeculum:significator,
     ...result,interpretation:explainPlacidianTemporalHourResult(result)
    }));
   }catch(error){
    unsupportedPoints.push(Object.freeze({name:promissor.name+" → "+significator.name,reason:error.message}));
   }
  }
 }
 directions.sort((a,b)=>a.directionalArcMagnitude-b.directionalArcMagnitude);
 return Object.freeze({
  natalInstant:new Date(natalInstant).toISOString(),method:"Placidian cross-horizon temporal-hour directions",latitudeMode,
  obliquity,ramc,pointCount:points.length,supportedPointCount:supportedPoints.length,
  dayPointCount:day.length,nightPointCount:night.length,
  count:directions.length,directions:Object.freeze(directions),
  unsupportedPoints:Object.freeze(unsupportedPoints),
  limitations:Object.freeze([
   "Полу́дуги и меридианные расстояния получены из экваториальных координат натальных объектов и географической широты.",
   "Показаны только пары объектов по разные стороны математического горизонта.",
   "Величина дуги не получает знак direct/converse и не переводится в возраст или календарную дату.",
   "Контрольный пример Fiorello/Morinus подтверждает арифметику временных часов, но не доказывает полное совпадение всех карт с GERMES 2.43."
  ])
 });
}
