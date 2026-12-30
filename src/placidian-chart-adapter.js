/**
 * Adapter from a calculated natal chart to the limited chart-wide
 * Ptolemy / Placidus-classic pair engine.
 *
 * Requires Placidus cusps to classify each significator's quadrant.
 * It is a research output: no event dating or mundane position-circle
 * directions are inferred here.
 */
import { houseOf } from "./interpretations.js";
import { equatorialFromEcliptic, trueObliquity } from "./primary-directions.js";
import { calculatePtolemyDirectionSet } from "./placidian-primary-directions-set.js";
import { calculatePtolemySemiArcDirection } from "./placidian-primary-directions.js";
import { buildZodiacalAspectPromissors, placidianAspectRaySemiArc } from "./primary-direction-aspect-promissors.js";


const DEG = Math.PI / 180;

/**
 * Classify an equatorial point in the local-sphere quadrants.
 * RA offset is RA(point) - RAMC; altitude is computed independently from
 * the spherical horizon equation, rather than inferred from ecliptic houses.
 */
export function placidianRayQuadrant({
  rightAscension, declination, geographicLatitude, rightAscensionMC
} = {}) {
  if (![rightAscension, declination, geographicLatitude, rightAscensionMC].every(Number.isFinite) ||
      declination < -90 || declination > 90 ||
      geographicLatitude <= -90 || geographicLatitude >= 90) {
    throw new RangeError("Для квадранта нужны корректные экваториальные координаты и географическая широта.");
  }
  const delta = ((rightAscension - rightAscensionMC + 540) % 360) - 180;
  const phi = geographicLatitude * DEG;
  const dec = declination * DEG;
  const sinAltitude = Math.sin(phi) * Math.sin(dec) +
    Math.cos(phi) * Math.cos(dec) * Math.cos(delta * DEG);
  const altitude = Math.asin(Math.max(-1, Math.min(1, sinAltitude))) / DEG;
  if (Math.abs(altitude) < 1e-8 ||
      Math.abs(delta) < 1e-8 || Math.abs(Math.abs(delta) - 180) < 1e-8) {
    return Object.freeze({ quadrant: null, altitude, meridianDelta: delta, status: "boundary" });
  }
  const quadrant = altitude > 0
    ? (delta < 0 ? 3 : 4)
    : (delta > 0 ? 1 : 2);
  return Object.freeze({ quadrant, altitude, meridianDelta: delta, status: "ok" });
}

function validateCusps(cusps, midheaven) {
  if (!Array.isArray(cusps) || cusps.length !== 12 ||
      cusps.some(value => !Number.isFinite(value) || value < 0 || value >= 360)) {
    throw new TypeError("Для классификации квадрантов нужны 12 корректных куспидов Placidus.");
  }
  const spans = cusps.map((value, index) =>
    ((cusps[(index + 1) % 12] - value) % 360 + 360) % 360
  );
  if (spans.some(span => span < 1e-8)) {
    throw new RangeError("Куспиды Placidus должны быть уникальными и идти по порядку зодиака.");
  }
  const mcDifference = Math.abs(((cusps[9] - midheaven + 540) % 360) - 180);
  if (mcDifference > 1e-4) {
    throw new RangeError("Долгота MC должна совпадать с 10-м куспидом Placidus; проверьте, что данные взяты из одной карты.");
  }
}

function quadrantForHouse(house) {
  if (!Number.isInteger(house) || house < 1 || house > 12) return null;
  return Math.floor((house - 1) / 3) + 1;
}

function quadrantForNatalPoint({ house, equatorial, latitudeMode, geographicLatitude, rightAscensionMC }) {
  if (latitudeMode === "ecliptic") {
    return placidianRayQuadrant({ ...equatorial, geographicLatitude, rightAscensionMC });
  }
  return Object.freeze({ quadrant: quadrantForHouse(house), status: "zodiacal-house" });
}

export function calculatePtolemyNatalDirectionPairs({
  natalInstant, positions, cusps, houseSystem, geographicLatitude,
  midheaven, latitudeMode = "zodiacal", regionMode = "quadrant-table", directionMode = "direct",
  includeHouseCusps = false
} = {}) {
  if (houseSystem !== "placidus") {
    throw new RangeError("Для исследовательского пакетного метода выберите систему домов Placidus: квадранты нельзя выводить из Whole Sign или равнодомной системы.");
  }
  if (typeof natalInstant !== "string" || !Number.isFinite(Date.parse(natalInstant))) {
    throw new TypeError("Передайте корректный натальный момент ISO.");
  }
  if (!positions || typeof positions !== "object" || Array.isArray(positions) ||
      Object.keys(positions).length === 0) {
    throw new TypeError("Нужны рассчитанные натальные положения объектов.");
  }
  validateCusps(cusps, midheaven);
  if (!Number.isFinite(geographicLatitude) || geographicLatitude <= -90 || geographicLatitude >= 90) {
    throw new RangeError("Географическая широта должна быть строго между −90° и +90°.");
  }
  if (!Number.isFinite(midheaven) || midheaven < 0 || midheaven >= 360) {
    throw new RangeError("Нужна корректная долгота натального MC.");
  }
  if (!["zodiacal", "ecliptic"].includes(latitudeMode)) {
    throw new RangeError("Проекция должна быть zodiacal или ecliptic.");
  }
  if (typeof includeHouseCusps !== "boolean") {
    throw new TypeError("Параметр includeHouseCusps должен быть логическим значением.");
  }
  const obliquity = trueObliquity(natalInstant);
  const mcEquatorial = equatorialFromEcliptic(midheaven, 0, obliquity);
  const significators = [];
  const promissors = [];
  const excluded = [];
  for (const [name, item] of Object.entries(positions)) {
    if (!item || !Number.isFinite(item.longitude) || item.longitude < 0 || item.longitude >= 360) {
      excluded.push(Object.freeze({ name, reason: "invalid-ecliptic-longitude" }));
      continue;
    }
    if (latitudeMode === "ecliptic" &&
        (!Number.isFinite(item.latitude) || Math.abs(item.latitude) > 90)) {
      excluded.push(Object.freeze({ name, reason: "missing-ecliptic-latitude" }));
      continue;
    }
    const house = houseOf(item.longitude, cusps);
    const equatorial = equatorialFromEcliptic(
      item.longitude,
      latitudeMode === "ecliptic" ? item.latitude : 0,
      obliquity
    );
    const localQuadrant = quadrantForNatalPoint({
      house, equatorial, latitudeMode, geographicLatitude,
      rightAscensionMC: mcEquatorial.rightAscension
    });
    const quadrant = localQuadrant.quadrant;
    if (!quadrant) {
      excluded.push(Object.freeze({
        name,
        reason: latitudeMode === "ecliptic" && localQuadrant.status === "boundary"
          ? "local-horizon-or-meridian-boundary"
          : "house-or-quadrant-undetermined"
      }));
      continue;
    }
    const point = Object.freeze({
      name,
      ...equatorial,
      eclipticLongitude: item.longitude,
      eclipticLatitude: latitudeMode === "ecliptic" ? item.latitude : 0,
      house,
      quadrant,
      quadrantSource: latitudeMode === "ecliptic" ? "actual-equatorial-position" : "Placidus-zodiacal-house"
    });
    significators.push(point);
    promissors.push(point);
  }
  const includedHouseCusps = [];
  if (includeHouseCusps) {
    const angleLabels = {
      1: "ASC", 4: "IC", 7: "DSC", 10: "MC"
    };
    for (let index = 0; index < 12; index++) {
      const house = index + 1;
      const name = angleLabels[house]
        ? "Куспид " + house + " · " + angleLabels[house]
        : "Куспид " + house;
      const longitude = cusps[index];
      const equatorial = equatorialFromEcliptic(longitude, 0, obliquity);
      const point = Object.freeze({
        name,
        ...equatorial,
        eclipticLongitude: longitude,
        eclipticLatitude: 0,
        house,
        quadrant: quadrantForHouse(house),
        pointType: angleLabels[house] ? "angle" : "house-cusp"
      });
      significators.push(point);
      promissors.push(point);
      includedHouseCusps.push(name);
    }
  }
  if (!significators.length) {
    throw new RangeError("Ни один объект не удалось отнести к дому и квадранту Placidus.");
  }
  const result = calculatePtolemyDirectionSet({
    significators,
    promissors,
    geographicLatitude,
    rightAscensionMC: mcEquatorial.rightAscension,
    regionMode,
    directionMode
  });
  return Object.freeze({
    natalInstant,
    source: "Swiss Ephemeris true obliquity + natal chart positions",
    obliquity,
    houseSystem: "Placidus",
    latitudeMode,
    includedObjects: Object.freeze(significators.filter(point => point.pointType !== "angle" && point.pointType !== "house-cusp").map(point => point.name)),
    includedHouseCusps: Object.freeze(includedHouseCusps),
    excludedObjects: Object.freeze(excluded),
    ...result,
    limitations: Object.freeze([
      ...result.limitations,
      latitudeMode === "ecliptic"
        ? "With retained ecliptic latitude, the fixed point's quadrant is classified from its actual equatorial RA/declination and local horizon; exact horizon/meridian boundaries are excluded."
        : "With zero ecliptic latitude, quadrants are inferred from the supplied Placidus cusp sequence and the object's zodiacal house.",
      includeHouseCusps
        ? "All 12 supplied Placidus cusp longitudes are included as zodiacal significators and promissors; angular cusps use the following-house quadrant convention (ASC=I, IC=IV, DSC=VII, MC=X). This is not a separate mundane angle-direction algorithm."
        : "By default only supplied natal objects are enumerated; set includeHouseCusps=true to add the 12 Placidus cusps, including ASC/IC/DSC/MC, as zodiacal points.",
      "No key-based age/date conversion is applied. Directional arcs are geometric research values only.",
      "This adapter is not independently validated against GERMES 2.43 or a published complete-chart control."
    ])
  });
}


/**
 * Build horizon/semi-arc diagnostics for zodiacal aspect-promissor rays.
 * This deliberately stops before calculating a directional arc: the
 * proportional kernel still needs independent worked-chart controls
 * before these candidates can be treated as complete primary directions.
 */
export function calculatePtolemyNatalAspectPromissorGeometry({
  natalInstant, positions, cusps, houseSystem, geographicLatitude,
  midheaven, latitudeMode = "zodiacal"
} = {}) {
  if (houseSystem !== "placidus") {
    throw new RangeError("Для геометрии аспектных промиссоров требуется система домов Placidus.");
  }
  if (typeof natalInstant !== "string" || !Number.isFinite(Date.parse(natalInstant))) {
    throw new TypeError("Передайте корректный натальный момент ISO.");
  }
  if (!positions || typeof positions !== "object" || Array.isArray(positions) ||
      Object.keys(positions).length === 0) {
    throw new TypeError("Нужны рассчитанные натальные положения объектов.");
  }
  validateCusps(cusps, midheaven);
  if (!Number.isFinite(geographicLatitude) || geographicLatitude <= -90 || geographicLatitude >= 90) {
    throw new RangeError("Географическая широта должна быть строго между −90° и +90°.");
  }
  if (!Number.isFinite(midheaven) || midheaven < 0 || midheaven >= 360) {
    throw new RangeError("Нужна корректная долгота натального MC.");
  }
  if (!["zodiacal", "ecliptic"].includes(latitudeMode)) {
    throw new RangeError("Проекция должна быть zodiacal или ecliptic.");
  }
  const obliquity = trueObliquity(natalInstant);
  const mcEquatorial = equatorialFromEcliptic(midheaven, 0, obliquity);
  const candidates = [];
  const excludedObjects = [];
  for (const [name, item] of Object.entries(positions)) {
    if (!item || !Number.isFinite(item.longitude) || item.longitude < 0 || item.longitude >= 360) {
      excludedObjects.push(Object.freeze({ name, reason: "invalid-ecliptic-longitude" }));
      continue;
    }
    const latitude = latitudeMode === "ecliptic" ? item.latitude : 0;
    if (!Number.isFinite(latitude) || Math.abs(latitude) > 90) {
      excludedObjects.push(Object.freeze({ name, reason: "missing-ecliptic-latitude" }));
      continue;
    }
    const originalEquatorial = equatorialFromEcliptic(item.longitude, latitude, obliquity);
    const rays = buildZodiacalAspectPromissors({
      promissor: { name, longitude: item.longitude, latitude },
      obliquity,
      latitudeMode: latitudeMode === "ecliptic" ? "promissor" : "zero"
    });
    for (const ray of rays) {
      const semiArc = placidianAspectRaySemiArc({
        aspectRay: ray,
        promissorEquatorial: originalEquatorial,
        geographicLatitude,
        rightAscensionMC: mcEquatorial.rightAscension
      });
      candidates.push(Object.freeze({
        sourcePromissor: name,
        aspect: ray.aspect,
        aspectAngle: ray.aspectAngle,
        side: ray.side,
        rayLongitude: ray.eclipticLongitude,
        rayLatitude: ray.eclipticLatitude,
        rayRightAscension: ray.rightAscension,
        rayDeclination: ray.declination,
        ...semiArc
      }));
    }
  }
  return Object.freeze({
    natalInstant,
    method: "Zodiacal aspect-ray horizon and semi-arc diagnostics",
    latitudeMode,
    obliquity,
    count: candidates.length,
    supportedCount: candidates.filter(item => item.status === "ok").length,
    unsupportedCount: candidates.filter(item => item.status !== "ok").length,
    excludedObjects: Object.freeze(excludedObjects),
    candidates: Object.freeze(candidates),
    limitations: Object.freeze([
      "Это геометрические диагностики аспектных лучей, не рассчитанные первичные дирекции и не датировка событий.",
      "Дневная/ночная полу́дуга выбирается по фактической высоте аспектного луча; склонение для AD берётся у исходного промиссора.",
      "Дуга SRC/SOR, dexter/sinister-конвенция, сигнификаторы ASC/DSC/MC/IC и сверка с GERMES 2.43 здесь не реализованы."
    ])
  });
}


/**
 * Calculate direct and/or classical-converse zodiacal aspect directions.
 * Direct mode directs a natal body to an aspect point of another natal body.
 * Converse mode exchanges the fixed and moving roles. Only the major aspect
 * set is enabled by default; this remains a research implementation pending
 * the published King Edward VII workbook and a GERMES 2.43 control.
 */
export function calculatePtolemyNatalAspectDirections({
  natalInstant, positions, cusps, houseSystem, geographicLatitude,
  midheaven, latitudeMode = "zodiacal", regionMode = "quadrant-table",
  directionMode = "direct", aspects, includeHouseCusps = false
} = {}) {
  if (!["direct", "converse", "both"].includes(directionMode)) {
    throw new RangeError("Режим аспектных дирекций должен быть direct, converse или both.");
  }
  if (!["quadrant-table", "oblique-descension"].includes(regionMode)) {
    throw new RangeError("Неизвестная конвенция региона дирекций.");
  }
  if (houseSystem !== "placidus") {
    throw new RangeError("Для аспектных дирекций требуется система домов Placidus.");
  }
  if (typeof natalInstant !== "string" || !Number.isFinite(Date.parse(natalInstant))) {
    throw new TypeError("Передайте корректный натальный момент ISO.");
  }
  if (!positions || typeof positions !== "object" || Array.isArray(positions) ||
      Object.keys(positions).length < 2) {
    throw new TypeError("Нужны положения как минимум двух натальных объектов.");
  }
  validateCusps(cusps, midheaven);
  if (!Number.isFinite(geographicLatitude) || geographicLatitude <= -90 || geographicLatitude >= 90) {
    throw new RangeError("Географическая широта должна быть строго между −90° и +90°.");
  }
  if (!Number.isFinite(midheaven) || midheaven < 0 || midheaven >= 360) {
    throw new RangeError("Нужна корректная долгота натального MC.");
  }
  if (!["zodiacal", "ecliptic"].includes(latitudeMode)) {
    throw new RangeError("Проекция должна быть zodiacal или ecliptic.");
  }
  if (typeof includeHouseCusps !== "boolean") {
    throw new TypeError("Параметр includeHouseCusps должен быть логическим значением.");
  }
  const obliquity = trueObliquity(natalInstant);
  const mcEquatorial = equatorialFromEcliptic(midheaven, 0, obliquity);
  const ramc = mcEquatorial.rightAscension;
  const included = [];
  const excludedObjects = [];
  for (const [name, item] of Object.entries(positions)) {
    if (!item || !Number.isFinite(item.longitude) || item.longitude < 0 || item.longitude >= 360) {
      excludedObjects.push(Object.freeze({ name, reason: "invalid-ecliptic-longitude" }));
      continue;
    }
    const latitude = latitudeMode === "ecliptic" ? item.latitude : 0;
    if (!Number.isFinite(latitude) || Math.abs(latitude) > 90) {
      excludedObjects.push(Object.freeze({ name, reason: "missing-ecliptic-latitude" }));
      continue;
    }
    const house = houseOf(item.longitude, cusps);
    const equatorial = equatorialFromEcliptic(item.longitude, latitude, obliquity);
    const localQuadrant = quadrantForNatalPoint({
      house, equatorial, latitudeMode, geographicLatitude,
      rightAscensionMC: ramc
    });
    const quadrant = localQuadrant.quadrant;
    if (!quadrant) {
      excludedObjects.push(Object.freeze({
        name,
        reason: latitudeMode === "ecliptic" && localQuadrant.status === "boundary"
          ? "local-horizon-or-meridian-boundary"
          : "house-or-quadrant-undetermined"
      }));
      continue;
    }
    included.push(Object.freeze({
      name,
      longitude: item.longitude,
      latitude,
      house,
      quadrant,
      quadrantSource: latitudeMode === "ecliptic" ? "actual-equatorial-position" : "Placidus-zodiacal-house",
      pointType: "planet",
      ...equatorial
    }));
  }
  const includedHouseCusps = [];
  if (includeHouseCusps) {
    const angleLabels = { 1: "ASC", 4: "IC", 7: "DSC", 10: "MC" };
    for (let index = 0; index < 12; index++) {
      const house = index + 1;
      const name = angleLabels[house]
        ? "Куспид " + house + " · " + angleLabels[house]
        : "Куспид " + house;
      const longitude = cusps[index];
      included.push(Object.freeze({
        name, longitude, latitude: 0, house,
        quadrant: quadrantForHouse(house),
        pointType: angleLabels[house] ? "angle" : "house-cusp",
        ...equatorialFromEcliptic(longitude, 0, obliquity)
      }));
      includedHouseCusps.push(name);
    }
  }
  if (included.length < 2) {
    throw new RangeError("Нужно не менее двух объектов с определёнными домами и координатами.");
  }
  const modes = directionMode === "both" ? ["direct", "converse"] : [directionMode];
  const directions = [];
  const skipped = [];
  const unsupported = [];

  for (const natalSignificator of included) {
    const rays = buildZodiacalAspectPromissors({
      promissor: {
        name: natalSignificator.name,
        longitude: natalSignificator.longitude,
        latitude: natalSignificator.latitude
      },
      obliquity,
      latitudeMode: latitudeMode === "ecliptic" ? "promissor" : "zero",
      ...(aspects ? { aspects } : {})
    });
    for (const natalPromissor of included) {
      if (natalPromissor.name === natalSignificator.name) {
        skipped.push(Object.freeze({
          promissor: natalPromissor.name,
          significator: natalSignificator.name,
          reason: "same-point"
        }));
        continue;
      }
      for (const ray of rays) {
        const geometry = placidianAspectRaySemiArc({
          aspectRay: ray,
          promissorEquatorial: natalPromissor,
          geographicLatitude,
          rightAscensionMC: ramc
        });
        for (const mode of modes) {
          const fixedPoint = mode === "direct" ? ray : natalPromissor;
          const movingPoint = mode === "direct" ? natalPromissor : ray;
          const rayGeometry = mode === "direct" ? placidianRayQuadrant({
            rightAscension: ray.rightAscension,
            declination: ray.declination,
            geographicLatitude,
            rightAscensionMC: ramc
          }) : null;
          const quadrant = mode === "direct"
            ? rayGeometry.quadrant
            : natalPromissor.quadrant;
          const common = {
            promissor: natalPromissor.name,
            significator: natalSignificator.name,
            aspectSourceName: natalSignificator.name,
            aspect: ray.aspect,
            aspectAngle: ray.aspectAngle,
            aspectSide: ray.side,
            aspectRayLongitude: ray.eclipticLongitude,
            aspectRayLatitude: ray.eclipticLatitude,
            aspectRayAltitude: geometry.altitude,
            aspectRayMeridianDelta: geometry.rightAscensionOffsetFromMC,
            quadrantGeometryStatus: rayGeometry?.status ?? "not-applicable",
            direction: mode,
            isConverse: mode === "converse",
            fixedPointName: fixedPoint.name,
            movingPointName: movingPoint.name,
            fixedRightAscension: fixedPoint.rightAscension,
            fixedDeclination: fixedPoint.declination,
            movingRightAscension: movingPoint.rightAscension,
            movingDeclination: movingPoint.declination
          };
          if (mode === "direct" && geometry.status !== "ok") {
            unsupported.push(Object.freeze({
              ...common, status: geometry.status,
              explanation: geometry.explanation
            }));
            continue;
          }
          if (!quadrant) {
            unsupported.push(Object.freeze({
              ...common, status: "unsupported-ray-boundary",
              explanation: "Аспектный луч находится на горизонте или меридиане; квадрант не назначен."
            }));
            continue;
          }
          const result = calculatePtolemySemiArcDirection({
            significator: fixedPoint,
            promissor: movingPoint,
            geographicLatitude,
            rightAscensionMC: ramc,
            quadrant,
            regionMode
          });
          const row = Object.freeze({ ...common, quadrant, ...result });
          if (result.status === "ok") directions.push(row);
          else unsupported.push(row);
        }
      }
    }
  }
  directions.sort((a, b) =>
    a.significator.localeCompare(b.significator, "ru") ||
    a.promissor.localeCompare(b.promissor, "ru") ||
    a.aspectAngle - b.aspectAngle ||
    a.aspectSide.localeCompare(b.aspectSide) ||
    a.direction.localeCompare(b.direction)
  );
  return Object.freeze({
    natalInstant,
    method: "Ptolemy / Placidus-classic zodiacal aspect directions",
    houseSystem: "Placidus",
    latitudeMode,
    regionMode,
    directionMode,
    obliquity,
    includedObjects: Object.freeze(included.filter(item => item.pointType === "planet").map(item => item.name)),
    includedHouseCusps: Object.freeze(includedHouseCusps),
    excludedObjects: Object.freeze(excludedObjects),
    count: directions.length,
    unsupportedCount: unsupported.length,
    skippedCount: skipped.length,
    directions: Object.freeze(directions),
    unsupported: Object.freeze(unsupported),
    skipped: Object.freeze(skipped),
    limitations: Object.freeze([
      includeHouseCusps
        ? "Все 12 куспидов Placidus, включая ASC/IC/DSC/MC, добавлены как зодиакальные точки-источники и цели аспектных лучей; это не отдельный mundane/Under-the-Pole расчёт углов."
        : "По умолчанию аспектные лучи строятся только для натальных объектов; установите includeHouseCusps=true, чтобы добавить все 12 куспидов Placidus, включая ASC/IC/DSC/MC.",
      "Мунданные аспекты и полноценные Under-the-Pole направления углов не реализованы.",
      "Dexter/sinister пока не подписываются: сохраняются нейтральные стороны луча minus/plus.",
      "Классический converse реализован перестановкой фиксированной и движущейся точек; современные обратные дуги не рассчитываются.",
      "Полу́дуги следуют формулам Ptolemy из Regulus Technical Notes, p. 4: DSA=90°+AD и NSA=90°−AD; числовая сверка по сопровождающей таблице и GERMES 2.43 ещё не выполнена.",
      "Ключи датировки, устранение дублей событий и независимая сверка с GERMES 2.43 ещё не выполнены."
    ])
  });
}
