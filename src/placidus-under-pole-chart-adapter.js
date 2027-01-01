/**
 * Prepare the chart's real natal points for the zodiacal PUP aspect batch.
 * Fixed significators retain the selected zodiacal/actual ecliptic latitude;
 * aspect rays themselves are built by the PUP kernel at zero ecliptic latitude.
 */
import { equatorialFromEcliptic, trueObliquity } from "./primary-directions.js";
import {
  calculatePlacidusUnderPoleAspectBatch,
  PUP_BATCH_DEFAULT_ASPECTS,
  PUP_BATCH_RESEARCH_ASPECTS
} from "./placidus-under-pole-aspect-batch.js";
import { convertPlacidusUnderPoleArcToKeyDate } from "./placidus-under-pole-key-date.js";

function validatePosition(name, item) {
  if (!item || !Number.isFinite(item.longitude) || item.longitude < 0 || item.longitude >= 360) {
    throw new RangeError("У объекта «" + name + "» нет корректной натальной долготы.");
  }
}

/**
 * @param {object} args
 * @param {string|Date} args.natalInstant Absolute natal instant with timezone.
 * @param {object} args.positions Calculated Swiss Ephemeris natal positions.
 * @param {number[]} args.cusps Twelve ordered Placidus cusp longitudes.
 * @param {number} args.geographicLatitude Geographic latitude, east-positive longitude is not used here.
 * @param {number} args.rightAscensionMC Natal RAMC in degrees (not ecliptic MC longitude).
 * @param {"zodiacal"|"ecliptic"} [args.latitudeMode]
 * @param {boolean} [args.includeHouseCusps]
 * @param {"direct"|"converse"|"both"} [args.directionMode]
 */
export function calculateNatalPlacidusUnderPoleAspectBatch({
  natalInstant, positions, cusps, geographicLatitude, rightAscensionMC,
  latitudeMode = "zodiacal", includeHouseCusps = false, directionMode = "direct",
  aspectProfile = "major", key = "ptolemy"
} = {}) {
  const instant = natalInstant instanceof Date ? natalInstant : new Date(natalInstant);
  if (!Number.isFinite(instant.getTime())) throw new TypeError("Нужен точный натальный момент с часовым поясом.");
  if (!positions || typeof positions !== "object" || Array.isArray(positions) || !Object.keys(positions).length) {
    throw new TypeError("Передайте рассчитанные натальные положения.");
  }
  if (!Number.isFinite(geographicLatitude) || geographicLatitude <= -90 || geographicLatitude >= 90) {
    throw new RangeError("Географическая широта должна быть строго между −90° и +90°.");
  }
  if (!Number.isFinite(rightAscensionMC) || rightAscensionMC < 0 || rightAscensionMC >= 360) {
    throw new RangeError("RAMC должен находиться в диапазоне [0°, 360°).");
  }
  if (!["zodiacal", "ecliptic"].includes(latitudeMode)) {
    throw new RangeError("Проекция должна быть zodiacal или ecliptic.");
  }
  if (typeof includeHouseCusps !== "boolean") throw new TypeError("includeHouseCusps должен быть логическим значением.");
  const aspectProfiles = {
    major: PUP_BATCH_DEFAULT_ASPECTS,
    "major-plus-minor-research": PUP_BATCH_RESEARCH_ASPECTS
  };
  if (!Object.hasOwn(aspectProfiles, aspectProfile)) {
    throw new RangeError("Неизвестный профиль аспектов PUP.");
  }
  const selectedAspects = aspectProfiles[aspectProfile];
  const directionModeMap = {
    direct: [true, false],
    converse: [false, true],
    both: [true, true]
  };
  if (!directionModeMap[directionMode]) throw new RangeError("Неизвестный режим прямых/обратных дирекций.");
  if (includeHouseCusps && (!Array.isArray(cusps) || cusps.length !== 12 ||
      cusps.some(value => !Number.isFinite(value) || value < 0 || value >= 360))) {
    throw new TypeError("Для включения куспидов нужны 12 корректных долгот Placidus.");
  }

  const obliquity = trueObliquity(instant);
  const points = [];
  for (const [name, item] of Object.entries(positions)) {
    validatePosition(name, item);
    const eclipticLatitude = latitudeMode === "ecliptic" ? item.latitude : 0;
    if (!Number.isFinite(eclipticLatitude) || Math.abs(eclipticLatitude) > 90) {
      throw new TypeError("Для объекта «" + name + "» нужна корректная эклиптическая широта.");
    }
    const selectedEquatorial = equatorialFromEcliptic(item.longitude, eclipticLatitude, obliquity);
    const actualEquatorial = Number.isFinite(item.latitude)
      ? equatorialFromEcliptic(item.longitude, item.latitude, obliquity)
      : null;
    points.push(Object.freeze({
      name, longitude: item.longitude,
      rightAscension: selectedEquatorial.rightAscension,
      declination: selectedEquatorial.declination,
      natalRightAscension: actualEquatorial?.rightAscension,
      natalDeclination: actualEquatorial?.declination
    }));
  }
  const cuspNames = ["ASC", "Куспид 2", "Куспид 3", "IC", "Куспид 5", "Куспид 6",
    "DSC", "Куспид 8", "Куспид 9", "MC", "Куспид 11", "Куспид 12"];
  if (includeHouseCusps) {
    cusps.forEach((longitude, index) => {
      const equatorial = equatorialFromEcliptic(longitude, 0, obliquity);
      points.push(Object.freeze({ name: cuspNames[index], longitude,
        rightAscension: equatorial.rightAscension, declination: equatorial.declination,
        natalRightAscension: equatorial.rightAscension, natalDeclination: equatorial.declination }));
    });
  }
  const promissors = points.map(point => ({
    name: point.name, longitude: point.longitude,
    ...(Number.isFinite(point.natalRightAscension) && Number.isFinite(point.natalDeclination)
      ? { rightAscension: point.natalRightAscension, declination: point.natalDeclination }
      : {})
  }));
  const significators = points.map(({ name, rightAscension, declination }) => ({
    name, rightAscension, declination
  }));
  if (!["ptolemy", "naibod"].includes(key)) throw new RangeError("Для символической датировки доступны ключи Ptolemy и Naibod.");
  const result = calculatePlacidusUnderPoleAspectBatch({
    promissors, significators, obliquity, geographicLatitude, rightAscensionMC,
    aspects: selectedAspects,
    includeDirect: directionModeMap[directionMode][0],
    includeClassicalConverse: directionModeMap[directionMode][1]
  });
  return Object.freeze({
    ...result,
    aspectProfile,
    aspectProfileLabel: aspectProfile === "major"
      ? "Пять основных аспектов"
      : "Основные + малые аспекты (исследовательский режим)",
    directions: Object.freeze(result.directions.map(item => {
      if (item.status !== "ok" || item.arc >= 180) {
        return Object.freeze({ ...item, symbolicKeyDate: null,
          symbolicKeyDateStatus: item.status !== "ok" ? "unsupported-geometry" : "ambiguous-half-circle" });
      }
      return Object.freeze({ ...item,
        symbolicKeyDate: convertPlacidusUnderPoleArcToKeyDate({
          natalInstant: instant.toISOString(), arc: item.arc, direction: item.direction, key
        }),
        symbolicKeyDateStatus: "projected"
      });
    })),
    key,
    natalInstant: instant.toISOString(),
    source: "Swiss Ephemeris natal positions + true obliquity",
    obliquity,
    ramc: rightAscensionMC,
    geographicLatitude,
    latitudeMode,
    includedPoints: Object.freeze(points.map(point => point.name)),
    includedHouseCusps: Object.freeze(includeHouseCusps ? cuspNames.slice() : []),
    limitations: Object.freeze([
      ...result.limitations,
      "В качестве исходных точек использованы рассчитанные положения этой натальной карты; неподтверждённые/отсутствующие положения не создаются.",
      "Для фиксированных сигнификаторов применяется выбранная проекция широты; аспектные лучи строятся с нулевой эклиптической широтой. В обратном соединении полюс натального промиссора рассчитывается по фактическим координатам, если эфемериды предоставили его эклиптическую широту.",
      "Возраст и дата для поддержанных дуг [0°, 180°) показаны только как символическая оценка по выбранному ключу; это не эфемеридное событие.",
      "Дуги от 180° и выше не датируются автоматически, поскольку знак/направление нельзя надёжно вывести из нормализованной дуги.",
      "Численная сверка полного набора PUP аспектных дирекций с GERMES 2.43 ещё не выполнена.",
      ...(aspectProfile === "major-plus-minor-research" ? [
        "Малые аспекты (30°, 45°, 135°, 150°) добавлены как исследовательская геометрическая выборка; их историческая и методическая валидность именно для классического PUP не подтверждена."
      ] : [])
    ])
  });
}
