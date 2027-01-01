/**
 * Zodiacal Placidus-under-the-pole oblique-coordinate and arc kernel.
 *
 * The OA/OD branch is selected from the fixed significator's actual
 * east/west position relative to the natal meridian, using RAMC. No
 * zodiac-sign or Whole-Sign-house shortcut is used.
 *
 * Formulas and controls:
 * - Pole and under-pole AD/OA worked example: Sepharial, Directional
 *   Astrology (1921), ch. XI, pp. 73–74.
 * - East/west OA-vs-OD selection: Regulus Astrology, Technical Notes,
 *   pp. 9–10. Its PUP section states that the PUP conversion changes
 *   the significator-pole formula while retaining the under-pole worksheet
 *   algorithm; the preceding page specifies the hemisphere choice.
 */
const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
const norm = value => ((value % 360) + 360) % 360;
const signed = value => ((value + 540) % 360) - 180;
const TOL = 1e-10;

function validateEquatorial(point, label) {
  if (!point || !Number.isFinite(point.rightAscension) ||
      point.rightAscension < 0 || point.rightAscension >= 360 ||
      !Number.isFinite(point.declination) ||
      point.declination <= -90 || point.declination >= 90) {
    throw new TypeError(label + " должны иметь RA в [0°, 360°) и склонение строго между −90° и +90°.");
  }
}

/**
 * Resolve the fixed significator's hemisphere and the under-pole coordinate.
 * RA(point)-RAMC in (0°,180°) is the eastern half; (-180°,0°) is western.
 * The meridian itself is a boundary and intentionally has no guessed branch.
 */
export function resolvePlacidusUnderPoleBranch({
  significatorRightAscension, rightAscensionMC
} = {}) {
  if (!Number.isFinite(significatorRightAscension) ||
      significatorRightAscension < 0 || significatorRightAscension >= 360 ||
      !Number.isFinite(rightAscensionMC)) {
    throw new TypeError("Для выбора OA/OD нужны корректные RA сигнификатора и RAMC.");
  }
  const meridianDelta = signed(significatorRightAscension - norm(rightAscensionMC));
  if (Math.abs(meridianDelta) <= TOL ||
      Math.abs(Math.abs(meridianDelta) - 180) <= TOL) {
    return Object.freeze({
      status: "unsupported-meridian-boundary",
      meridianDelta,
      hemisphere: null,
      branch: null,
      explanation: "Сигнификатор находится на верхнем или нижнем меридиане; восточная/западная ветвь неоднозначна."
    });
  }
  const hemisphere = meridianDelta > 0 ? "eastern" : "western";
  const branch = hemisphere === "eastern" ? "ascension" : "descension";
  return Object.freeze({
    status: "ok",
    meridianDelta,
    hemisphere,
    branch,
    coordinate: branch === "ascension" ? "obliqueAscension" : "obliqueDescension",
    explanation: hemisphere === "eastern"
      ? "Сигнификатор в восточной половине карты: используется OA (RA − AD под полюсом)."
      : "Сигнификатор в западной половине карты: используется OD (RA + AD под полюсом)."
  });
}

function obliqueCoordinatesUnderPole(point, pole) {
  const product = Math.tan(pole * DEG) * Math.tan(point.declination * DEG);
  if (Math.abs(Math.abs(product) - 1) <= 1e-12) {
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
 * significatorPole is calculated separately by
 * calculatePlacidusUnderPoleSignificator(). RAMC selects OA in the eastern
 * half and OD in the western half. The moving point uses the same fixed
 * significator pole and the same selected coordinate branch.
 *
 * Inputs are zodiacal equatorial coordinates (normally ecliptic latitude 0).
 * This is not a mundane direction, chart-wide enumeration, converse arc,
 * aspect generator, or time-key/date conversion.
 */
export function calculatePlacidusUnderPoleZodiacalDirection({
  significator, promissor, significatorPole, rightAscensionMC
} = {}) {
  validateEquatorial(significator, "Сигнификатор");
  validateEquatorial(promissor, "Промиссор");
  if (!Number.isFinite(significatorPole) || significatorPole <= -90 || significatorPole >= 90) {
    throw new RangeError("Полюс сигнификатора должен быть строго между −90° и +90°.");
  }
  const selection = resolvePlacidusUnderPoleBranch({
    significatorRightAscension: significator.rightAscension,
    rightAscensionMC
  });
  if (selection.status !== "ok") {
    return Object.freeze({
      status: selection.status,
      arc: null,
      significatorPole,
      meridianDelta: selection.meridianDelta,
      explanation: selection.explanation
    });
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
      branch: selection.branch,
      hemisphere: selection.hemisphere,
      significatorPole,
      affectedPoint: unsupported.affectedPoint,
      ascensionalDifferenceProduct: unsupported.product,
      explanation: unsupported.explanation
    });
  }

  const coordinateName = selection.coordinate;
  const significatorCoordinate = fixed[coordinateName];
  const promissorCoordinate = moving[coordinateName];
  const signedDifference = signed(significatorCoordinate - promissorCoordinate);
  // A directional arc is the positive angular separation on the circle.
  // Keep orientation in signedDifference; never report the complementary
  // 360°−arc merely because the coordinate subtraction crosses 0°.
  const arc = Math.abs(signedDifference);

  return Object.freeze({
    status: "ok",
    method: "Placidus under the pole — zodiacal",
    direction: "direct",
    branch: selection.branch,
    hemisphere: selection.hemisphere,
    meridianDelta: selection.meridianDelta,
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
    explanation: "Ветвь выбрана по фактической восточной/западной половине относительно натального меридиана: восток — OA, запад — OD. Дуга — разность координат промиссора и фиксированного сигнификатора под одним и тем же полюсом. Это прямая зодиакальная пара; временной ключ и дата не рассчитываются."
  });
}
