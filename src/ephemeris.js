/**
 * Geocentric ecliptic positions from Swiss Ephemeris 3.02.00.
 * Selena h56 remains a separately documented hypothetical orbital model.
 */
import { calculateSwissGeocentricPositionsSync } from "./swiss-ephemeris.js";
import {
  Body,
  GeoVector,
  Ecliptic,
  EclipticGeoMoon,
  AstroTime,
  e_tilt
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
/**
 * Convert spherical coordinates from the mean ecliptic/equinox of date to
 * the true ecliptic/equinox of date using Astronomy Engine's nutation matrix.
 * e_tilt dpsi/deps are in arcseconds; obliquities are in degrees.
 */
export function meanToTrueEcliptic(longitude, latitude, date) {
  if (![longitude, latitude].every(Number.isFinite) || Math.abs(latitude) > 90) throw new TypeError("Нужны корректные средние эклиптические координаты.");
  const tilt = e_tilt(new AstroTime(date));
  const lambda = longitude * DEG, beta = latitude * DEG;
  const eps0 = tilt.mobl * DEG, eps = tilt.tobl * DEG;
  const psi = tilt.dpsi * DEG / 3600;
  const x = Math.cos(beta)*Math.cos(lambda), y = Math.cos(beta)*Math.sin(lambda), z = Math.sin(beta);
  const cp = Math.cos(psi), sp = Math.sin(psi), c0 = Math.cos(eps0), s0 = Math.sin(eps0), ct = Math.cos(eps), st = Math.sin(eps);
  const xm=x, ym=y*c0-z*s0, zm=y*s0+z*c0;
  const xe=cp*xm+sp*ct*ym+sp*st*zm;
  const ye=-sp*c0*xm+(cp*c0*ct+s0*st)*ym+(cp*c0*st-s0*ct)*zm;
  const ze=-sp*s0*xm+(cp*s0*ct-c0*st)*ym+(cp*s0*st+c0*ct)*zm;
  const xt=xe, yt=ye*ct+ze*st, zt=-ye*st+ze*ct;
  return Object.freeze({longitude:((Math.atan2(yt,xt)/DEG)%360+360)%360,latitude:Math.atan2(zt,Math.hypot(xt,yt))/DEG});
}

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

function asDate(value) {
  const date = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError("Укажите корректную дату и время.");
  if (typeof value === "string" && !/(?:Z|[+-]\d{2}:\d{2})$/i.test(value)) {
    throw new TypeError("Строковая дата должна содержать часовой пояс (Z или ±HH:MM).");
  }
  return date;
}

function auxiliaryState(date, cache) {
  const key = date.getTime();
  if (!cache.has(key)) cache.set(key, {});
  return cache.get(key);
}
function longitudeFor(name, date, cache) {
  const aux = auxiliaryState(date, cache);
  if (name === "Северный узел") return meanToTrueEcliptic(meanAscendingNode(date), 0, date).longitude;
  if (name === "Южный узел") return meanToTrueEcliptic((meanAscendingNode(date)+180)%360, 0, date).longitude;
  if (name === "Лилит (средний апогей)" || name === "Средний лунный перигей") {
    aux.meanApogee ??= meanLunarApogee(date);
    const p = aux.meanApogee;
    return name === "Лилит (средний апогей)"
      ? meanToTrueEcliptic(p.longitude,p.latitude,date).longitude
      : meanToTrueEcliptic((p.longitude+180)%360,-p.latitude,date).longitude;
  }
  if (name === "Селена (гипотетическая h56)") return meanToTrueEcliptic(hypotheticalSelenaH56(date).longitude,0,date).longitude;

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
  const swiss = calculateSwissGeocentricPositionsSync(date);
  const positions = { ...swiss.positions };

  // Mean lunar perigee is the point opposite the Swiss Ephemeris mean apogee.
  const meanApogee = positions["Лилит (средний апогей)"];
  positions["Средний лунный перигей"] = Object.freeze({
    ...meanApogee,
    longitude: (meanApogee.longitude + 180) % 360,
    latitude: -meanApogee.latitude,
    latitudeSpeed: -meanApogee.latitudeSpeed,
    method: "Точка, противоположная среднему лунному апогею Swiss Ephemeris 3.02.00"
  });

  // Selena h56 is a hypothetical astrological point, not a physical body.
  // Preserve its separately documented published orbital-element model.
  const selenaCache = new Map();
  const selenaLongitude = longitudeFor("Селена (гипотетическая h56)", date, selenaCache);
  const selenaBefore = longitudeFor("Селена (гипотетическая h56)", new Date(date.getTime() - DAY_MS / 2), selenaCache);
  const selenaAfter = longitudeFor("Селена (гипотетическая h56)", new Date(date.getTime() + DAY_MS / 2), selenaCache);
  const selenaCoordinates = meanToTrueEcliptic(
    hypotheticalSelenaH56(date).longitude,
    0,
    date
  );
  positions["Селена (гипотетическая h56)"] = Object.freeze({
    longitude: selenaLongitude,
    latitude: selenaCoordinates.latitude,
    speed: wrapSigned(selenaAfter - selenaBefore),
    retrograde: wrapSigned(selenaAfter - selenaBefore) < 0,
    coordinateSystem: "геоцентрическая эклиптическая долгота, истинная эклиптика даты",
    method: "Гипотетическая геоцентрическая точка h56 по опубликованным орбитальным элементам; не физическое небесное тело"
  });

  const methods = {
    "Северный узел": "средний лунный узел по Swiss Ephemeris 3.02.00",
    "Южный узел": "Точка, противоположная среднему северному узлу Swiss Ephemeris 3.02.00",
    "Истинный Северный узел": "Истинный осциллирующий лунный узел SE_TRUE_NODE по Swiss Ephemeris 3.02.00, встроенные данные DE441-derived",
    "Истинный Южный узел": "Точка, противоположная истинному северному узлу SE_TRUE_NODE по Swiss Ephemeris 3.02.00",
    "Лилит (истинный апогей)": "Осциллирующий лунный апогей SE_OSCU_APOG по Swiss Ephemeris 3.02.00, встроенные данные DE441-derived",
    "Лилит (средний апогей)": "Средний лунный апогей SE_MEAN_APOG по Swiss Ephemeris 3.02.00",
    "Лилит (интерполированный естественный апогей)": "Интерполированный естественный лунный апогей SE_INTP_APOG по Swiss Ephemeris 3.02.00; отдельная модель, не средний и не осциллирующий апогей",
    "Приап (интерполированный лунный перигей)": "Интерполированный лунный перигей SE_INTP_PERG по Swiss Ephemeris 3.02.00; отдельная модель, не просто противоположная точка среднего апогея"
  };
  for (const [name, method] of Object.entries(methods)) {
    if (positions[name]) positions[name] = Object.freeze({ ...positions[name], method });
  }

  for (const [name, point] of Object.entries(positions)) {
    positions[name] = Object.freeze({
      ...point,
      coordinateSystem: "геоцентрическая эклиптическая долгота, истинная эклиптика даты"
    });
  }

  return Object.freeze({
    instant: swiss.instant,
    positions: Object.freeze(positions),
    source: "Swiss Ephemeris 3.02.00 via swe3wasm 3.2.0",
    engineVersion: swiss.engineVersion,
    ephemeris: swiss.ephemeris,
    builtInCoverage: swiss.builtInCoverage,
    limitations: Object.freeze([
      "Дома и углы карты рассчитываются отдельным модулем.",
      "Для дат вне встроенного диапазона 1200–2400 CE необходимо предварительно загрузить соответствующие официальные эфемеридные файлы .se3.",
      "Селена h56 — гипотетическая точка по опубликованным орбитальным элементам, а не физическое небесное тело.",
      "Истинные осциллирующие лунные узлы и апогей рассчитываются Swiss Ephemeris 3.02.00 (SE_TRUE_NODE/SE_OSCU_APOG) по встроенным данным DE441-derived; семь независимых эпох JPL Horizons за 1900–2100 гг. дали максимальные остатки 0.367 угл. секунды для узла, 17.784 угл. секунды по долготе и 1.576 угл. секунды по широте апогея. Это контрольные эпохи, а не гарантия одинаковой точности на всех датах."
    ])
  });
}
