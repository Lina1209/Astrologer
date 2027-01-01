/**
 * Placidian Mundo proportional-distance primitives and planet-pair integration.
 *
 * These are research calculation building blocks, not a chart-wide primary
 * direction engine. All angular distances are right-ascension degrees.
 */
import { calculatePlanetSpecificMundoCusps } from "./placidus-mundo-cusps.js";

/**
 * Scale a promissor's cuspal distance to match the significator's relative
 * position on the selected semi-arc:
 * CD_promissor = CD_significator / SA_significator * SA_promissor.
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
  if (significatorCuspalDistance < 0 || significatorSemiArc <= 0 || promissorSemiArc <= 0) {
    throw new RangeError("Расстояние не может быть отрицательным, полу́дуги должны быть больше нуля.");
  }
  return significatorCuspalDistance / significatorSemiArc * promissorSemiArc;
}

/**
 * Low-level pair kernel. The caller supplies the correct promissor-specific
 * cusp anchor and the significator's measured cusp distance.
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
  const targetDistance = scaleMundoCuspalDistance({
    significatorCuspalDistance, significatorSemiArc, promissorSemiArc
  });
  if (!Number.isFinite(promissorCuspalAnchorRightAscension) ||
      promissorCuspalAnchorRightAscension < 0 || promissorCuspalAnchorRightAscension >= 360 ||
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
    (cuspDistanceDirection === "forward" ? targetDistance : -targetDistance) + 360
  ) % 360;
  const arc = direction === "direct"
    ? (promissorRightAscension - targetRightAscension + 360) % 360
    : (targetRightAscension - promissorRightAscension + 360) % 360;

  return Object.freeze({
    status: "ok",
    method: "Placidian Mundo proportional semi-arc",
    direction, semiArcType, cuspDistanceDirection,
    significatorCuspalDistance, significatorSemiArc, promissorSemiArc,
    proportionalRatio: significatorCuspalDistance / significatorSemiArc,
    promissorTargetCuspalDistance: targetDistance,
    promissorCuspalAnchorRightAscension,
    promissorTargetRightAscension: targetRightAscension,
    promissorRightAscension,
    directionalArc: arc,
    dateProjectionStatus: arc < 180 ? "eligible-for-separate-key-projection" : "ambiguous-half-circle",
    explanation: "Целевая позиция промиссора получена переносом пропорционального расстояния от соответствующего индивидуального куспида; дуга измерена по прямому восхождению."
  });
}

const norm = value => ((value % 360) + 360) % 360;
const directedDistance = (from, to, direction) => direction === "forward"
  ? norm(to - from)
  : norm(from - to);

/**
 * End-to-end geometry for one mundane planet pair and one selected house cusp.
 * Both bodies get their own Placidus Mundo RA cusp anchors from their own
 * declinations. The same numbered cusp is used for each body, as in the
 * published Venus–Moon worked example.
 *
 * This wrapper does not infer the relevant cusp or horizon side from a chart;
 * the caller must select cuspNumber, semiArcType and distance orientation.
 */
export function calculatePlacidianMundoPlanetPair({
  rightAscensionOfMC,
  geographicLatitude,
  significatorRightAscension,
  significatorDeclination,
  promissorRightAscension,
  promissorDeclination,
  cuspNumber,
  semiArcType,
  cuspDistanceDirection = "forward",
  direction = "direct"
} = {}) {
  if (!Number.isInteger(cuspNumber) || cuspNumber < 1 || cuspNumber > 12) {
    throw new RangeError("Номер индивидуального куспида должен быть целым от 1 до 12.");
  }
  for (const [name, value] of Object.entries({
    significatorRightAscension, promissorRightAscension
  })) {
    if (!Number.isFinite(value) || value < 0 || value >= 360) {
      throw new RangeError(name + " должен находиться в диапазоне [0°, 360°).");
    }
  }
  if (!["diurnal", "nocturnal"].includes(semiArcType)) {
    throw new RangeError("Укажите тип полу́дуги: diurnal или nocturnal.");
  }
  if (!["forward", "backward"].includes(cuspDistanceDirection)) {
    throw new RangeError("Направление измерения от куспида должно быть forward или backward.");
  }

  const significator = calculatePlanetSpecificMundoCusps({
    rightAscensionOfMC, declination: significatorDeclination, geographicLatitude
  });
  const promissor = calculatePlanetSpecificMundoCusps({
    rightAscensionOfMC, declination: promissorDeclination, geographicLatitude
  });
  if (significator.status !== "solved" || promissor.status !== "solved") {
    return Object.freeze({
      status: "unsupported-cusp-geometry",
      method: "Placidian Mundo planet-pair integration",
      significatorStatus: significator.status,
      promissorStatus: promissor.status,
      directionalArc: null,
      explanation: "Для одного из тел не удалось построить индивидуальные RA-опоры; направление не рассчитывается."
    });
  }

  const significatorCuspalAnchor = significator.cusps[cuspNumber];
  const promissorCuspalAnchor = promissor.cusps[cuspNumber];
  const significatorCuspalDistance = directedDistance(
    significatorCuspalAnchor, significatorRightAscension, cuspDistanceDirection
  );
  const significatorSemiArc = semiArcType === "diurnal"
    ? significator.diurnalSemiArc : significator.nocturnalSemiArc;
  const promissorSemiArc = semiArcType === "diurnal"
    ? promissor.diurnalSemiArc : promissor.nocturnalSemiArc;

  if (significatorCuspalDistance > significatorSemiArc + 1e-8) {
    return Object.freeze({
      status: "significator-outside-selected-semi-arc",
      method: "Placidian Mundo planet-pair integration",
      cuspNumber, significatorCuspalAnchor, significatorCuspalDistance,
      significatorSemiArc, directionalArc: null,
      explanation: "Выбранные номер куспида, сторона и направление измерения не согласуются с положением сигнификатора на выбранной полу́дуге."
    });
  }

  const result = calculatePlacidianMundoDirection({
    significatorCuspalDistance,
    significatorSemiArc,
    promissorSemiArc,
    promissorCuspalAnchorRightAscension: promissorCuspalAnchor,
    promissorRightAscension,
    semiArcType,
    cuspDistanceDirection,
    direction
  });
  return Object.freeze({
    ...result,
    method: "Placidian Mundo planet-specific cusp pair",
    cuspNumber,
    significatorDeclination,
    promissorDeclination,
    significatorCuspalAnchorRightAscension: significatorCuspalAnchor,
    significatorCuspalDistance,
    promissorCuspalAnchorRightAscension: promissorCuspalAnchor,
    significatorCuspSet: significator.cusps,
    promissorCuspSet: promissor.cusps,
    explanation: "Для сигнификатора и промиссора построены отдельные RA-опоры выбранного номера куспида по их собственным склонениям; расстояние сигнификатора масштабировано отношением выбранных полу́дуг."
  });
}
