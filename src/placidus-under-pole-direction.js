/**
 * Zodiacal Placidus-under-the-pole oblique-coordinate and arc kernel.
 *
 * This is one direct zodiacal promissor/significator pair only.
 * It deliberately requires the ascension/descension branch to be supplied:
 * the caller must establish which side of the meridian is being directed.
 * It does not infer a branch from zodiac signs or Whole-Sign houses.
 *
 * The under-pole ascensional-difference formula and worked Sun/Venus
 * example follow Sepharial, Directional Astrology (1921), ch. XI, pp. 73–74.
 * Astro Gold independently identifies Placidus-under-the-pole as a
 * zodiacal-only method, distinct from Placidus semi-arc and Regiomontanus.
 */
const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
const norm = value => ((value % 360) + 360) % 360;
const signed = value => ((value + 540) % 360) - 180;
const TOL = 1e-12;

function validateEquatorial(point, label) {
  if (!point || !Number.isFinite(point.rightAscension) ||
      point.rightAscension < 0 || point.rightAscension >= 360 ||
      !Number.isFinite(point.declination) ||
      point.declination <= -90 || point.declination >= 90) {
    throw new TypeError(label + " должны иметь RA в [0°, 360°) и склонение строго между −90° и +90°.");
  }
}

function obliqueCoordinatesUnderPole(point, pole) {
  const product = Math.tan(pole * DEG) * Math.tan(point.declination * DEG);
  if (Math.abs(Math.abs(product) - 1) <= TOL) {
    return { status: "unsupported-grazing", product, ascensionalDifference: null,
      explanation: "Точка касается горизонта под заданным полюсом; OA/OD вырождены." };
  }
  if (!Number.isFinite(product) || Math.abs(product) > 1) {
    return { status: "unsupported-circumpolar", product, ascensionalDifference: null,
      explanation: "Точка циркумполярна относительно заданного полюса; действительное OA/OD не существует." };
  }
  const ascensionalDifference = Math.asin(product) * RAD;
  const rightAscension = point.rightAscension;
  return {
    status: "ok",
    ascensionalDifference,
    obliqueAscension: norm(rightAscension - ascensionalDifference),
    obliqueDescension: norm(rightAscension + ascensionalDifference)
  };
}

/**
 * Direct zodiacal Placidus-under-the-pole direction for one pair.
 *
 * significatorPole must be the pole already computed for the fixed
 * significator by calculatePlacidusUnderPoleSignificator().
 * Both supplied points must be equatorial coordinates of the zodiacal
 * positions used by this calculation (e.g. ecliptic latitude zero).
 * branch is explicit because historical sources distinguish OA and OD
 * according to the actual directional hemisphere.
 */
export function calculatePlacidusUnderPoleZodiacalDirection({
  significator, promissor, significatorPole, branch
} = {}) {
  validateEquatorial(significator, "Сигнификатор");
  validateEquatorial(promissor, "Промиссор");
  if (!Number.isFinite(significatorPole) || significatorPole <= -90 || significatorPole >= 90) {
    throw new RangeError("Полюс сигнификатора должен быть строго между −90° и +90°.");
  }
  if (!["ascension", "descension"].includes(branch)) {
    throw new RangeError("Ветвь должна быть явно указана: ascension или descension.");
  }

  const fixed = obliqueCoordinatesUnderPole(significator, significatorPole);
  const moving = obliqueCoordinatesUnderPole(promissor, significatorPole);
  const unsupported = fixed.status !== "ok" ? { ...fixed, affectedPoint: "significator" }
    : moving.status !== "ok" ? { ...moving, affectedPoint: "promissor" }
    : null;
  if (unsupported) {
    return Object.freeze({
      status: unsupported.status,
      arc: null,
      branch,
      significatorPole,
      affectedPoint: unsupported.affectedPoint,
      ascensionalDifferenceProduct: unsupported.product,
      explanation: unsupported.explanation
    });
  }

  const coordinateName = branch === "ascension" ? "obliqueAscension" : "obliqueDescension";
  const significatorCoordinate = fixed[coordinateName];
  const promissorCoordinate = moving[coordinateName];
  const signedDifference = signed(significatorCoordinate - promissorCoordinate);
  const arc = norm(significatorCoordinate - promissorCoordinate);

  return Object.freeze({
    status: "ok",
    method: "Placidus under the pole — zodiacal",
    direction: "direct",
    branch,
    coordinate: coordinateName,
    significatorPole,
    significator: Object.freeze({
      rightAscension: significator.rightAscension,
      declination: significator.declination,
      ascensionalDifferenceUnderPole: fixed.ascensionalDifference,
      obliqueAscensionUnderPole: fixed.obliqueAscension,
      obliqueDescensionUnderPole: fixed.obliqueDescension,
      selectedCoordinate: significatorCoordinate
    }),
    promissor: Object.freeze({
      rightAscension: promissor.rightAscension,
      declination: promissor.declination,
      ascensionalDifferenceUnderPole: moving.ascensionalDifference,
      obliqueAscensionUnderPole: moving.obliqueAscension,
      obliqueDescensionUnderPole: moving.obliqueDescension,
      selectedCoordinate: promissorCoordinate
    }),
    signedDifference,
    arc,
    explanation: "Дуга — разность выбранных OA/OD промиссора под полюсом фиксированного сигнификатора и OA/OD самого сигнификатора под его собственным полюсом. Это только прямая зодиакальная пара; временной ключ и дата здесь не рассчитываются."
  });
}
