/**
 * Placidian Mundo proportional-distance primitives.
 *
 * This module contains a small, explicit calculation building block only.
 * It does not calculate planet-specific Placidus cusps, position circles,
 * promissor motion, or complete primary-direction arcs.
 */

/**
 * Scale a promissor's cuspal distance to match the significator's relative
 * position on the relevant semi-arc:
 *
 * CD_promissor = CD_significator / SA_significator * SA_promissor
 *
 * All distances must use the same angular unit (normally right ascension
 * degrees), and both semi-arcs must belong to the same diurnal/nocturnal
 * hemisphere selected by the caller.
 */
export function scaleMundoCuspalDistance({
  significatorCuspalDistance,
  significatorSemiArc,
  promissorSemiArc
} = {}) {
  const values = [significatorCuspalDistance, significatorSemiArc, promissorSemiArc];
  if (!values.every(Number.isFinite)) {
    throw new TypeError("Расстояние и обе полу́дуги должны быть конечными числами.");
  }
  if (significatorCuspalDistance < 0 ||
      significatorSemiArc <= 0 ||
      promissorSemiArc <= 0) {
    throw new RangeError("Расстояние не может быть отрицательным, полу́дуги должны быть больше нуля.");
  }
  return significatorCuspalDistance / significatorSemiArc * promissorSemiArc;
}


/**
 * Calculate one Placidian Mundo conjunction direction from a shared Placidus
 * cuspal anchor. The caller must supply the significator's measured distance
 * from the relevant cusp and the promissor's corresponding cusp RA on its own
 * semi-arc. Both semi-arcs must use the significator's horizon-side selection.
 *
 * This is a pair kernel, not a chart-wide cusp/speculum generator. It does not
 * infer planet-specific cusps, aspect points, or event dates.
 */
export function calculatePlacidianMundoDirection({
  significatorCuspalDistance,
  significatorSemiArc,
  promissorSemiArc,
  promissorCuspalAnchorRightAscension,
  promissorRightAscension,
  semiArcType,
  cuspDistanceDirection = "forward",
  direction = "direct"
} = {}) {
  // Reuse the separately tested proportional-distance primitive.
  const targetDistance = scaleMundoCuspalDistance({
    significatorCuspalDistance,
    significatorSemiArc,
    promissorSemiArc
  });
  if (!Number.isFinite(promissorCuspalAnchorRightAscension) ||
      promissorCuspalAnchorRightAscension < 0 ||
      promissorCuspalAnchorRightAscension >= 360 ||
      !Number.isFinite(promissorRightAscension) ||
      promissorRightAscension < 0 || promissorRightAscension >= 360) {
    throw new RangeError("RA промиссора и его куспидной опоры должны быть в диапазоне [0°, 360°).");
  }
  if (!["diurnal", "nocturnal"].includes(semiArcType)) {
    throw new RangeError("Укажите тип полу́дуги сигнификатора: diurnal или nocturnal.");
  }
  if (!["forward", "backward"].includes(cuspDistanceDirection)) {
    throw new RangeError("Направление измерения от куспида должно быть forward или backward.");
  }
  if (!["direct", "converse"].includes(direction)) {
    throw new RangeError("Направление дирекции должно быть direct или converse.");
  }
  if (significatorCuspalDistance > significatorSemiArc + 1e-8) {
    throw new RangeError("Расстояние сигнификатора от куспида не может превышать выбранную полу́дугу.");
  }

  const targetRightAscension = (
    promissorCuspalAnchorRightAscension +
    (cuspDistanceDirection === "forward" ? targetDistance : -targetDistance) +
    360
  ) % 360;
  const arc = direction === "direct"
    ? (promissorRightAscension - targetRightAscension + 360) % 360
    : (targetRightAscension - promissorRightAscension + 360) % 360;

  return Object.freeze({
    status: "ok",
    method: "Placidian Mundo proportional semi-arc",
    direction,
    semiArcType,
    cuspDistanceDirection,
    significatorCuspalDistance,
    significatorSemiArc,
    promissorSemiArc,
    proportionalRatio: significatorCuspalDistance / significatorSemiArc,
    promissorTargetCuspalDistance: targetDistance,
    promissorCuspalAnchorRightAscension,
    promissorTargetRightAscension: targetRightAscension,
    promissorRightAscension,
    directionalArc: arc,
    dateProjectionStatus: arc < 180 ? "eligible-for-separate-key-projection" : "ambiguous-half-circle",
    explanation: "Целевая позиция промиссора получена переносом пропорционального расстояния от соответствующего индивидуального куспида; дуга измерена по прямому восхождению. Полу́дуга выбрана по стороне горизонта сигнификатора."
  });
}
