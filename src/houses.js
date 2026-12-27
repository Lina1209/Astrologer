/**
 * Angles and supported house systems.
 * Uses apparent sidereal time (GAST), true obliquity of date and spherical-astronomy formulae.
 * Placidus/Koch/Regiomontanus are deliberately not approximated here.
 */
import { norm } from "./astro-math.js";
import { AstroTime, SiderealTime, e_tilt } from "astronomy-engine";

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
function absoluteDate(value) {
  if (typeof value === "string" && !/(?:Z|[+-]\d{2}:\d{2})$/i.test(value)) {
    throw new TypeError("Строковая дата должна содержать часовой пояс (Z или ±HH:MM).");
  }
  const date = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError("Укажите корректный момент UTC.");
  return date;
}
function localApparentSiderealFrame(date, longitude) {
  const time = new AstroTime(date);
  // Astronomy Engine returns Greenwich Apparent Sidereal Time (GAST) in hours.
  const ramc = norm(SiderealTime(time) * 15 + longitude);
  // Match the true ecliptic-of-date frame used by the planetary ephemeris.
  const obliquity = e_tilt(time).tobl;
  return { ramc, obliquity };
}

function eclipticAscendant(ramcDeg, latitudeDeg, obliquityDeg) {
  const theta = ramcDeg * DEG;
  const phi = latitudeDeg * DEG;
  const epsilon = obliquityDeg * DEG;
  // Intersect the local horizon plane (zenith normal) with the ecliptic plane.
  // A vector cross product avoids the branch/selection failure of the compact
  // atan2 formula at high latitudes.
  const zenith = [
    Math.cos(phi) * Math.cos(theta),
    Math.cos(phi) * Math.sin(theta),
    Math.sin(phi)
  ];
  const eclipticPole = [0, -Math.sin(epsilon), Math.cos(epsilon)];
  const point = [
    zenith[1] * eclipticPole[2] - zenith[2] * eclipticPole[1],
    zenith[2] * eclipticPole[0] - zenith[0] * eclipticPole[2],
    zenith[0] * eclipticPole[1] - zenith[1] * eclipticPole[0]
  ];
  const magnitude = Math.hypot(...point);
  if (magnitude < 1e-12) {
    throw new RangeError("Ascendant не определён: эклиптика совпадает с местным горизонтом.");
  }
  for (let i = 0; i < 3; i++) point[i] /= magnitude;

  const east = [-Math.sin(theta), Math.cos(theta), 0];
  const eastProjection = point.reduce((sum, value, i) => sum + value * east[i], 0);
  if (eastProjection < 0) for (let i = 0; i < 3; i++) point[i] *= -1;

  // Rotate the equatorial vector back into the ecliptic plane (beta = 0).
  const eclipticY = point[1] * Math.cos(epsilon) + point[2] * Math.sin(epsilon);
  return norm(Math.atan2(eclipticY, point[0]) * RAD);
}

function eclipticMidheaven(ramcDeg, obliquityDeg) {
  const theta = ramcDeg * DEG;
  const epsilon = obliquityDeg * DEG;
  return norm(Math.atan2(Math.sin(theta), Math.cos(theta) * Math.cos(epsilon)) * RAD);
}

/**
 * @param {{instant: Date|string, latitude:number, longitude:number, houseSystem?:string}} input
 * Longitude is east-positive. instant must be an absolute UTC instant.
 * Equal and whole-sign houses support all non-polar geographic latitudes.
 */
export function calculateAnglesAndHouses({ instant, latitude, longitude, houseSystem = "equal" }) {
  const date = absoluteDate(instant);
  if (!Number.isFinite(latitude) || latitude <= -90 || latitude >= 90) {
    throw new RangeError("Для расчёта углов широта должна быть строго между −90° и +90°.");
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw new RangeError("Долгота должна быть от −180° до +180°; восточная долгота положительная.");
  }
  if (!["equal", "whole-sign"].includes(houseSystem)) {
    throw new RangeError("Пока поддерживаются только равнодомная система и целые знаки. Плацидус, Кох и Региомонтан не подменяются приближённым расчётом.");
  }

  const { ramc, obliquity } = localApparentSiderealFrame(date, longitude);
  const ascendant = eclipticAscendant(ramc, latitude, obliquity);
  const midheaven = eclipticMidheaven(ramc, obliquity);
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
      "Используются GAST и истинный наклон эклиптики даты из Astronomy Engine; UT1 приближён UTC в используемой библиотеке.",
      "Равнодомная система отсчитывается от Asc; целые знаки — от начала знака Asc.",
      "Плацидус, Кох и Региомонтан пока не реализованы."
    ])
  });
}

/**
 * Calculates the Vertex and Part of Fortune from the local sidereal frame.
 * The Vertex is the western intersection of the ecliptic and prime vertical.
 * Fortune uses the traditional day/night formula and geometric solar altitude.
 */
export function calculateSensitivePoints({ instant, latitude, longitude, ascendant, sunLongitude, moonLongitude }) {
  const date = absoluteDate(instant);
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) throw new RangeError("Широта должна быть от −90° до +90°.");
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) throw new RangeError("Долгота должна быть от −180° до +180°.");
  for (const [name, value] of [["Ascendant", ascendant], ["Солнце", sunLongitude], ["Луна", moonLongitude]]) {
    if (!Number.isFinite(value)) throw new TypeError("Не задана корректная долгота: " + name + ".");
    if (value < 0 || value >= 360) throw new RangeError(name + " должен быть в диапазоне от 0° до 360°.");
  }

  const { ramc, obliquity } = localApparentSiderealFrame(date, longitude);
  const theta = ramc * DEG;
  const phi = latitude * DEG;
  const epsilon = obliquity * DEG;

  // Normal to the local prime-vertical plane (local north), in equatorial XYZ.
  const primeVerticalNormal = [
    -Math.sin(phi) * Math.cos(theta),
    -Math.sin(phi) * Math.sin(theta),
    Math.cos(phi)
  ];
  // North ecliptic pole in equatorial XYZ.
  const eclipticNormal = [0, -Math.sin(epsilon), Math.cos(epsilon)];
  const intersection = [
    primeVerticalNormal[1] * eclipticNormal[2] - primeVerticalNormal[2] * eclipticNormal[1],
    primeVerticalNormal[2] * eclipticNormal[0] - primeVerticalNormal[0] * eclipticNormal[2],
    primeVerticalNormal[0] * eclipticNormal[1] - primeVerticalNormal[1] * eclipticNormal[0]
  ];
  const norm3 = Math.hypot(...intersection);
  if (norm3 < 1e-12) throw new RangeError("В этой геометрии Vertex не определён.");
  const equatorial = intersection.map(v => v / norm3);
  const east = [-Math.sin(theta), Math.cos(theta), 0];
  const eastComponent = equatorial.reduce((sum, v, i) => sum + v * east[i], 0);
  // Select the western of the antipodal intersections.
  if (eastComponent > 0) for (let i = 0; i < 3; i++) equatorial[i] *= -1;
  const eclipticY = Math.cos(epsilon) * equatorial[1] + Math.sin(epsilon) * equatorial[2];
  const vertex = norm(Math.atan2(eclipticY, equatorial[0]) * RAD);

  // Convert the Sun's ecliptic longitude to equatorial right ascension/declination.
  const lambda = norm(sunLongitude) * DEG;
  const sunRa = Math.atan2(Math.cos(epsilon) * Math.sin(lambda), Math.cos(lambda));
  const sunDec = Math.asin(Math.sin(epsilon) * Math.sin(lambda));
  const hourAngle = theta - sunRa;
  const sinAltitude = Math.sin(phi) * Math.sin(sunDec) +
    Math.cos(phi) * Math.cos(sunDec) * Math.cos(hourAngle);
  const solarAltitude = Math.asin(Math.max(-1, Math.min(1, sinAltitude))) * RAD;
  const sect = solarAltitude > 0 ? "day" : solarAltitude < 0 ? "night" : "horizon";
  const partOfFortune = norm(sect === "night"
    ? ascendant + sunLongitude - moonLongitude
    : ascendant + moonLongitude - sunLongitude);

  return Object.freeze({
    vertex,
    partOfFortune,
    sect,
    solarAltitude,
    ramc,
    method: "Vertex: пересечение эклиптики с западной половиной первого вертикала; Парс Фортуны: традиционная формула дня/ночи",
    limitations: Object.freeze([
      "Используются GAST и истинный наклон эклиптики даты из Astronomy Engine.",
      "Дневная/ночная формула выбирается по геометрической высоте Солнца над математическим горизонтом; рефракция и рельеф не учитываются.",
      "Парс Фортуны зависит от точности времени рождения, координат, Asc и лунно-солнечных долгот."
    ])
  });
}
