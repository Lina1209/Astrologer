/**
 * Forward and inverse Placidian Mundo position transformations.
 *
 * This module implements the semi-arc proportional-position equations for
 * one equatorial point at a time. It is a research calculation primitive,
 * not a chart-wide primary-direction engine.
 */
import { norm } from "./astro-math.js";
import { calculateSemiArcs } from "./placidus-semi-arc.js";

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
const EPS = 1e-9;

function signedAngle(value) {
  const result = ((value + 540) % 360) - 180;
  return Math.abs(result + 180) < EPS ? 180 : result;
}

function validateEquatorial({ rightAscension, declination, ramc, geographicLatitude }) {
  if (![rightAscension, declination, ramc, geographicLatitude].every(Number.isFinite)) {
    throw new TypeError("RA, склонение, RAMC и географическая широта должны быть числами.");
  }
  if (rightAscension < 0 || rightAscension >= 360 || ramc < 0 || ramc >= 360) {
    throw new RangeError("RA и RAMC должны находиться в диапазоне [0°, 360°).");
  }
  if (declination < -90 || declination > 90) {
    throw new RangeError("Склонение должно находиться в диапазоне от −90° до +90°.");
  }
  if (geographicLatitude <= -90 || geographicLatitude >= 90) {
    throw new RangeError("Географическая широта должна быть строго между −90° и +90°.");
  }
}

function altitudeFor(hourAngle, declination, latitude) {
  const h = hourAngle * DEG;
  const d = declination * DEG;
  const p = latitude * DEG;
  const sinAltitude = Math.sin(p) * Math.sin(d) +
    Math.cos(p) * Math.cos(d) * Math.cos(h);
  return Math.asin(Math.max(-1, Math.min(1, sinAltitude))) * RAD;
}

/**
 * Convert a point's actual RA/declination to its equatorial Mundane Position.
 *
 * Above the horizon, preserve |hour angle| / diurnal semi-arc.
 * Below the horizon, preserve |hour angle from IC| / nocturnal semi-arc.
 * The returned mundaneRightAscension lies on the celestial equator.
 */
export function calculatePlacidianMundoPosition({
  rightAscension,
  declination,
  ramc,
  geographicLatitude
} = {}) {
  validateEquatorial({ rightAscension, declination, ramc, geographicLatitude });
  const arcs = calculateSemiArcs({ declination, geographicLatitude });
  if (arcs.status !== "regular") {
    return Object.freeze({
      status: arcs.status,
      method: "Placidian Mundo forward position",
      rightAscension,
      declination,
      ramc,
      geographicLatitude,
      mundaneRightAscension: null,
      proportion: null,
      explanation: arcs.explanation
    });
  }

  const hourAngle = signedAngle(rightAscension - ramc);
  const altitude = altitudeFor(hourAngle, declination, geographicLatitude);
  const onHorizon = Math.abs(altitude) <= EPS;
  const aboveHorizon = altitude > EPS || (onHorizon && Math.abs(hourAngle) <= arcs.diurnal + EPS);
  const referenceRightAscension = aboveHorizon ? ramc : norm(ramc + 180);
  const semiArc = aboveHorizon ? arcs.diurnal : arcs.nocturnal;
  const referenceHourAngle = aboveHorizon
    ? hourAngle
    : signedAngle(rightAscension - referenceRightAscension);
  const proportion = Math.abs(referenceHourAngle) / semiArc;

  if (proportion > 1 + EPS) {
    return Object.freeze({
      status: "inconsistent-horizon-geometry",
      method: "Placidian Mundo forward position",
      rightAscension, declination, ramc, geographicLatitude,
      hourAngle, altitude, proportion,
      mundaneRightAscension: null,
      explanation: "Часовой угол не помещается в выбранную полу́дугу; позиция не построена."
    });
  }

  const mundaneRightAscension = norm(
    referenceRightAscension + Math.sign(referenceHourAngle) * 90 * Math.min(1, proportion)
  );
  return Object.freeze({
    status: "solved",
    method: "Placidian Mundo forward position",
    rightAscension,
    declination,
    ramc,
    geographicLatitude,
    hourAngle,
    altitude,
    horizonSide: onHorizon ? "on-horizon" : aboveHorizon ? "above" : "below",
    semiArcType: aboveHorizon ? "diurnal" : "nocturnal",
    semiArc,
    referenceRightAscension,
    referenceHourAngle,
    proportion,
    mundaneRightAscension,
    explanation: "Меридиональное расстояние точки от MC/IC отнесено к её собственной дневной/ночной полу́дуге; та же доля перенесена на экватор."
  });
}

/**
 * Inverse transformation: map an equatorial Mundane Position back to the
 * RA of a point with the supplied declination.
 */
export function calculatePlacidianMundoInverse({
  mundaneRightAscension,
  declination,
  ramc,
  geographicLatitude
} = {}) {
  if (![mundaneRightAscension, declination, ramc, geographicLatitude].every(Number.isFinite)) {
    throw new TypeError("Мунданное RA, склонение, RAMC и широта должны быть числами.");
  }
  if (mundaneRightAscension < 0 || mundaneRightAscension >= 360 ||
      ramc < 0 || ramc >= 360) {
    throw new RangeError("Мунданное RA и RAMC должны находиться в диапазоне [0°, 360°).");
  }
  if (declination < -90 || declination > 90 ||
      geographicLatitude <= -90 || geographicLatitude >= 90) {
    throw new RangeError("Недопустимое склонение или географическая широта.");
  }

  const arcs = calculateSemiArcs({ declination, geographicLatitude });
  if (arcs.status !== "regular") {
    return Object.freeze({
      status: arcs.status,
      method: "Placidian Mundo inverse position",
      mundaneRightAscension,
      declination,
      ramc,
      geographicLatitude,
      rightAscension: null,
      explanation: arcs.explanation
    });
  }

  const mcOffset = signedAngle(mundaneRightAscension - ramc);
  const aboveHorizon = Math.abs(mcOffset) <= 90 + EPS;
  const referenceRightAscension = aboveHorizon ? ramc : norm(ramc + 180);
  const referenceOffset = aboveHorizon
    ? mcOffset
    : signedAngle(mundaneRightAscension - referenceRightAscension);
  const proportion = Math.abs(referenceOffset) / 90;
  const semiArc = aboveHorizon ? arcs.diurnal : arcs.nocturnal;
  const rightAscension = norm(
    referenceRightAscension + Math.sign(referenceOffset) * semiArc * proportion
  );

  return Object.freeze({
    status: "solved",
    method: "Placidian Mundo inverse position",
    mundaneRightAscension,
    declination,
    ramc,
    geographicLatitude,
    horizonSide: Math.abs(Math.abs(mcOffset) - 90) <= EPS
      ? "on-horizon"
      : aboveHorizon ? "above" : "below",
    semiArcType: aboveHorizon ? "diurnal" : "nocturnal",
    semiArc,
    referenceRightAscension,
    referenceOffset,
    proportion,
    rightAscension,
    explanation: "Мунданная доля от MC/IC перенесена обратно на индивидуальную полу́дугу точки заданного склонения."
  });
}

/**
 * One-pair mundane conjunction: the promissor is moved to the significator's
 * equatorial Mundane Position. The signed arc convention is explicit.
 */
export function calculatePlacidianMundoConjunction({
  significatorRightAscension,
  significatorDeclination,
  promissorRightAscension,
  promissorDeclination,
  ramc,
  geographicLatitude,
  direction = "direct"
} = {}) {
  if (!["direct", "converse"].includes(direction)) {
    throw new RangeError("Направление должно быть direct или converse.");
  }
  const significator = calculatePlacidianMundoPosition({
    rightAscension: significatorRightAscension,
    declination: significatorDeclination,
    ramc,
    geographicLatitude
  });
  if (significator.status !== "solved") {
    return Object.freeze({
      status: "unsupported-significator-position",
      method: "Placidian Mundo conjunction",
      significator,
      promissorEndpointRightAscension: null,
      directionalArc: null
    });
  }

  const endpoint = calculatePlacidianMundoInverse({
    mundaneRightAscension: significator.mundaneRightAscension,
    declination: promissorDeclination,
    ramc,
    geographicLatitude
  });
  if (endpoint.status !== "solved") {
    return Object.freeze({
      status: "unsupported-promissor-position",
      method: "Placidian Mundo conjunction",
      significator,
      endpoint,
      promissorEndpointRightAscension: null,
      directionalArc: null
    });
  }

  const directArc = signedAngle(promissorRightAscension - endpoint.rightAscension);
  const directionalArc = direction === "direct" ? directArc : -directArc;
  return Object.freeze({
    status: "solved",
    method: "Placidian Mundo conjunction",
    direction,
    significator,
    endpoint,
    promissorRightAscension,
    promissorEndpointRightAscension: endpoint.rightAscension,
    directionalArc,
    arcConvention: "signed initial-promissor RA minus endpoint RA, wrapped to (-180°, 180°]",
    dateProjectionStatus: "requires-separate-key-and-motion-convention"
  });
}

/**
 * Direct one promissor to a mundane aspect point of a fixed significator.
 *
 * In the primary-mundane convention, the aspect is laid off from the
 * significator's actual mundane position, then the promissor is moved to the
 * corresponding mundane position using its own declination and semi-arc.
 * This is deliberately distinct from a zodiacal aspect point on the ecliptic.
 *
 * aspectOrientation selects the two equatorial mundane branches:
 * "forward" adds the angle; "backward" subtracts it. It is not a claim that
 * these labels alone encode every historical dexter/sinister convention.
 */
export function calculatePlacidianMundoAspectDirection({
  significatorRightAscension,
  significatorDeclination,
  promissorRightAscension,
  promissorDeclination,
  ramc,
  geographicLatitude,
  aspectAngle,
  aspectOrientation = "forward",
  direction = "direct"
} = {}) {
  if (!Number.isFinite(aspectAngle) || aspectAngle < 0 || aspectAngle > 180) {
    throw new RangeError("Угол мунданного аспекта должен быть числом от 0° до 180°.");
  }
  if (!["forward", "backward"].includes(aspectOrientation)) {
    throw new RangeError("Ветвь мунданного аспекта должна быть forward или backward.");
  }
  if (!["direct", "converse"].includes(direction)) {
    throw new RangeError("Направление должно быть direct или converse.");
  }

  const significator = calculatePlacidianMundoPosition({
    rightAscension: significatorRightAscension,
    declination: significatorDeclination,
    ramc,
    geographicLatitude
  });
  if (significator.status !== "solved") {
    return Object.freeze({
      status: "unsupported-significator-position",
      method: "Placidian Mundo mundane aspect direction",
      significator,
      aspectPointMundaneRightAscension: null,
      promissorEndpointRightAscension: null,
      directionalArc: null
    });
  }

  const signedAspect = aspectOrientation === "forward" ? aspectAngle : -aspectAngle;
  const aspectPointMundaneRightAscension = norm(
    significator.mundaneRightAscension + signedAspect
  );
  const endpoint = calculatePlacidianMundoInverse({
    mundaneRightAscension: aspectPointMundaneRightAscension,
    declination: promissorDeclination,
    ramc,
    geographicLatitude
  });
  if (endpoint.status !== "solved") {
    return Object.freeze({
      status: "unsupported-promissor-position",
      method: "Placidian Mundo mundane aspect direction",
      significator,
      aspectPointMundaneRightAscension,
      endpoint,
      promissorEndpointRightAscension: null,
      directionalArc: null
    });
  }

  const directArc = signedAngle(promissorRightAscension - endpoint.rightAscension);
  const directionalArc = direction === "direct" ? directArc : -directArc;
  return Object.freeze({
    status: "solved",
    method: "Placidian Mundo mundane aspect direction",
    direction,
    aspectAngle,
    aspectOrientation,
    significator,
    aspectPointMundaneRightAscension,
    endpoint,
    promissorRightAscension,
    promissorEndpointRightAscension: endpoint.rightAscension,
    directionalArc,
    arcConvention: "signed initial-promissor RA minus the inverse-transformed mundane aspect endpoint, wrapped to (-180°, 180°]",
    dateProjectionStatus: "requires-separate-key-and-motion-convention",
    explanation: "Мунданная точка аспекта построена прибавлением или вычитанием угла от фактической мунданной позиции сигнификатора; конечная позиция промиссора восстановлена на его собственной полу́дуге по его склонению."
  });
}

