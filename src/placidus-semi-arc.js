/**
 * Placidus semi-arc geometry primitives.
 *
 * This module calculates the astronomical diurnal/nocturnal semi-arcs only.
 * It is a building block, NOT a primary-direction engine or a house-system
 * implementation. Position circles, promissor/significator motion and
 * direction arcs are intentionally not inferred from these values.
 */
const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
const TANGENCY_TOLERANCE = 1e-12;

/**
 * Calculate diurnal and nocturnal semi-arcs from geographic latitude and
 * equatorial declination.
 *
 * AD = asin(tan(phi) * tan(delta))
 * diurnal semi-arc = 90° + AD
 * nocturnal semi-arc = 90° - AD
 *
 * Circumpolar objects have no horizon crossings and therefore no finite
 * semi-arc in this model; they are returned explicitly rather than clamped.
 */
export function calculateSemiArcs({ declination, geographicLatitude } = {}) {
  if (!Number.isFinite(declination) || declination < -90 || declination > 90) {
    throw new RangeError("Склонение должно находиться в диапазоне от −90° до +90°.");
  }
  if (!Number.isFinite(geographicLatitude) ||
      geographicLatitude <= -90 || geographicLatitude >= 90) {
    throw new RangeError("Географическая широта должна быть строго между −90° и +90°.");
  }

  const product = Math.tan(geographicLatitude * DEG) * Math.tan(declination * DEG);
  // At |tan(phi) tan(delta)| = 1, one semi-arc collapses to zero.
  // Mark this boundary explicitly instead of dividing by zero.
  const grazing = Math.abs(Math.abs(product) - 1) <= TANGENCY_TOLERANCE;
  if (grazing) {
    const ascensionalDifference = Math.sign(product) * 90;
    const diurnal = 90 + ascensionalDifference;
    const nocturnal = 90 - ascensionalDifference;
    return Object.freeze({
      status: "grazing", declination, geographicLatitude,
      ascensionalDifference, diurnal, nocturnal,
      hourAngleAtRise: diurnal === 0 ? null : -diurnal,
      hourAngleAtSet: diurnal === 0 ? null : diurnal,
      explanation: "Объект касается математического горизонта; одна полу́дуга имеет нулевую длительность, поэтому временная доля не определена."
    });
  }
  if (product > 1) {
    return Object.freeze({
      status: "circumpolar-above",
      declination,
      geographicLatitude,
      ascensionalDifference: null,
      diurnal: null,
      nocturnal: null,
      hourAngleAtRise: null,
      hourAngleAtSet: null,
      explanation: "Объект не заходит за математический горизонт в данной широте."
    });
  }
  if (product < -1) {
    return Object.freeze({
      status: "circumpolar-below",
      declination,
      geographicLatitude,
      ascensionalDifference: null,
      diurnal: null,
      nocturnal: null,
      hourAngleAtRise: null,
      hourAngleAtSet: null,
      explanation: "Объект не восходит над математическим горизонтом в данной широте."
    });
  }

  const ascensionalDifference = Math.asin(Math.max(-1, Math.min(1, product))) * RAD;
  const diurnal = 90 + ascensionalDifference;
  const nocturnal = 90 - ascensionalDifference;
  return Object.freeze({
    status: "regular",
    declination,
    geographicLatitude,
    ascensionalDifference,
    diurnal,
    nocturnal,
    hourAngleAtRise: -diurnal,
    hourAngleAtSet: diurnal,
    explanation: "Полудуга и ночная полу́дуга рассчитаны для математического горизонта."
  });
}

/**
 * Return the normalized temporal fraction of the relevant semi-arc.
 * Hour angle is signed: negative east of the meridian, positive west.
 * This is a geometric diagnostic, not a Placidus house number.
 */
export function semiArcFraction({ hourAngle, declination, geographicLatitude } = {}) {
  if (!Number.isFinite(hourAngle) || hourAngle < -180 || hourAngle > 180) {
    throw new RangeError("Часовой угол должен находиться в диапазоне от −180° до +180°.");
  }
  const arcs = calculateSemiArcs({ declination, geographicLatitude });
  if (arcs.status !== "regular") {
    return Object.freeze({ ...arcs, fraction: null, hemisphere: null });
  }

  const aboveHorizon = Math.abs(hourAngle) <= arcs.diurnal;
  const hemisphere = aboveHorizon ? "diurnal" : "nocturnal";
  const fraction = aboveHorizon
    ? (hourAngle + arcs.diurnal) / (2 * arcs.diurnal)
    : (hourAngle > 0
        ? (hourAngle - arcs.diurnal) / (2 * arcs.nocturnal)
        : (hourAngle + 360 - arcs.diurnal) / (2 * arcs.nocturnal));
  return Object.freeze({
    ...arcs,
    fraction: Math.max(0, Math.min(1, fraction)),
    hemisphere
  });
}
