/**
 * Swiss Ephemeris 3.02.00 browser adapter.
 *
 * Uses Astrodienst's official swe3wasm WebAssembly build. All calculations
 * are explicitly requested from Swiss Ephemeris files. Missing out-of-range
 * files are reported as errors. Built-in DE441-derived data covers 1200–2400 CE.
 */
import initSwe3 from "swe3wasm";

let enginePromise;

export function initializeSwissEphemeris() {
  if (!enginePromise) {
    enginePromise = initSwe3().catch(error => {
      enginePromise = undefined;
      throw error;
    });
  }
  return enginePromise;
}

// Top-level initialization keeps the existing chart APIs synchronous after
// the application module graph has loaded; no calculation runs before WASM is ready.
export const swissEphemeris = await initializeSwissEphemeris();

const PHOLUS_FILE = "ast5/se05145.se1";
const PHOLUS_FILE_SHA256 = "60ce5a60950d54fab2118541446bf90e8b7eb77a73397ace3610692e264bc704";

const PHOLUS_EPHEMERIS_STATUS = await (async () => {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return Object.freeze({
      loaded: false,
      source: "built-in",
      reason: "server-or-test-runtime",
      description: "Фол: встроенный SE_PHOLUS (старая орбита; отдельный файл не загружался)"
    });
  }

  const baseUrl = new URL("ephe/", document.baseURI).href;
  try {
    if (!Number.isInteger(swissEphemeris.SE_AST_OFFSET)) {
      throw new Error("Swiss Ephemeris не предоставляет SE_AST_OFFSET.");
    }
    const result = await swissEphemeris.load_ephe_files([PHOLUS_FILE], baseUrl);
    const loaded = result?.loaded || [];
    const failed = result?.failed || [];
    if (failed.length || !loaded.some(name => String(name).endsWith("se05145.se1"))) {
      throw new Error(
        "Файл " + PHOLUS_FILE + " не подтверждён загрузчиком: "
        + JSON.stringify({ loaded, failed })
      );
    }
    return Object.freeze({
      loaded: true,
      source: "numbered-asteroid",
      file: PHOLUS_FILE,
      sha256: PHOLUS_FILE_SHA256,
      url: new URL(PHOLUS_FILE, baseUrl).href,
      description: "Фол: номерной объект 5145 из проверенного файла " + PHOLUS_FILE
    });
  } catch (error) {
    return Object.freeze({
      loaded: false,
      source: "built-in",
      file: PHOLUS_FILE,
      sha256: PHOLUS_FILE_SHA256,
      error: String(error?.message || error),
      description: "Фол: встроенный SE_PHOLUS (старая орбита; номерной файл недоступен)"
    });
  }
})();

export function getPholusEphemerisStatus() {
  return PHOLUS_EPHEMERIS_STATUS;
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

// Swiss Ephemeris 3.02.00 house-system codes, case-sensitive (manual 15.4).
const HOUSE_SYSTEM_CODES = new Set([
  "B", "Y", "X", "H", "C", "F", "A", "E", "D", "N", "G",
  "I", "i", "K", "U", "M", "P", "T", "O", "L", "Q", "R", "S", "V", "W"
]);

const ADDITIONAL_BODIES = Object.freeze([
  ["Северный узел", "SE_MEAN_NODE"],
  ["Истинный Северный узел", "SE_TRUE_NODE"],
  ["Лилит (средний апогей)", "SE_MEAN_APOG"],
  ["Лилит (истинный апогей)", "SE_OSCU_APOG"],
  ["Лилит (интерполированный естественный апогей)", "SE_INTP_APOG"],
  ["Приап (интерполированный лунный перигей)", "SE_INTP_PERG"],
  ["Хирон", "SE_CHIRON"],
  ["Фол", "SE_PHOLUS"],
  ["Церера", "SE_CERES"],
  ["Паллада", "SE_PALLAS"],
  ["Юнона", "SE_JUNO"],
  ["Веста", "SE_VESTA"]
]);

function asDate(input) {
  const date = input instanceof Date ? new Date(input.getTime()) : new Date(input);
  if (!Number.isFinite(date.getTime())) {
    throw new TypeError("Укажите корректную дату и время.");
  }
  if (typeof input === "string" && !/(?:Z|[+-]\d{2}:\d{2})$/i.test(input)) {
    throw new TypeError("Строковая дата должна содержать часовой пояс (Z или ±HH:MM).");
  }
  return date;
}

/** Convert an absolute UTC instant into the UT1 and TT Julian days used by SE3. */
function julianDays(engine, input) {
  const date = asDate(input);
  const second = date.getUTCSeconds() + date.getUTCMilliseconds() / 1000;
  const result = engine.utc_to_jd(
    date.getUTCFullYear(),
    date.getUTCMonth() + 1,
    date.getUTCDate(),
    date.getUTCHours(),
    date.getUTCMinutes(),
    second,
    engine.SE_GREG_CAL
  );
  if (result.retflag === engine.ERR) {
    throw new Error(result.serr || "Swiss Ephemeris не смог преобразовать UTC в юлианскую дату.");
  }
  return Object.freeze({
    date,
    jdTT: result.dret[0],
    jdUT: result.dret[1]
  });
}

/** Return the true obliquity of date from Swiss Ephemeris' SE_ECL_NUT result. */
export function calculateSwissTrueObliquity(input) {
  const engine = swissEphemeris;
  const { jdUT } = julianDays(engine, input);
  const result = engine.calc_ut(jdUT, engine.SE_ECL_NUT, engine.SEFLG_SWIEPH);
  if (result.retflag === engine.ERR) {
    throw new Error(result.serr || "Swiss Ephemeris не смог рассчитать истинное наклонение эклиптики.");
  }
  const trueObliquity = result.xx[0];
  if (!Number.isFinite(trueObliquity) || trueObliquity <= 0 || trueObliquity >= 90) {
    throw new Error("Swiss Ephemeris вернул некорректное истинное наклонение эклиптики.");
  }
  return trueObliquity;
}

function calculatePoint(engine, jdUT, body, name, sourceNote = "") {
  const flags = engine.SEFLG_SWIEPH | engine.SEFLG_SPEED;
  const result = engine.calc_ut(jdUT, body, flags);
  if (result.retflag === engine.ERR) {
    throw new Error(result.serr || "Swiss Ephemeris не смог рассчитать «" + name + "».");
  }
  // In SE3 the return flag confirms the selected Swiss ephemeris mode.
  // Missing out-of-range files are reported as ERR by calc_ut(); do not
  // compare SEFLG_MOSEPH here because SE3 aliases its value with the
  // default ephemeris flag and that bit cannot distinguish the source.
  if ((result.retflag & engine.SEFLG_SWIEPH) === 0) {
    throw new Error(
      "Для «" + name + "» не подтверждён режим Swiss Ephemeris."
      + (result.serr ? " " + result.serr : "")
    );
  }
  if ((result.retflag & engine.SEFLG_SPEED) === 0) {
    throw new Error("Swiss Ephemeris не подтвердил расчёт скоростей для «" + name + "».");
  }
  const [longitude, latitude, distance, speed, latitudeSpeed, distanceSpeed] = result.xx;
  if (![longitude, latitude, distance, speed, latitudeSpeed, distanceSpeed].every(Number.isFinite)) {
    throw new Error("Swiss Ephemeris вернул неполные координаты или скорости для «" + name + "».");
  }
  if (latitude < -90 || latitude > 90) {
    throw new RangeError("Swiss Ephemeris вернул широту вне физического диапазона для «" + name + "»: " + latitude);
  }
  if (distance <= 0) {
    throw new RangeError("Swiss Ephemeris вернул неположительное расстояние для «" + name + "»: " + distance);
  }
  return Object.freeze({
    longitude: ((longitude % 360) + 360) % 360,
    latitude,
    distance,
    speed,
    retrograde: speed < 0,
    latitudeSpeed,
    distanceSpeed,
    coordinateSystem: "геоцентрическая эклиптическая долгота и широта даты",
    method: "Swiss Ephemeris 3.02.00, SEFLG_SWIEPH | SEFLG_SPEED" + (sourceNote ? "; " + sourceNote : "")
  });
}

/**
 * Calculate a geometric geocentric Cartesian state in the J2000 ICRS frame.
 * This is a dedicated validation path; chart-facing ecliptic positions remain unchanged.
 */
export function calculateSwissGeocentricCartesianIcrfSync(input, bodyName) {
  const entry = ADDITIONAL_BODIES.find(([name]) => name === bodyName
    && ["Хирон", "Фол", "Церера", "Паллада", "Юнона", "Веста"].includes(name));
  if (!entry) {
    throw new RangeError("Для независимого сравнения не поддерживается малое тело: " + bodyName);
  }
  const engine = swissEphemeris;
  const { date, jdTT } = julianDays(engine, input);
  const [, constant] = entry;
  const body = engine[constant];
  if (!Number.isInteger(body)) {
    throw new Error("В Swiss Ephemeris отсутствует константа " + constant + ".");
  }
  const requiredFlags = [
    "SEFLG_SWIEPH", "SEFLG_SPEED", "SEFLG_TRUEPOS",
    "SEFLG_XYZ", "SEFLG_EQUATORIAL", "SEFLG_J2000", "SEFLG_ICRS"
  ];
  for (const flag of requiredFlags) {
    if (!Number.isInteger(engine[flag])) {
      throw new Error("В Swiss Ephemeris отсутствует обязательный флаг " + flag + ".");
    }
  }
  const flags = requiredFlags.reduce((value, flag) => value | engine[flag], 0);
  const result = engine.calc(jdTT, body, flags);
  if (result.retflag === engine.ERR) {
    throw new Error(result.serr || "Swiss Ephemeris не смог рассчитать Cartesian ICRS state для " + bodyName + ".");
  }
  const state = result.xx.slice(0, 6);
  if (state.length !== 6 || !state.every(Number.isFinite)) {
    throw new Error("Swiss Ephemeris вернул неполный Cartesian ICRS state для " + bodyName + ".");
  }
  if ((result.retflag & engine.SEFLG_XYZ) === 0
      || (result.retflag & engine.SEFLG_EQUATORIAL) === 0
      || (result.retflag & engine.SEFLG_SPEED) === 0) {
    throw new Error("Swiss Ephemeris не подтвердил Cartesian/equatorial/speed flags для " + bodyName + ".");
  }
  return Object.freeze({
    instant: date.toISOString(),
    jdTT,
    x: state[0], y: state[1], z: state[2],
    vx: state[3], vy: state[4], vz: state[5],
    frame: "J2000 ICRS equatorial",
    correction: "geometric true position",
    units: "AU and AU/day",
    source: "Swiss Ephemeris 3.02.00 via swe3wasm 3.2.0"
  });
}

/**
 * Calculate geocentric positions, daily speeds and retrograde states.
 * The built-in SE3 planetary files cover 1200–2400 CE; dates outside this
 * range require explicit loading with loadSwissEphemerisFilesForRange().
 */
export function calculateSwissGeocentricPositionsSync(input) {
  const engine = swissEphemeris;
  const { date, jdTT, jdUT } = julianDays(engine, input);
  const positions = {};
  for (const [name, constant, offset = 0] of [...PLANETS, ...ADDITIONAL_BODIES]) {
    const base = engine[constant];
    if (!Number.isInteger(base)) {
      throw new Error("В Swiss Ephemeris 3 отсутствует константа " + constant + ".");
    }
    let body = base + offset;
    let sourceNote = "";
    if (name === "Фол") {
      if (PHOLUS_EPHEMERIS_STATUS.loaded) {
        body = engine.SE_AST_OFFSET + 5145;
        sourceNote = "SE_AST_OFFSET + 5145; " + PHOLUS_FILE + " (SHA-256 проверен при сборке)";
      } else {
        sourceNote = "SE_PHOLUS из встроенного файла; старая орбита (резервный режим)";
      }
    }
    positions[name] = calculatePoint(engine, jdUT, body, name, sourceNote);
  }
  for (const [north, south] of [
    ["Северный узел", "Южный узел"],
    ["Истинный Северный узел", "Истинный Южный узел"]
  ]) {
    const point = positions[north];
    positions[south] = Object.freeze({
      ...point,
      longitude: (point.longitude + 180) % 360,
      method: point.method + "; точка, противоположная северному узлу"
    });
  }
  return Object.freeze({
    instant: date.toISOString(),
    julianDayTT: jdTT,
    julianDayUT: jdUT,
    positions: Object.freeze(positions),
    source: "Swiss Ephemeris 3.02.00 via swe3wasm 3.2.0",
    engineVersion: engine.version(),
    ephemeris: "Swiss Ephemeris DE441-derived built-in data; " + PHOLUS_EPHEMERIS_STATUS.description,
    builtInCoverage: "1200–2400 CE"
  });
}

export async function calculateSwissGeocentricPositions(input) {
  return calculateSwissGeocentricPositionsSync(input);
}

/** Calculate the 12 house cusps and angles with a Swiss Ephemeris house code. */
export function calculateSwissHousesSync(input, latitude, longitude, houseSystem = "P") {
  if (![latitude, longitude].every(Number.isFinite)
      || latitude < -90 || latitude > 90
      || longitude < -180 || longitude > 180) {
    throw new RangeError("Нужны корректные географические координаты.");
  }
  if (typeof houseSystem !== "string" || !/^[A-Za-z]$/.test(houseSystem)) {
    throw new TypeError("Система домов должна быть задана однобуквенным кодом Swiss Ephemeris.");
  }
  if (!HOUSE_SYSTEM_CODES.has(houseSystem)) {
    throw new RangeError("Неизвестный код системы домов Swiss Ephemeris 3.02.00: " + houseSystem);
  }
  const engine = swissEphemeris;
  const { date, jdTT, jdUT } = julianDays(engine, input);
  const result = engine.houses_ex2(jdUT, 0, latitude, longitude, houseSystem);
  // Swiss Ephemeris deliberately returns ERR when Placidus/Koch cusps cannot
  // exist in polar regions, while still returning valid Porphyry cusps and an
  // explicit warning. Preserve that documented fallback; reject all other ERRs.
  const polarPorphyryFallback = result.retflag === engine.ERR
    && /within polar circle, switched to Porphyry/i.test(result.serr || "");
  if (result.retflag === engine.ERR && !polarPorphyryFallback) {
    throw new Error(result.serr || "Swiss Ephemeris не смог рассчитать выбранную систему домов.");
  }
  const cuspCount = houseSystem === "G" ? 36 : 12;
  const cusps = Array.from({ length: cuspCount }, (_, index) => result.cusps[index + 1]);
  if (cusps.some(value => !Number.isFinite(value))) {
    throw new Error("Swiss Ephemeris вернул неполный набор куспидов.");
  }
  const angles = result.ascmc;
  const ascendant = angles[engine.SE_ASC];
  const midheaven = angles[engine.SE_MC];
  const vertex = angles[engine.SE_VERTEX];
  const ramc = angles[engine.SE_ARMC];
  if (![ascendant, midheaven, ramc].every(Number.isFinite)) {
    throw new Error("Swiss Ephemeris вернул некорректные углы карты.");
  }
  return Object.freeze({
    instant: date.toISOString(),
    system: houseSystem,
    requestedSystemName: engine.house_name(houseSystem),
    effectiveSystem: polarPorphyryFallback ? "O" : houseSystem,
    systemName: polarPorphyryFallback ? "Porphyry (автоматическая замена Swiss Ephemeris)" : engine.house_name(houseSystem),
    polarFallback: polarPorphyryFallback,
    warning: result.serr || null,
    returnFlag: result.retflag,
    cusps: Object.freeze(cusps),
    angles: Object.freeze({
      ascendant,
      midheaven,
      ramc,
      descendant: (ascendant + 180) % 360,
      imumCoeli: (midheaven + 180) % 360,
      vertex: Number.isFinite(vertex) ? vertex : null
    }),
    julianDayTT: jdTT,
    julianDayUT: jdUT,
    source: "Swiss Ephemeris 3.02.00 via swe3wasm 3.2.0"
  });
}

export async function calculateSwissHouses(input, latitude, longitude, houseSystem = "P") {
  return calculateSwissHousesSync(input, latitude, longitude, houseSystem);
}

/**
 * Load optional planetary ephemeris files for a requested date interval.
 * The caller must host the official .se3 files and provide their base URL.
 * No third-party CDN is selected implicitly.
 */
export async function loadSwissEphemerisFilesForRange(startInstant, endInstant, baseUrl) {
  if (typeof baseUrl !== "string" || !baseUrl.trim()) {
    throw new TypeError("Укажите URL собственного хранилища эфемеридных файлов.");
  }
  const engine = await initializeSwissEphemeris();
  const start = julianDays(engine, startInstant).jdUT;
  const end = julianDays(engine, endInstant).jdUT;
  if (end < start) {
    throw new RangeError("Конец диапазона не может быть раньше его начала.");
  }
  const names = engine.ephe_file_names(start, end);
  if (!Array.isArray(names) || names.length === 0) {
    return Object.freeze({ requested: Object.freeze([]), loaded: Object.freeze([]), failed: Object.freeze([]) });
  }
  const result = await engine.load_ephe_files(names, baseUrl);
  return Object.freeze({
    requested: Object.freeze([...names]),
    loaded: Object.freeze([...(result.loaded || [])]),
    failed: Object.freeze([...(result.failed || [])])
  });
}
