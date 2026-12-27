/**
 * Geocentric ecliptic positions from Astronomy Engine.
 * Planet longitudes are apparent geocentric ecliptic-of-date values.
 * Lunar nodes and apsides use separately documented mean/osculating definitions.
 */
import {
  Body,
  GeoVector,
  Ecliptic,
  EclipticGeoMoon,
  AstroTime,
  GeoMoonState,
  Rotation_EQJ_ECT,
  RotateVector
} from "astronomy-engine";

export const BODY_MAP = Object.freeze({
  "Солнце": Body.Sun,
  "Меркурий": Body.Mercury,
  "Венера": Body.Venus,
  "Марс": Body.Mars,
  "Юпитер": Body.Jupiter,
  "Сатурн": Body.Saturn,
  "Уран": Body.Uranus,
  "Нептун": Body.Neptune,
  "Плутон": Body.Pluto
});

const DAY_MS = 86_400_000;
function meanAscendingNode(date) {
  const jd = 2451545.0 + new AstroTime(date).tt;
  const t = (jd - 2451545.0) / 36525;
  return ((125.0445479 - 1934.1362891*t + 0.0020754*t*t + t*t*t/467441 - t*t*t*t/60616000) % 360 + 360) % 360;
}
const wrapSigned = angle => ((angle + 180) % 360 + 360) % 360 - 180;
const DEG = Math.PI / 180;
const AU_KM = 149597870.7;
const MU_EARTH_MOON_AU_DAY2 = 403503.24187 * 86400 * 86400 / (AU_KM ** 3);

function meanLunarApogee(date) {
  const jdTT = 2451545.0 + new AstroTime(date).tt;
  const t = (jdTT - 2451545.0) / 36525;
  const t2=t*t,t3=t2*t,t4=t3*t;
  const meanLongitude=218.3164477+481267.88123421*t-0.0015786*t2+t3/538841-t4/65194000;
  const meanAnomaly=134.9633964+477198.8675055*t+0.0087414*t2+t3/69699-t4/14712000;
  const node=meanAscendingNode(date);
  const inclination=5.1454*DEG;
  const argument=((meanLongitude-meanAnomaly+180-node)%360+360)%360*DEG;
  const omega=node*DEG;
  const x=Math.cos(omega)*Math.cos(argument)-Math.sin(omega)*Math.sin(argument)*Math.cos(inclination);
  const y=Math.sin(omega)*Math.cos(argument)+Math.cos(omega)*Math.sin(argument)*Math.cos(inclination);
  const z=Math.sin(argument)*Math.sin(inclination);
  return {longitude:((Math.atan2(y,x)/DEG)%360+360)%360,latitude:Math.asin(z)*180/Math.PI};
}

// Swiss Ephemeris seorbel.txt h56 published geocentric hypothetical orbit.
const SELENA_H56 = Object.freeze({
  epochJdTT:2451545.0,
  meanAnomalyAtEpoch:242.2205555,
  semiMajorAxisAu:0.05279142865925,
  eccentricity:0
});
function hypotheticalSelenaH56(date) {
  const jdTT = 2451545.0 + new AstroTime(date).tt;
  const meanMotion = Math.sqrt(MU_EARTH_MOON_AU_DAY2 / (SELENA_H56.semiMajorAxisAu ** 3));
  const meanAnomaly = SELENA_H56.meanAnomalyAtEpoch * DEG + meanMotion * (jdTT - SELENA_H56.epochJdTT);
  return { longitude: ((meanAnomaly / DEG) % 360 + 360) % 360, latitude: 0 };
}

function cross(a,b){return {x:a.y*b.z-a.z*b.y,y:a.z*b.x-a.x*b.z,z:a.x*b.y-a.y*b.x};}
function lunarOsculatingPoints(date) {
  const state=GeoMoonState(date);
  const r={x:state.x,y:state.y,z:state.z},v={x:state.vx,y:state.vy,z:state.vz};
  const rmag=Math.hypot(r.x,r.y,r.z);
  const h=cross(r,v),hmag=Math.hypot(h.x,h.y,h.z);
  if(!Number.isFinite(rmag)||!Number.isFinite(hmag)||rmag===0||hmag===0)throw new RangeError("Не удалось определить мгновенную орбиту Луны.");
  const rotation=Rotation_EQJ_ECT(date);
  // Express angular momentum in the true ecliptic-of-date frame before finding its intersection with that ecliptic.
  const hEcliptic=RotateVector(rotation,h);
  const node={x:-hEcliptic.y,y:hEcliptic.x,z:0};
  const nmag=Math.hypot(node.x,node.y,node.z);
  if(nmag<1e-14)throw new RangeError("Истинный лунный узел не определён для этой геометрии.");
  const eccentricity=cross(v,h);
  const e={x:eccentricity.x/MU_EARTH_MOON_AU_DAY2-r.x/rmag,y:eccentricity.y/MU_EARTH_MOON_AU_DAY2-r.y/rmag,z:eccentricity.z/MU_EARTH_MOON_AU_DAY2-r.z/rmag};
  const emag=Math.hypot(e.x,e.y,e.z);
  if(!Number.isFinite(emag)||emag<1e-10)throw new RangeError("Осцулирующий лунный апогей неустойчиво определён.");
  const nodeEcl=node,apogeeEcl=RotateVector(rotation,{x:-e.x,y:-e.y,z:-e.z});
  const nodeLongitude=(Math.atan2(nodeEcl.y,nodeEcl.x)/DEG+360)%360;
  const apogeeLongitude=(Math.atan2(apogeeEcl.y,apogeeEcl.x)/DEG+360)%360;
  return {
    "Истинный Северный узел":{longitude:nodeLongitude,latitude:0},
    "Истинный Южный узел":{longitude:(nodeLongitude+180)%360,latitude:0},
    "Лилит (истинный апогей)":{longitude:apogeeLongitude,latitude:Math.atan2(apogeeEcl.z,Math.hypot(apogeeEcl.x,apogeeEcl.y))/DEG}
  };
}


function asDate(value) {
  const date = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError("Укажите корректную дату и время.");
  return date;
}

function longitudeFor(name, date) {
  if (name === "Северный узел") return meanAscendingNode(date);
  if (name === "Южный узел") return (meanAscendingNode(date) + 180) % 360;
  if (name === "Лилит (средний апогей)") return meanLunarApogee(date).longitude;
  if (name === "Средний лунный перигей") return (meanLunarApogee(date).longitude + 180) % 360;
  if (name === "Селена (гипотетическая h56)") return hypotheticalSelenaH56(date).longitude;
  if (["Истинный Северный узел", "Истинный Южный узел", "Лилит (истинный апогей)"].includes(name)) {
    return lunarOsculatingPoints(date)[name].longitude;
  }
  if (name === "Луна") return EclipticGeoMoon(date).lon;
  const vector = GeoVector(BODY_MAP[name], date, true);
  return Ecliptic(vector).elon;
}

/**
 * Calculates geocentric ecliptic longitudes and approximate daily speed.
 * Input must already be an absolute instant (UTC Date/ISO string with Z or offset).
 */
export function calculateGeocentricPositions(input) {
  const date = asDate(input);
  const positions = {};
  for (const name of ["Солнце", "Луна", ...Object.keys(BODY_MAP).filter(x => x !== "Солнце"), "Северный узел", "Южный узел", "Истинный Северный узел", "Истинный Южный узел", "Лилит (средний апогей)", "Средний лунный перигей", "Лилит (истинный апогей)", "Селена (гипотетическая h56)"]) {
    const longitude = longitudeFor(name, date);
    const before = longitudeFor(name, new Date(date.getTime() - DAY_MS / 2));
    const after = longitudeFor(name, new Date(date.getTime() + DAY_MS / 2));
    const speed = wrapSigned(after - before);
    positions[name] = Object.freeze({
      longitude,
      speed,
      retrograde: speed < 0,
      coordinateSystem: "геоцентрическая эклиптическая долгота, эклиптика даты",
      latitude: name === "Лилит (средний апогей)" ? meanLunarApogee(date).latitude : name === "Средний лунный перигей" ? -meanLunarApogee(date).latitude : (name === "Лилит (истинный апогей)" ? lunarOsculatingPoints(date)[name].latitude : 0),
      method: name === "Северный узел" || name === "Южный узел" ? "средний лунный узел, аналитическая формула" : name === "Истинный Северный узел" || name === "Истинный Южный узел" ? "истинный осцулирующий узел по вектору момента импульса GeoMoonState" : name === "Лилит (средний апогей)" ? "средний лунный апогей по полиномам Meeus, глава 47, с проекцией наклонённой орбиты" : name === "Средний лунный перигей" ? "точка, противоположная среднему лунному апогею; долгота +180°, широта инвертирована" : name === "Лилит (истинный апогей)" ? "осцулирующий апогей по вектору эксцентриситета GeoMoonState" : name === "Селена (гипотетическая h56)" ? "гипотетическая геоцентрическая точка h56 по опубликованным орбитальным элементам Swiss Ephemeris; не физическое небесное тело" : "Astronomy Engine 2.1.19"
    });
  }
  return Object.freeze({
    instant: date.toISOString(),
    positions: Object.freeze(positions),
    source: "Astronomy Engine 2.1.19",
    limitations: Object.freeze([
      "Дома и углы карты не рассчитываются.",
      "Исторический часовой пояс должен быть определён до передачи UTC-момента.",
      "Скорость — центральная численная оценка за интервал около суток.",
      "Средние узлы рассчитаны аналитически; истинные узлы — осцулирующие пересечения мгновенной плоскости лунной орбиты с эклиптикой.",
      "Средняя Лилит использует сокращённые полиномы Meeus с проекцией наклонённой средней орбиты; это не полная реализация Swiss Ephemeris.",
      "Средний лунный перигей показан отдельно как геометрически противоположная точка среднего апогея; его название не означает гипотетическую Селену h56.",
      "Истинная Лилит — осцулирующий апогей по вектору эксцентриситета и чувствительна к качеству эфемериды скорости Луны.",
      "Хирон пока не рассчитывается: для него требуется отдельная эфемерида и проверка лицензионных условий. Селена h56 — отдельная гипотетическая точка, не физическое тело."
    ])
  });
}
