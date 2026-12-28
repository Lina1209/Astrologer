/**
 * Swiss Ephemeris adapter (AGPL-3.0).
 *
 * This module deliberately keeps the new engine behind an asynchronous API:
 * the WebAssembly runtime and its bundled ephemeris files must be initialized
 * before any chart calculation. Existing Astronomy Engine callers are not
 * silently switched until their call graph has been migrated and verified.
 */
import SwissEph from "swisseph-wasm";

let enginePromise;

export function initializeSwissEphemeris() {
  if (!enginePromise) {
    enginePromise = (async () => {
      const engine = new SwissEph();
      await engine.initSwissEph();
      return engine;
    })().catch(error => {
      enginePromise = undefined;
      throw error;
    });
  }
  return enginePromise;
}

const PLANETS = Object.freeze([
  ["Солнце", "SE_SUN"],
  ["Луна", "SE_MOON"],
  ["Меркурий", "SE_MERCURY"],
  ["Венера", "SE_VENUS"],
  ["Марс", "SE_MARS"],
  ["Юпитер", "SE_JUPITER"],
  ["Сатурн", "SE_SATURN"],
  ["Уран", "SE_URANUS"],
  ["Нептун", "SE_NEPTUNE"],
  ["Плутон", "SE_PLUTO"]
]);

function toJulianDay(engine, input) {
  const date = input instanceof Date ? input : new Date(input);
  if (!Number.isFinite(date.getTime())) {
    throw new TypeError("Укажите корректную дату и время.");
  }
  const hour = date.getUTCHours()
    + date.getUTCMinutes() / 60
    + date.getUTCSeconds() / 3600
    + date.getUTCMilliseconds() / 3_600_000;
  return engine.julday(
    date.getUTCFullYear(),
    date.getUTCMonth() + 1,
    date.getUTCDate(),
    hour
  );
}

function calculatePoint(engine, jd, body, name) {
  const flags = engine.SEFLG_SWIEPH | engine.SEFLG_SPEED;
  const result = engine.calc_ut_ex(jd, body, flags);
  if ((result.retflag & engine.SEFLG_MOSEPH) !== 0) {
    throw new Error(
      "Для «" + name + "» Swiss Ephemeris-файл не найден; Moshier fallback запрещён."
      + (result.warning ? " " + result.warning : "")
    );
  }
  const [longitude, latitude, distance, speed, latitudeSpeed, distanceSpeed] = result.xx;
  if (![longitude, latitude, distance, speed].every(Number.isFinite)) {
    throw new Error("Swiss Ephemeris вернул некорректные координаты для «" + name + "».");
  }
  return Object.freeze({
    longitude: ((longitude % 360) + 360) % 360,
    latitude,
    distance,
    speed,
    retrograde: speed < 0,
    latitudeSpeed,
    distanceSpeed,
    coordinateSystem: "геоцентрическая эклиптическая долгота, Swiss Ephemeris",
    method: "Swiss Ephemeris 2.10.03, SEFLG_SWIEPH | SEFLG_SPEED"
  });
}

/**
 * Calculate geocentric planetary positions from an absolute instant.
 * The bundled Swiss Ephemeris files cover approximately 1800–2400 CE.
 * A Moshier fallback is treated as an error to prevent silent precision loss.
 */
export async function calculateSwissGeocentricPositions(input) {
  const engine = await initializeSwissEphemeris();
  const jd = toJulianDay(engine, input);
  const positions = {};
  for (const [name, constant] of PLANETS) {
    positions[name] = calculatePoint(engine, jd, engine[constant], name);
  }
  const additional = [
    ["Северный узел", "SE_MEAN_NODE"],
    ["Истинный Северный узел", "SE_TRUE_NODE"],
    ["Лилит (средний апогей)", "SE_MEAN_APOG"],
    ["Лилит (истинный апогей)", "SE_OSCU_APOG"],
    ["Хирон", "SE_CHIRON"],
    ["Церера", "SE_CERES"],
    ["Паллада", "SE_PALLAS"],
    ["Юнона", "SE_JUNO"],
    ["Веста", "SE_VESTA"]
  ];
  for (const [name, constant] of additional) {
    positions[name] = calculatePoint(engine, jd, engine[constant], name);
  }
  for (const [north, south] of [
    ["Северный узел", "Южный узел"],
    ["Истинный Северный узел", "Истинный Южный узел"]
  ]) {
    const p = positions[north];
    positions[south] = Object.freeze({
      ...p,
      longitude: (p.longitude + 180) % 360,
      method: p.method + "; противоположная точка северного узла"
    });
  }
  return Object.freeze({
    instant: new Date(input instanceof Date ? input.getTime() : new Date(input).getTime()).toISOString(),
    julianDayUT: jd,
    positions: Object.freeze(positions),
    source: "Swiss Ephemeris 2.10.03 via swisseph-wasm 1.1.0",
    ephemeris: "Swiss Ephemeris files; Moshier fallback rejected",
    engineVersion: engine.version()
  });
}

/** Calculate houses and angles with the selected Swiss Ephemeris house code. */
export async function calculateSwissHouses(input, latitude, longitude, houseSystem = "P") {
  if (![latitude, longitude].every(Number.isFinite)
      || latitude < -90 || latitude > 90
      || longitude < -180 || longitude > 180) {
    throw new RangeError("Нужны корректные географические координаты.");
  }
  if (typeof houseSystem !== "string" || !/^[A-Za-z]$/.test(houseSystem)) {
    throw new TypeError("Система домов должна быть задана однобуквенным кодом Swiss Ephemeris.");
  }
  const engine = await initializeSwissEphemeris();
  const jd = toJulianDay(engine, input);
  const { cusps, ascmc } = engine.houses(jd, latitude, longitude, houseSystem);
  if (!cusps || !ascmc || !Number.isFinite(ascmc[0]) || !Number.isFinite(ascmc[1])) {
    throw new Error("Swiss Ephemeris не смог рассчитать углы и куспиды для этих данных.");
  }
  const houseCusps = Array.from({ length: 12 }, (_, index) => cusps[index + 1]);
  if (houseCusps.some(value => !Number.isFinite(value))) {
    throw new Error("Swiss Ephemeris вернул неполный набор куспидов.");
  }
  return Object.freeze({
    system: houseSystem,
    cusps: Object.freeze(houseCusps),
    angles: Object.freeze({
      ascendant: ascmc[0],
      midheaven: ascmc[1],
      descendant: (ascmc[0] + 180) % 360,
      imumCoeli: (ascmc[1] + 180) % 360,
      vertex: Number.isFinite(ascmc[3]) ? ascmc[3] : null
    }),
    julianDayUT: jd,
    source: "Swiss Ephemeris 2.10.03 via swisseph-wasm 1.1.0"
  });
}
