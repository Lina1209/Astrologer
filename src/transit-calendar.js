/**
 * Exact transit-to-natal aspect contacts over a UTC date interval.
 * Finds crossings of exact aspect angles; retrograde motion can create multiple passes.
 */
import { ASPECTS, norm, validateCustomOrbs } from "./astro-math.js";
import { calculateGeocentricPositions } from "./ephemeris.js";

const DAY_MS = 86_400_000;
const PLANETS = Object.freeze(["Солнце","Луна","Меркурий","Венера","Марс","Юпитер","Сатурн","Уран","Нептун","Плутон","Северный узел","Южный узел","Истинный Северный узел","Истинный Южный узел","Лилит (средний апогей)","Средний лунный перигей","Лилит (истинный апогей)","Селена (гипотетическая h56)","Хирон","Фол","Церера","Паллада","Юнона","Веста"]);
const signed = value => ((value + 180) % 360 + 360) % 360 - 180;
const dateOf = value => {
  const date = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError("Укажите корректную дату календаря транзитов.");
  if (typeof value === "string" && !/(?:Z|[+-]\d{2}:\d{2})$/i.test(value)) {
    throw new TypeError("Строковая дата календаря должна содержать часовой пояс (Z или ±HH:MM).");
  }
  return date;
};
const separation = (a,b) => Math.abs(signed(a-b));

function longitudeAt(name, time, cache) {
  const key = time;
  if (!cache.has(key)) cache.set(key, calculateGeocentricPositions(new Date(time)).positions);
  return cache.get(key)[name]?.longitude;
}

export function refineStationaryTime({ speedAt, left, right }) {
  let lo=left, hi=right;
  let flo=speedAt(lo), fhi=speedAt(hi);
  if (!Number.isFinite(flo) || !Number.isFinite(fhi) || flo*fhi>0) return null;
  if (Math.abs(flo)<1e-12) return lo;
  if (Math.abs(fhi)<1e-12) return hi;
  for(let i=0;i<52;i++){
    const mid=(lo+hi)/2, fm=speedAt(mid);
    if(!Number.isFinite(fm)) return null;
    if(Math.abs(fm)<1e-12 || hi-lo<10) return mid;
    if(flo*fm<=0){hi=mid;fhi=fm;} else {lo=mid;flo=fm;}
  }
  return (lo+hi)/2;
}

export function stationaryAspectResidual(relativeLongitude, target) {
  return Math.abs(signed(relativeLongitude-target));
}

export function refineUnwrappedContact({ longitudeAt, longitude0, relative0, target, left, right }) {
  let lo=left, hi=right;
  // Keep the same continuous angular branch used by the interval scanner.
  // Applying signed() to the full natal-relative angle creates a jump at ±180°,
  // so an opposition can be mistaken for a discontinuity rather than a root.
  const f=time => relative0 + signed(longitudeAt(time)-longitude0) - target;
  let flo=f(lo), fhi=f(hi);
  if (Math.abs(flo)<1e-8) return lo;
  if (Math.abs(fhi)<1e-8) return hi;
  if (flo*fhi>0) return null;
  for(let i=0;i<52;i++){
    const mid=(lo+hi)/2, fm=f(mid);
    if(Math.abs(fm)<1e-10 || hi-lo<10) return mid;
    if(flo*fm<=0){hi=mid;fhi=fm;} else {lo=mid;flo=fm;}
  }
  return (lo+hi)/2;
}

/**
 * @param {object} options
 * @param {object} options.natalPositions map of Russian planet names to {longitude}
 * @param {Date|string} options.startInstant inclusive UTC start
 * @param {Date|string} options.endInstant inclusive UTC end
 * @param {number} [options.stepDays=1] sampling interval, 0.25..3 days
 * @param {object} [options.customOrbs] orb overrides by aspect name
 */
export function calculateTransitCalendar({
  natalPositions, startInstant, endInstant, stepDays=1, customOrbs={}
}={}) {
  customOrbs=validateCustomOrbs(customOrbs);
  if(!natalPositions || typeof natalPositions!=="object" || Array.isArray(natalPositions)) throw new TypeError("Передайте натальные положения планет в виде объекта.");
  const natalEntries=Object.entries(natalPositions);
  if(!natalEntries.length) throw new RangeError("В натальной карте нет корректных долгот.");
  for(const [name,position] of natalEntries){
    if(!position || typeof position!=="object" || Array.isArray(position) ||
       !Number.isFinite(position.longitude) || position.longitude<0 || position.longitude>=360){
      throw new RangeError("Долгота натального объекта «"+name+"» должна быть числом от 0° включительно до 360°.");
    }
  }
  const start=dateOf(startInstant).getTime(), end=dateOf(endInstant).getTime();
  if(end<=start) throw new RangeError("Конец календарного интервала должен быть позже начала.");
  if(!Number.isFinite(stepDays)||stepDays<0.25||stepDays>3) throw new RangeError("Шаг поиска должен быть от 0,25 до 3 суток.");
  const natal=natalEntries;
  const cache=new Map(), events=[];
  const eventTimesByKey=new Map();
  const times=[];
  for(let t=start;t<end;t+=stepDays*DAY_MS) times.push(t);
  times.push(end);
  const aspects=ASPECTS.filter(a=>Number.isFinite(customOrbs[a.name]??a.orb));
  for(const planet of PLANETS){
    for(const [natalPlanet,natalItem] of natal){
      const natalLongitude=norm(natalItem.longitude);
      for(const aspect of aspects){
        const targets=aspect.angle===0?[0]:[aspect.angle,-aspect.angle];
        for(const target of targets){
          for(let i=0;i<times.length-1;i++){
            const left=times[i],right=times[i+1];
            const lon0=longitudeAt(planet,left,cache),lon1=longitudeAt(planet,right,cache);
            if(!Number.isFinite(lon0)||!Number.isFinite(lon1)) continue;
            const rel0=signed(lon0-natalLongitude);
            const rel1=rel0+signed(lon1-lon0);
            // A station can touch an exact aspect and reverse without changing
            // the sign of the aspect residual. Detect the speed reversal and
            // test the actual extremum rather than relying on endpoint crossings.
            const speed0=cache.get(left)?.[planet]?.speed;
            const speed1=cache.get(right)?.[planet]?.speed;
            if(Number.isFinite(speed0)&&Number.isFinite(speed1)&&speed0*speed1<=0&&
               (Math.abs(speed0)>1e-12||Math.abs(speed1)>1e-12)){
              const station=refineStationaryTime({
                speedAt:time=>{
                  longitudeAt(planet,time,cache);
                  return cache.get(time)?.[planet]?.speed;
                },left,right
              });
              if(station!==null){
                const stationLongitude=longitudeAt(planet,station,cache);
                const stationRelative=rel0+signed(stationLongitude-lon0);
                const stationBranch=target+360*Math.round((stationRelative-target)/360);
                if(stationaryAspectResidual(stationRelative,stationBranch)<=1e-5){
                  const eventKey=planet+"|"+natalPlanet+"|"+aspect.name;
                  const previousTimes=eventTimesByKey.get(eventKey) ?? [];
                  if(!previousTimes.some(time=>Math.abs(time-station)<6*3600*1000)){
                    previousTimes.push(station);
                    eventTimesByKey.set(eventKey,previousTimes);
                    events.push(Object.freeze({
                      instant:new Date(station).toISOString(),transitPlanet:planet,natalPlanet,
                      name:aspect.name,symbol:aspect.symbol,exactAngle:aspect.angle,
                      natalLongitude,transitLongitude:stationLongitude,orb:0,
                      motion:"стационарное касание"
                    }));
                  }
                }
              }
            }
            const low=Math.min(rel0,rel1),high=Math.max(rel0,rel1);
            const kMin=Math.ceil((low-target)/360),kMax=Math.floor((high-target)/360);
            for(let k=kMin;k<=kMax;k++){
              const crossingTarget=target+360*k;
              if(crossingTarget<low-1e-8||crossingTarget>high+1e-8) continue;
              const root=refineUnwrappedContact({
                longitudeAt:time=>longitudeAt(planet,time,cache),
                longitude0:lon0, relative0:rel0, target:crossingTarget, left, right
              });
              if(root===null) continue;
              const eventTime=new Date(root).toISOString();
              const eventKey=planet+"|"+natalPlanet+"|"+aspect.name;
              const previousTimes=eventTimesByKey.get(eventKey) ?? [];
              if(previousTimes.some(time=>Math.abs(time-root)<6*3600*1000)) continue;
              previousTimes.push(root);
              eventTimesByKey.set(eventKey,previousTimes);
              events.push(Object.freeze({
                instant:eventTime, transitPlanet:planet, natalPlanet, name:aspect.name,
                symbol:aspect.symbol, exactAngle:aspect.angle,
                natalLongitude, transitLongitude:longitudeAt(planet,root,cache),
                orb:0, motion:cache.get(root)[planet]?.speed < 0 ? "ретроградное" : "прямое"
              }));
            }
          }
        }
      }
    }
  }
  events.sort((a,b)=>a.instant.localeCompare(b.instant));
  return Object.freeze({
    window:Object.freeze({start:new Date(start).toISOString(),end:new Date(end).toISOString()}),
    events:Object.freeze(events),
    method:"Пошаговое сканирование эфемерид с уточнением пересечений точного аспектного угла методом бисекции.",
    limitations:Object.freeze([
      "Календарь находит пересечения точных аспектных углов и проверяет касания у станций по нулю скорости; точность касания ограничена допуском 0,00001°.",
      "Точность зависит от шага сканирования; для быстрых объектов используйте меньший шаг. По умолчанию один день.",
      "Сканируются геоцентрические эклиптические долготы поддерживаемых объектов: планеты, средние и истинные узлы, модели лунного апогея/перигея и гипотетическая Селена h56, если они доступны в эфемериде.",
      "Углы карты и куспиды домов не включены в календарь. Хирон и основные астероиды рассчитываются Swiss Ephemeris 3.02.00; условные точки остаются модельными астрологическими объектами, а не отдельными физическими планетами.",
      "Это астрологическая символическая хронология, а не научный прогноз."
    ])
  });
}
