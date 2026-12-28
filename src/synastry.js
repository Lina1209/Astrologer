/**
 * Synastry comparison for two independently calculated natal charts.
 * It consumes longitudes and house cusps; it does not calculate birth charts.
 */
import { ASPECTS, norm } from "./astro-math.js";
import { houseOf } from "./interpretations.js";

const PLANETS = Object.freeze(["Солнце","Луна","Меркурий","Венера","Марс","Юпитер","Сатурн","Уран","Нептун","Плутон","Северный узел","Южный узел","Истинный Северный узел","Истинный Южный узел","Лилит (средний апогей)","Средний лунный перигей","Лилит (истинный апогей)","Селена (гипотетическая h56)","Хирон","Фол","Церера","Паллада","Юнона","Веста"]);
const separation = (a,b) => {
  const delta=Math.abs(norm(a)-norm(b));
  return Math.min(delta,360-delta);
};
function readPlanets(chart,label){
  if(!chart || typeof chart!=="object") throw new TypeError("Не передана карта: "+label+".");
  const result=Object.entries(chart).filter(([name,item])=>PLANETS.includes(name)&&Number.isFinite(item?.longitude));
  if(!result.length) throw new RangeError("В карте "+label+" нет корректных долгот планет.");
  return result;
}
function overlay(source,targetCusps,sourceName,targetName){
  return source.map(([planet,item])=>Object.freeze({
    planet,longitude:item.longitude,
    house:houseOf(item.longitude,targetCusps),
    from:sourceName,to:targetName
  }));
}
export function calculateSynastry({
  personA,personB,cuspsA=[],cuspsB=[],customOrbs={}
}={}){
  const a=readPlanets(personA,"A"),b=readPlanets(personB,"B");
  const interAspects=[];
  for(const [planetA,itemA] of a) for(const [planetB,itemB] of b){
    const angle=separation(itemA.longitude,itemB.longitude);
    for(const aspect of ASPECTS){
      const orb=Math.abs(angle-aspect.angle);
      const limit=customOrbs[aspect.name]??aspect.orb;
      if(orb<=limit){
        interAspects.push(Object.freeze({
          planetA,planetB,name:aspect.name,symbol:aspect.symbol,
          exactAngle:aspect.angle,separation:Number(angle.toFixed(4)),
          orb:Number(orb.toFixed(4))
        }));
        break;
      }
    }
  }
  interAspects.sort((x,y)=>x.orb-y.orb);
  return Object.freeze({
    interAspects:Object.freeze(interAspects),
    aInB:Object.freeze(overlay(a,cuspsB,"A","B")),
    bInA:Object.freeze(overlay(b,cuspsA,"B","A")),
    limitations:Object.freeze([
      "Синастрия сравнивает переданные долготы планет, средних/истинных узлов и обоих определений лунного апогея двух натальных карт; корректность исходных дат, времени, часовых поясов и координат проверяется отдельно.",
      "Попадание планеты в дом определяется только при наличии 12 корректных куспидов принимающей карты.",
      "Не выполняется композит, midpoint-карта, динамика отношений или психологический диагноз.",
      "Астрологическая совместимость не является научно подтверждённой оценкой отношений."
    ])
  });
}
