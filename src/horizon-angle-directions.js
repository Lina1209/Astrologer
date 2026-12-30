/**
 * Horizon-angle zodiacal primary directions to the natal Ascendant/Descendant.
 *
 * This is a separate OA/OD method; it is not the Ptolemy proportional
 * semi-arc pair kernel and does not calculate mundane/under-the-pole arcs.
 */
import { equatorialFromEcliptic, trueObliquity } from "./primary-directions.js";

const DEG = Math.PI / 180;
const DAY_MS = 86400000;
const TROPICAL_YEAR_DAYS = 365.2422;

/** Normalize an equatorial angle to [0, 360). */
export function normalizeHorizonAngle(angle) {
  if (!Number.isFinite(angle)) throw new TypeError("Угол должен быть конечным числом.");
  return ((angle % 360) + 360) % 360;
}

/** Short signed angular distance in [-180, 180). */
export function signedHorizonArc(from, to) {
  if (![from, to].every(Number.isFinite)) throw new TypeError("Координаты дуги должны быть конечными числами.");
  return ((normalizeHorizonAngle(from - to) + 540) % 360) - 180;
}
/** Classify arc direction without assigning a false sign at 180°. */
export function classifyHorizonArc(arc) {
  if (!Number.isFinite(arc) || arc < -180 || arc > 180) {
    throw new RangeError("Знаковая дуга должна находиться в диапазоне от −180° до +180°.");
  }
  const coincident = Math.abs(arc) < 1e-10;
  const halfCircle = Math.abs(Math.abs(arc) - 180) < 1e-10;
  return Object.freeze({
    motion: coincident ? "Совпадение" : halfCircle ? "Прямая/обратная" : arc > 0 ? "Прямая" : "Обратная",
    arcBoundary: coincident ? "conjunction" : halfCircle ? "half-circle" : null,
    arcSignAmbiguous: halfCircle
  });
}

const KEYS = Object.freeze({
  ptolemy: Object.freeze({ label: "Ptolemy", degreesPerYear: 1 }),
  naibod: Object.freeze({ label: "Naibod", degreesPerYear: 0.98564736 })
});

function validateInstant(value) {
  const match = typeof value === "string" &&
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,9})?(Z|([+-])(\d{2}):(\d{2}))$/.exec(value);
  if (!match) throw new TypeError("Передайте ISO-момент рождения с часовым поясом.");
  const [, y, m, d, hh, mm, ss, zone, , oh, om] = match;
  const year = Number(y), month = Number(m), day = Number(d);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (month < 1 || month > 12 || day < 1 || day > days[month - 1] ||
      Number(hh) > 23 || Number(mm) > 59 || Number(ss) > 59 ||
      (zone !== "Z" && (Number(oh) > 14 || Number(om) > 59 ||
        (Number(oh) === 14 && Number(om) !== 0)))) {
    throw new TypeError("Укажите существующую календарную дату, время и смещение часового пояса.");
  }
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError("Передайте корректный момент рождения.");
  return date;
}
/** Signed ascensional difference: asin(tan(latitude) * tan(declination)). */
export function horizonAscensionalDifference(declination, geographicLatitude) {
  if (![declination, geographicLatitude].every(Number.isFinite) ||
      Math.abs(declination) > 90 || Math.abs(geographicLatitude) >= 90) {
    throw new RangeError("Склонение и географическая широта должны быть корректными углами.");
  }
  if (Math.abs(declination) >= 90 - 1e-12 && Math.abs(geographicLatitude) < 1e-12) {
    return Object.freeze({ supported: false, reason: "horizon-tangent" });
  }
  const argument = Math.tan(geographicLatitude * DEG) * Math.tan(declination * DEG);
  if (!Number.isFinite(argument) || Math.abs(argument) > 1 + 1e-12) {
    return Object.freeze({ supported: false, reason: "circumpolar" });
  }
  const value = Math.asin(Math.max(-1, Math.min(1, argument))) / DEG;
  if (Math.abs(Math.abs(argument) - 1) <= 1e-12) {
    return Object.freeze({ supported: false, reason: "horizon-tangent" });
  }
  return Object.freeze({ supported: true, value });
}

/**
 * Computes zodiacal promissor directions to ASC by oblique ascension (OA)
 * and to DSC by oblique descension (OD). Signed arcs preserve direct (+)
 * and converse (-) motion as in the cited worked formulas.
 */
export function calculateHorizonAnglePrimaryDirections({
  natalInstant, natalPositions, natalAngles, geographicLatitude,
  key = "ptolemy", maxYears = 100, latitudeMode = "zodiacal", includeAnglesAsPromissors = true
} = {}) {
  const birth = validateInstant(natalInstant);
  if (!natalPositions || typeof natalPositions !== "object" || Array.isArray(natalPositions) ||
      Object.keys(natalPositions).length === 0) {
    throw new TypeError("Передайте натальные положения объектов.");
  }
  if (!natalAngles || typeof natalAngles !== "object" || Array.isArray(natalAngles) ||
      !Number.isFinite(natalAngles.mc) || natalAngles.mc < 0 || natalAngles.mc >= 360 ||
      (natalAngles.asc !== undefined && (!Number.isFinite(natalAngles.asc) || natalAngles.asc < 0 || natalAngles.asc >= 360))) {
    throw new TypeError("Для расчёта OA/OD нужна корректная долгота натального MC.");
  }
  if (!Number.isFinite(geographicLatitude) || geographicLatitude <= -90 || geographicLatitude >= 90) {
    throw new RangeError("Географическая широта должна быть строго между −90° и +90°.");
  }
  if (!KEYS[key]) throw new RangeError("Поддерживаемые ключи: Ptolemy и Naibod.");
  if (!Number.isFinite(maxYears) || maxYears <= 0 || maxYears > 150) {
    throw new RangeError("Максимальный возраст должен быть больше 0 и не более 150 лет.");
  }
  if (typeof includeAnglesAsPromissors !== "boolean") {
    throw new TypeError("Флаг includeAnglesAsPromissors должен быть логическим значением.");
  }
  if (!["zodiacal", "ecliptic"].includes(latitudeMode)) {
    throw new RangeError("Режим координат должен быть zodiacal или ecliptic.");
  }

  const obliquity = trueObliquity(birth);
  const mc = equatorialFromEcliptic(natalAngles.mc, 0, obliquity);
  const oaAsc = normalizeHorizonAngle(mc.rightAscension + 90);
  const odDsc = normalizeHorizonAngle(mc.rightAscension - 90);
  const directions = [];
  const excludedObjects = [];

  const promissorEntries = Object.entries(natalPositions).map(([name, item]) => [name, item, "planet"]);
  if (includeAnglesAsPromissors) {
    const anglePoints = [
      ["ASC", natalAngles.asc],
      ["DSC", Number.isFinite(natalAngles.asc) ? normalizeHorizonAngle(natalAngles.asc + 180) : null],
      ["MC", natalAngles.mc],
      ["IC", normalizeHorizonAngle(natalAngles.mc + 180)]
    ];
    for (const [name, longitude] of anglePoints) {
      if (Number.isFinite(longitude) && !Object.hasOwn(natalPositions, name)) {
        promissorEntries.push([name, { longitude, latitude: 0 }, "angle"]);
      }
    }
  }

  for (const [promissor, item, promissorSource] of promissorEntries) {
    if (!item || !Number.isFinite(item.longitude) || item.longitude < 0 || item.longitude >= 360) {
      excludedObjects.push(Object.freeze({ name: promissor, reason: "invalid-ecliptic-longitude" }));
      continue;
    }
    const beta = latitudeMode === "ecliptic" ? item.latitude : 0;
    if (!Number.isFinite(beta) || Math.abs(beta) > 90) {
      excludedObjects.push(Object.freeze({ name: promissor, reason: "missing-or-invalid-ecliptic-latitude" }));
      continue;
    }
    const equatorial = equatorialFromEcliptic(item.longitude, beta, obliquity);
    const ad = horizonAscensionalDifference(equatorial.declination, geographicLatitude);
    if (!ad.supported) {
      excludedObjects.push(Object.freeze({ name: promissor, reason: ad.reason }));
      continue;
    }
    const oa = normalizeHorizonAngle(equatorial.rightAscension - ad.value);
    const od = normalizeHorizonAngle(equatorial.rightAscension + ad.value);
    for (const target of [
      { significator: "ASC", promissorCoordinate: oa, targetCoordinate: oaAsc, coordinate: "OA" },
      { significator: "DSC", promissorCoordinate: od, targetCoordinate: odDsc, coordinate: "OD" }
    ]) {
      if (promissor === target.significator) continue;
      const arc = signedHorizonArc(target.promissorCoordinate, target.targetCoordinate);
      const arcClassification = classifyHorizonArc(arc);
      const ageYears = Math.abs(arc) / KEYS[key].degreesPerYear;
      if (ageYears > maxYears) continue;
      directions.push(Object.freeze({
        promissor, promissorSource, significator: target.significator,
        coordinate: target.coordinate,
        rightAscension: equatorial.rightAscension,
        declination: equatorial.declination,
        ascensionalDifference: ad.value,
        obliqueCoordinate: normalizeHorizonAngle(target.promissorCoordinate),
        natalAngleCoordinate: normalizeHorizonAngle(target.targetCoordinate),
        arc: Number(arc.toFixed(8)),
        ...arcClassification,
        ageYears: Number(ageYears.toFixed(6)),
        date: new Date(birth.getTime() + ageYears * TROPICAL_YEAR_DAYS * DAY_MS).toISOString(),
        key: KEYS[key].label,
        latitudeMode
      }));
    }
  }
  directions.sort((a, b) => a.ageYears - b.ageYears);
  return Object.freeze({
    natalInstant: birth.toISOString(),
    source: "Swiss Ephemeris true obliquity + zodiacal OA/OD geometry with optional angle promissors",
    engineVersion: "Swiss Ephemeris 3.02.00 via swe3wasm",
    obliquity: Number(obliquity.toFixed(8)),
    geographicLatitude,
    key: KEYS[key].label,
    maxYears,
    latitudeMode,
    includeAnglesAsPromissors,
    natalAscendantObliqueAscension: Number(oaAsc.toFixed(8)),
    natalDescendantObliqueDescension: Number(odDsc.toFixed(8)),
    directions: Object.freeze(directions),
    excludedObjects: Object.freeze(excludedObjects),
    method: "Zodiacal horizon-angle directions: OA(promissor)=RA−AD to ASC; OD(promissor)=RA+AD to DSC; OA(ASC)=RAMC+90°; OD(DSC)=RAMC−90°. Signed arc preserves direct/converse.",
    limitations: Object.freeze([
      "This is the zodiacal OA/OD horizon-angle method, not the Ptolemy proportional semi-arc pair kernel.",
      "Angle promissors, when enabled, are zodiacal projections of ASC/DSC/MC/IC to the horizon significators ASC/DSC; this is not a mundane angle-to-angle construction. It does not implement Placidus under-the-pole or aspect projections to ASC/DSC.",
      "Equatorial coordinates are normalized to 0–360°; signed arcs use the shortest directed interval [−180°, +180°). At an exact 180° half-circle the sign is mathematically ambiguous and is labeled direct/converse rather than assigned a false motion.",
      "Circumpolar and tangent-to-horizon promissors are excluded explicitly.",
      "Age conversion uses the selected static Ptolemy or Naibod key; this is a convention, not an astronomical result.",
      "The published worked example is reproduced by formula-level tests; numerical parity against GERMES 2.43 remains unverified."
    ])
  });
}
