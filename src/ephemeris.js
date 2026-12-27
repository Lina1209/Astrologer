/**
 * Geocentric ecliptic positions from Astronomy Engine.
 * Longitudes are apparent geocentric ecliptic-of-date values in degrees.
 * This module does not calculate houses, angles, asteroids, or historical time zones.
 */
import {
  Body,
  GeoVector,
  Ecliptic,
  EclipticGeoMoon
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
const JULIAN_CENTURY_MS = 36525 * DAY_MS;
function meanAscendingNode(date) {
  const jd = date.getTime() / DAY_MS + 2440587.5;
  const t = (jd - 2451545.0) / 36525;
  return ((125.0445479 - 1934.1362891*t + 0.0020754*t*t + t*t*t/467441 - t*t*t*t/60616000) % 360 + 360) % 360;
}
const wrapSigned = angle => ((angle + 180) % 360 + 360) % 360 - 180;

function asDate(value) {
  const date = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError("Укажите корректную дату и время.");
  return date;
}

function longitudeFor(name, date) {
  if (name === "Северный узел") return meanAscendingNode(date);
  if (name === "Южный узел") return (meanAscendingNode(date) + 180) % 360;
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
  for (const name of ["Солнце", "Луна", ...Object.keys(BODY_MAP).filter(x => x !== "Солнце"), "Северный узел", "Южный узел"]) {
    const longitude = longitudeFor(name, date);
    const before = longitudeFor(name, new Date(date.getTime() - DAY_MS / 2));
    const after = longitudeFor(name, new Date(date.getTime() + DAY_MS / 2));
    const speed = wrapSigned(after - before);
    positions[name] = Object.freeze({
      longitude,
      speed,
      retrograde: speed < 0,
      coordinateSystem: "геоцентрическая эклиптическая долгота, эклиптика даты",
      method: name.includes("узел") ? "средний лунный узел, аналитическая формула" : "Astronomy Engine 2.1.19"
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
      "Северный и Южный узлы рассчитаны как средний узел по аналитической формуле; истинный узел с периодическими колебаниями не рассчитывается.",
      "Хирон, Лилит/апогей, Селена, Vertex и Парс Фортуны пока не рассчитываются."
    ])
  });
}
