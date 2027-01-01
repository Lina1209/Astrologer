/**
 * Ptolemy / Placidus-classic proportional semi-arc direction kernel.
 * One promissor/significator pair only; this is not yet a chart-wide engine.
 * Convention reference: Regulus Astrology, Technical Notes, pp. 4–5.
 */
const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
const norm = value => ((value % 360) + 360) % 360;
const signed = value => ((value + 540) % 360) - 180;
const TANGENCY_TOLERANCE = 1e-12;

function validateEquatorial(point, label) {
  if (!point || !Number.isFinite(point.rightAscension) ||
      !Number.isFinite(point.declination) ||
      point.declination < -90 || point.declination > 90) {
    throw new TypeError(label + " должны содержать конечные RA и склонение от −90° до +90°.");
  }
}
function ascensionalDifferenceState(declination, geographicLatitude) {
  const product = Math.tan(geographicLatitude * DEG) * Math.tan(declination * DEG);
  if (Math.abs(Math.abs(product) - 1) <= TANGENCY_TOLERANCE) {
    return { status: "grazing", product, value: null };
  }
  if (Math.abs(product) > 1) {
    return { status: "circumpolar", product, value: null };
  }
  return { status: "regular", product, value: Math.asin(product) * RAD };
}
function ascensionalDifference(declination, geographicLatitude) {
  return ascensionalDifferenceState(declination, geographicLatitude).value;
}
function obliqueAscension(point, geographicLatitude) {
  const ad = ascensionalDifference(point.declination, geographicLatitude);
  return ad === null ? null : norm(point.rightAscension - ad);
}
function obliqueDescension(point, geographicLatitude) {
  const ad = ascensionalDifference(point.declination, geographicLatitude);
  return ad === null ? null : norm(point.rightAscension + ad);
}

/**
 * quadrant: 1=houses 1–3, 2=4–6, 3=7–9, 4=10–12.
 * Use quadrant-house positions, never Whole Sign houses, for this input.
 * regionMode selects the eight quadrant formulas or the equivalent
 * oblique-descension convention in quadrants 2 and 3.
 */
export function calculatePtolemySemiArcDirection({
  significator, promissor, geographicLatitude, rightAscensionMC,
  quadrant, regionMode = "quadrant-table"
} = {}) {
  validateEquatorial(significator, "Сигнификатор");
  validateEquatorial(promissor, "Промиссор");
  if (!Number.isFinite(geographicLatitude) || geographicLatitude <= -90 || geographicLatitude >= 90) {
    throw new RangeError("Географическая широта должна быть строго между −90° и +90°.");
  }
  if (!Number.isFinite(rightAscensionMC)) throw new TypeError("Нужно прямое восхождение MC (RAMC).");
  if (![1, 2, 3, 4].includes(quadrant)) throw new RangeError("Квадрант сигнификатора должен быть 1, 2, 3 или 4.");
  if (!["quadrant-table", "oblique-descension"].includes(regionMode)) {
    throw new RangeError("Неизвестная конвенция региона дирекции.");
  }

  const sigADState = ascensionalDifferenceState(significator.declination, geographicLatitude);
  const promADState = ascensionalDifferenceState(promissor.declination, geographicLatitude);
  const unsupported = [sigADState, promADState].find(state => state.status !== "regular");
  if (unsupported) {
    const pointRole = sigADState.status !== "regular" ? "Сигнификатор" : "Промиссор";
    const isGrazing = unsupported.status === "grazing";
    return Object.freeze({
      status: isGrazing ? "unsupported-grazing" : "unsupported-circumpolar",
      arc: null,
      geometryStatus: unsupported.status,
      affectedPoint: pointRole,
      ascensionalDifferenceProduct: unsupported.product,
      explanation: isGrazing
        ? pointRole + " находится на касательной границе восхода/захода: одна полу́дуга вырождается в 0°, пропорциональная дирекция не рассчитывается."
        : pointRole + " циркумполярен: пересечения математического горизонта и конечная полу́дуга не определены."
    });
  }
  const sigAD = sigADState.value;
  const promAD = promADState.value;

  // The fixed significator supplies BOTH the meridian distance and
  // the semi-arc denominator (MD_sig / SA_sig). The moving promissor's
  // semi-arc locates the proportional point on its own path; it is not
  // the denominator of the proportional ratio.
  // For aspect directions the fixed point is the calculated aspect ray.
  // DSA = 90° + AD_sig and NSA = 90° - AD_sig; their sum is 180°.
  const diurnalSemiArc = 90 + sigAD;
  const nocturnalSemiArc = 90 - sigAD;
  const raSig = norm(significator.rightAscension);
  const raProm = norm(promissor.rightAscension);
  const raMC = norm(rightAscensionMC);
  const raIC = norm(raMC + 180);
  const belowHorizon = quadrant === 1 || quadrant === 2;
  const meridianDistance = belowHorizon
    ? Math.abs(signed(raIC - raSig))
    : Math.abs(signed(raMC - raSig));
  const semiArc = belowHorizon ? nocturnalSemiArc : diurnalSemiArc;
  if (semiArc <= 1e-10 || meridianDistance > semiArc + 1e-8) {
    return Object.freeze({ status: "unsupported-semi-arc-position", arc: null,
      meridianDistance, semiArc,
      explanation: "Квадрант не согласуется с полу́дугой и расстоянием до меридиана; проверьте исходную карту." });
  }
  const ratio = meridianDistance / semiArc;
  const oaSig = obliqueAscension(significator, geographicLatitude);
  const oaProm = obliqueAscension(promissor, geographicLatitude);
  const odSig = obliqueDescension(significator, geographicLatitude);
  const odProm = obliqueDescension(promissor, geographicLatitude);
  const useOD = regionMode === "oblique-descension" && (quadrant === 2 || quadrant === 3);
  const regionSig = useOD ? odSig : oaSig;
  const regionProm = useOD ? odProm : oaProm;
  // The published Ptolemy/Alcabitius convention measures both differences
  // from the fixed significator toward the moving promissor:
  // SRC = RA_promissor - RA_significator; SOR = region_promissor - region_significator.
  // Reversing both differences preserves their absolute separation but flips
  // the quadrant-table comparison and can produce the complementary wrong arc.
  const src = norm(raProm - raSig);
  const sor = norm(regionProm - regionSig);
  const difference = Math.abs(src - sor);
  const proportionalPart = difference * ratio;
  let arc;
  if (regionMode === "oblique-descension") {
    arc = src < sor ? src + proportionalPart : src - proportionalPart;
  } else {
    const add = quadrant === 1 || quadrant === 4 ? src < sor : src > sor;
    arc = add ? src + proportionalPart : src - proportionalPart;
  }
  arc = norm(arc);

  return Object.freeze({
    status: "ok",
    method: "Ptolemy / Placidus-classic proportional semi-arc",
    convention: regionMode, quadrant,
    significatorAscensionalDifference: sigAD,
    ascensionalDifference: promAD,
    promissorAscensionalDifference: promAD,
    semiArcPoint: "significator",
    semiArcSelectionBasis: "fixed-significator-quadrant",
    selectedSemiArc: belowHorizon ? "nocturnal" : "diurnal",
    fixedSignificatorSide: belowHorizon ? "below-horizon" : "above-horizon",
    diurnalSemiArc, nocturnalSemiArc,
    meridianDistance, semiArc, proportionalRatio: ratio,
    obliqueAscensionSignificator: oaSig,
    obliqueAscensionPromissor: oaProm,
    obliqueDescensionSignificator: odSig,
    obliqueDescensionPromissor: odProm,
    src, sor, srcSorDifference: difference, proportionalPart,
    directionalArc: arc, rightAscensionMC: raMC, rightAscensionIC: raIC,
    explanation: "Дуга получена по SRC/SOR и пропорциональной части полу́дуги. Для датировки отдельно выберите временной ключ."
  });
}
