/**
 * Exact secondary-progression aspect contacts within a target-date window.
 * "Exact" means numerically root-solved against the selected ephemeris model,
 * not an assertion of physical or predictive certainty.
 */
import { calculateGeocentricPositions } from "./ephemeris.js";
import { ASPECTS, norm, validateCustomOrbs } from "./astro-math.js";

const DAY_MS=86400000;
const TROPICAL_YEAR_MS=365.2422*DAY_MS;
const POINTS=["Солнце","Луна","Меркурий","Венера","Марс","Юпитер","Сатурн","Уран","Нептун","Плутон","Северный узел","Южный узел"];
const signed=a=>((a+180)%360+360)%360-180;
const separation=(a,b)=>{const d=Math.abs(norm(a)-norm(b));return Math.min(d,360-d);};
const dateOf=v=>{const d=v instanceof Date?new Date(v.getTime()):new Date(v);if(!Number.isFinite(d.getTime()))throw new TypeError("Укажите корректную дату для поиска аспектов.");if(typeof v==="string"&&!/(?:Z|[+-]\d{2}:\d{2})$/i.test(v))throw new TypeError("Строковая дата должна содержать часовой пояс (Z или ±HH:MM).");return d;};
const progressedInstant=(natalMs,targetMs)=>new Date(natalMs+(targetMs-natalMs)/TROPICAL_YEAR_MS*DAY_MS);

function validatePositionMap(value,label){
  if(value===null||typeof value!=="object"||Array.isArray(value))
    throw new TypeError(label+" должны быть объектом с долготами.");
  for(const [name,position] of Object.entries(value)){
    if(!position||typeof position!=="object"||Array.isArray(position)||
       !Number.isFinite(position.longitude)||position.longitude<0||position.longitude>=360){
      throw new RangeError("Долгота объекта «"+name+"» в "+label+" должна быть числом от 0° включительно до 360°.");
    }
  }
  return value;
}

function getPositions(targetMs,natalMs,calculator,cache){
  if(!cache.has(targetMs))cache.set(targetMs,calculator(progressedInstant(natalMs,targetMs)).positions);
  return cache.get(targetMs);
}

/**
 * Searches exact contacts for progressed planets/mean nodes to natal planets/mean nodes.
 * start/end are dates in the user's life-time axis (not ephemeris dates).
 */
export function findSecondaryProgressionEvents({
  natalInstant,startInstant,endInstant,natalPositions,stepYears=0.25,
  customOrbs={},maxIterations=32,positionCalculator=calculateGeocentricPositions
}={}){
  const natal=dateOf(natalInstant),start=dateOf(startInstant),end=dateOf(endInstant);
  const natalMs=natal.getTime(),startMs=start.getTime(),endMs=end.getTime();
  if(startMs<natalMs||endMs<startMs)throw new RangeError("Интервал прогрессий должен начинаться не раньше рождения и иметь корректный порядок дат.");
  if(!Number.isFinite(stepYears)||stepYears<=0||stepYears>2)throw new RangeError("Шаг поиска должен быть больше 0 и не более 2 лет.");
  if(!Number.isInteger(maxIterations)||maxIterations<8||maxIterations>60)throw new RangeError("Число итераций уточнения должно быть от 8 до 60.");
  if (typeof positionCalculator !== "function") throw new TypeError("Калькулятор эфемерид должен быть функцией.");
  customOrbs=validateCustomOrbs(customOrbs);
  if (natalPositions !== undefined) validatePositionMap(natalPositions, "натальные положения");
  const natalMap=natalPositions===undefined ? positionCalculator(natal).positions : natalPositions;
  validatePositionMap(natalMap, "натальные положения");
  const natalNames=POINTS.filter(n=>Number.isFinite(natalMap[n]?.longitude));
  if(!natalNames.length)throw new RangeError("Для поиска аспектов нужны рассчитанные натальные долготы.");
  const stepMs=stepYears*TROPICAL_YEAR_MS;
  const grid=[startMs];
  while(grid[grid.length-1]<endMs){
    const next=Math.min(endMs,grid[grid.length-1]+stepMs);
    if(next===grid[grid.length-1])break;
    grid.push(next);
  }
  const cache=new Map();
  const samples=grid.map(ms=>getPositions(ms,natalMs,positionCalculator,cache));
  const events=[];
  const seen=new Set();
  for(const progressedPlanet of POINTS){
    for(const natalPlanet of natalNames){
      const nlon=natalMap[natalPlanet].longitude;
      const values=samples.map(p=>p[progressedPlanet]?.longitude);
      if(values.some(v=>!Number.isFinite(v)))continue;
      for(const aspect of ASPECTS){
        const orientations=aspect.angle===0?[0]:aspect.angle===180?[180]:[aspect.angle,360-aspect.angle];
        for(const orientedAngle of orientations){
          for(let i=0;i<grid.length-1;i++){
            const lon0=values[i],lon1=values[i+1];
            // Unwrap the short interval before looking for crossings. Comparing
            // two independently wrapped residuals creates a false root at ±180°.
            const relative0=signed(lon0-nlon);
            const relative1=relative0+signed(lon1-lon0);
            const low=Math.min(relative0,relative1),high=Math.max(relative0,relative1);
            const firstTurn=Math.ceil((low-orientedAngle)/360);
            const lastTurn=Math.floor((high-orientedAngle)/360);
            for(let turn=firstTurn;turn<=lastTurn;turn++){
              const crossingTarget=orientedAngle+360*turn;
              let lo=grid[i],hi=grid[i+1];
              let flo=relative0-crossingTarget;
              let fhi=relative1-crossingTarget;
              if(Math.abs(flo)<1e-10)hi=lo;
              else if(flo*fhi>0)continue;
              for(let k=0;k<maxIterations&&hi-lo>1000;k++){
                const mid=(lo+hi)/2;
                const mpos=getPositions(mid,natalMs,positionCalculator,cache)[progressedPlanet]?.longitude;
                if(!Number.isFinite(mpos))break;
                const fm=relative0+signed(mpos-lon0)-crossingTarget;
                if(Math.abs(fm)<1e-8){lo=hi=mid;break;}
                if(flo*fm<=0){hi=mid;fhi=fm;}else{lo=mid;flo=fm;}
              }
              const eventMs=(lo+hi)/2;
              if(eventMs<startMs-1||eventMs>endMs+1)continue;
              const key=[progressedPlanet,natalPlanet,aspect.name,Math.round(eventMs/60000)].join("|");
              if(seen.has(key))continue;
              seen.add(key);
              const ephemerisMoment=progressedInstant(natalMs,eventMs);
              events.push(Object.freeze({
                progressedPlanet,natalPlanet,aspect:aspect.name,symbol:aspect.symbol,
                exactAngle:aspect.angle,targetInstant:new Date(eventMs).toISOString(),
                progressedInstant:ephemerisMoment.toISOString(),
                ageYears:(eventMs-natalMs)/TROPICAL_YEAR_MS,
                orb:0,orientation:orientedAngle
              }));
            }
          }
        }
      }
    }
  }
  events.sort((a,b)=>Date.parse(a.targetInstant)-Date.parse(b.targetInstant));
  return Object.freeze({
    events:Object.freeze(events),
    window:Object.freeze({start:new Date(startMs).toISOString(),end:new Date(endMs).toISOString()}),
    method:"Численный поиск пересечения точного угла с уточнением методом бисекции по эфемеридной модели Astronomy Engine и средним узлам.",
    limitations:Object.freeze([
      "Точность зависит от используемой эфемериды, аналитической модели среднего узла, шага первичного поиска и допусков численного уточнения.",
      "Результат относится к дате на жизненной шкале прогрессий; рядом отдельно указан производный эфемеридный момент.",
      "Календарь не является научно подтверждённым прогнозом."
    ])
  });
}

/** Adds a local applying/separating estimate to already detected current aspects. */
export function classifyProgressionAspectMotion({natalInstant,targetInstant,aspects,natalPositions,probeDays=7}={}){
  const natal=dateOf(natalInstant),target=dateOf(targetInstant);
  if(target<natal)throw new RangeError("Дата прогрессии не может быть раньше рождения.");
  if(!Number.isFinite(probeDays)||probeDays<=0||probeDays>60)throw new RangeError("Интервал оценки движения должен быть от 0 до 60 дней.");
  const base=natalPositions===undefined
    ? calculateGeocentricPositions(natal).positions
    : validatePositionMap(natalPositions,"натальные положения");
  validatePositionMap(base,"натальные положения");
  if(!Array.isArray(aspects))throw new TypeError("Список аспектов должен быть массивом.");
  for(let i=0;i<aspects.length;i++){
    const aspect=aspects[i];
    if(!aspect||typeof aspect!=="object"||Array.isArray(aspect))
      throw new TypeError("Аспект №"+(i+1)+" должен быть объектом.");
    if(typeof aspect.progressedPlanet!=="string"||!aspect.progressedPlanet.trim()||
       typeof aspect.natalPlanet!=="string"||!aspect.natalPlanet.trim())
      throw new TypeError("Аспект №"+(i+1)+" должен содержать названия прогрессивного и натального объектов.");
    if(!Number.isFinite(aspect.exactAngle)||aspect.exactAngle<0||aspect.exactAngle>180)
      throw new RangeError("Точный угол аспекта №"+(i+1)+" должен быть числом от 0° до 180°.");
  }
  const now=calculateGeocentricPositions(progressedInstant(natal.getTime(),target.getTime())).positions;
  const future=calculateGeocentricPositions(progressedInstant(natal.getTime(),target.getTime()+probeDays*DAY_MS)).positions;
  return Object.freeze((aspects||[]).map(a=>{
    const n=base[a.natalPlanet]?.longitude;
    const p0=now[a.progressedPlanet]?.longitude,p1=future[a.progressedPlanet]?.longitude;
    if(!Number.isFinite(n)||!Number.isFinite(p0)||!Number.isFinite(p1))return Object.freeze({...a,motion:"не определена",orbChange:null});
    const targetAngle=a.exactAngle;
    const orb0=Math.abs(separation(p0,n)-targetAngle);
    const orb1=Math.abs(separation(p1,n)-targetAngle);
    const change=orb1-orb0;
    const motion=Math.abs(change)<0.00001?"почти точный аспект":change<0?"сходящийся":"расходящийся";
    return Object.freeze({...a,motion,orbChange:Number(change.toFixed(5)),probeDays});
  }));
}
