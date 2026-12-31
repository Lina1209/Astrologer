/**
 * House cusps, chart angles and sensitive points from Swiss Ephemeris 3.02.00.
 * The UI currently exposes Equal, Whole Sign and Placidus; other Swiss house systems
 * are supported by the adapter but must be enabled only after product tests.
 */
import { norm } from "./astro-math.js";
import { calculateSwissHousesSync, swissEphemeris } from "./swiss-ephemeris.js";

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;

function absoluteDate(value) {
  const date = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError("Укажите корректный момент UTC.");
  if (typeof value === "string" && !/(?:Z|[+-]\d{2}:\d{2})$/i.test(value)) {
    throw new TypeError("Строковая дата должна содержать часовой пояс (Z или ±HH:MM).");
  }
  return date;
}

/**
 * @param {{instant: Date|string, latitude:number, longitude:number, houseSystem?:string}} input
 * Longitude is east-positive. instant must be an absolute UTC instant.
 */
export function calculateAnglesAndHouses({ instant, latitude, longitude, houseSystem = "equal" }) {
  const date = absoluteDate(instant);
  if (!Number.isFinite(latitude) || latitude <= -90 || latitude >= 90) {
    throw new RangeError("Для расчёта углов широта должна быть строго между −90° и +90°.");
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw new RangeError("Долгота должна быть от −180° до +180°; восточная долгота положительная.");
  }
  const systemCodes = {
    equal: "E",
    "whole-sign": "W",
    placidus: "P",
    koch: "K",
    regiomontanus: "R"
  };
  const code = systemCodes[houseSystem];
  if (!code) {
    throw new RangeError("Выбрана неизвестная или пока не включённая система домов. Доступны целые знаки, равнодомная система, Плацидус, Кох и Региомонтан.");
  }

  const result = calculateSwissHousesSync(date, latitude, longitude, code);
  if (houseSystem === "koch" && result.polarFallback) {
    throw new RangeError("Система Кох не рассчитывается за полярным кругом; Swiss Ephemeris предложил Porphyry fallback, который не применяется автоматически.");
  }
  return Object.freeze({
    instant: result.instant,
    ramc: result.angles.ramc,
    ascendant: result.angles.ascendant,
    descendant: result.angles.descendant,
    midheaven: result.angles.midheaven,
    imumCoeli: result.angles.imumCoeli,
    vertex: result.angles.vertex,
    houseSystem,
    houseSystemCode: code,
    houseSystemName: result.systemName,
    effectiveHouseSystem: result.effectiveSystem,
    polarFallback: result.polarFallback,
    julianDayUT: result.julianDayUT,
    julianDayTT: result.julianDayTT,
    cusps: result.cusps,
    source: result.source,
    returnFlag: result.returnFlag,
    warning: result.warning,
    limitations: Object.freeze([
      "Куспиды, Ascendant, MC, Vertex и ARMC рассчитаны Swiss Ephemeris 3.02.00.",
      "Равнодомная система использует код E; целые знаки — W; Плацидус — P; Кох — K; Региомонтан — R.",
      "Для Плацидуса за полярным кругом Swiss Ephemeris может явно вернуть куспиды Порфирия с ERR и предупреждением; такой fallback помечается. Кох математически не рассчитывается за полярным кругом и при невозможной геометрии возвращает ошибку. Региомонтан рассчитывается отдельно по коду R."
    ])
  });
}

/**
 * Calculates Vertex and Part of Fortune from Swiss Ephemeris chart geometry.
 * The Vertex is taken from houses_ex2; solar altitude uses equatorial Sun
 * coordinates and the same ARMC returned for the selected UTC instant.
 */
export function calculateSensitivePoints({ instant, latitude, longitude, ascendant, sunLongitude, moonLongitude }) {
  const date = absoluteDate(instant);
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) throw new RangeError("Широта должна быть от −90° до +90°.");
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) throw new RangeError("Долгота должна быть от −180° до +180°.");
  for (const [name, value] of [["Ascendant", ascendant], ["Солнце", sunLongitude], ["Луна", moonLongitude]]) {
    if (!Number.isFinite(value)) throw new TypeError("Не задана корректная долгота: " + name + ".");
    if (value < 0 || value >= 360) throw new RangeError(name + " должен быть в диапазоне от 0° до 360°.");
  }

  const frame = calculateSwissHousesSync(date, latitude, longitude, "E");
  const vertex = frame.angles.vertex;
  const ramc = frame.angles.ramc;
  if (!Number.isFinite(vertex) || !Number.isFinite(ramc)) {
    throw new RangeError("Swiss Ephemeris не вернул Vertex или ARMC для этой геометрии.");
  }
  const sun = swissEphemeris.calc_ut(
    frame.julianDayUT,
    swissEphemeris.SE_SUN,
    swissEphemeris.SEFLG_SWIEPH | swissEphemeris.SEFLG_SPEED | swissEphemeris.SEFLG_EQUATORIAL
  );
  if (sun.retflag === swissEphemeris.ERR) {
    throw new Error(sun.serr || "Swiss Ephemeris не смог рассчитать экваториальные координаты Солнца.");
  }
  const rightAscension = sun.xx[0] * DEG;
  const declination = sun.xx[1] * DEG;
  const theta = ramc * DEG;
  const phi = latitude * DEG;
  const hourAngle = theta - rightAscension;
  const sinAltitude = Math.sin(phi) * Math.sin(declination)
    + Math.cos(phi) * Math.cos(declination) * Math.cos(hourAngle);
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
    method: "Vertex из Swiss Ephemeris houses_ex2; Парс Фортуны по традиционной формуле дня/ночи и геометрической высоте Солнца",
    limitations: Object.freeze([
      "Vertex, ARMC и экваториальные координаты Солнца рассчитаны Swiss Ephemeris 3.02.00.",
      "Дневная/ночная формула выбирается по геометрической высоте Солнца над математическим горизонтом; рефракция и рельеф не учитываются.",
      "Парс Фортуны зависит от точности времени рождения, координат, Asc и лунно-солнечных долгот."
    ])
  });
}
