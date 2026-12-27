/**
 * Angles and supported house systems.
 * Uses standard mean sidereal-time and spherical-astronomy formulae.
 * Placidus/Koch/Regiomontanus are deliberately not approximated here.
 */
import { norm } from "./astro-math.js";

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
const OBLIQUITY_DEG = 23.4392911;

function julianDate(date) {
  return date.getTime() / 86400000 + 2440587.5;
}

function meanSiderealTimeDegrees(date) {
  const jd = julianDate(date);
  const t = (jd - 2451545.0) / 36525;
  const gmst = 280.46061837
    + 360.98564736629 * (jd - 2451545.0)
    + 0.000387933 * t * t
    - (t * t * t) / 38710000;
  return norm(gmst);
}

function eclipticAscendant(ramcDeg, latitudeDeg) {
  const theta = ramcDeg * DEG;
  const phi = latitudeDeg * DEG;
  const epsilon = OBLIQUITY_DEG * DEG;
  const y = -Math.cos(theta);
  const x = Math.sin(epsilon) * Math.tan(phi) + Math.cos(epsilon) * Math.sin(theta);
  return norm(Math.atan2(y, x) * RAD);
}

function eclipticMidheaven(ramcDeg) {
  const theta = ramcDeg * DEG;
  const epsilon = OBLIQUITY_DEG * DEG;
  return norm(Math.atan2(Math.sin(theta), Math.cos(theta) * Math.cos(epsilon)) * RAD);
}

/**
 * @param {{instant: Date|string, latitude:number, longitude:number, houseSystem?:string}} input
 * Longitude is east-positive. instant must be an absolute UTC instant.
 */
export function calculateAnglesAndHouses({ instant, latitude, longitude, houseSystem = "equal" }) {
  const date = instant instanceof Date ? new Date(instant.getTime()) : new Date(instant);
  if (!Number.isFinite(date.getTime())) throw new TypeError("Укажите корректный момент UTC.");
  if (!Number.isFinite(latitude) || latitude < -66 || latitude > 66) {
    throw new RangeError("Для расчёта углов широта должна быть от −66° до +66°.");
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw new RangeError("Долгота должна быть от −180° до +180°; восточная долгота положительная.");
  }
  if (!["equal", "whole-sign"].includes(houseSystem)) {
    throw new RangeError("Пока поддерживаются только равнодомная система и целые знаки. Плацидус, Кох и Региомонтан не подменяются приближённым расчётом.");
  }

  const ramc = norm(meanSiderealTimeDegrees(date) + longitude);
  const ascendant = eclipticAscendant(ramc, latitude);
  const midheaven = eclipticMidheaven(ramc);
  const ascSignStart = Math.floor(ascendant / 30) * 30;
  const cusps = Array.from({ length: 12 }, (_, i) =>
    houseSystem === "equal"
      ? norm(ascendant + i * 30)
      : norm(ascSignStart + i * 30)
  );

  return Object.freeze({
    instant: date.toISOString(),
    ramc,
    ascendant,
    descendant: norm(ascendant + 180),
    midheaven,
    imumCoeli: norm(midheaven + 180),
    houseSystem,
    cusps: Object.freeze(cusps),
    source: "Формулы среднего звёздного времени и сферической астрономии",
    limitations: Object.freeze([
      "Использовано среднее, а не видимое звёздное время.",
      "Наклон эклиптики задан фиксированным приближением.",
      "Равнодомная система отсчитывается от Asc; целые знаки — от начала знака Asc.",
      "Плацидус, Кох и Региомонтан пока не реализованы."
    ])
  });
}
