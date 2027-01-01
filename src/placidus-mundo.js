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
