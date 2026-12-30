/**
 * Placidus under-the-pole significator geometry.
 *
 * This module computes only the pole of one supplied significator.
 * It does NOT yet calculate promissor directions or directional arcs.
 *
 * Pole formula follows Regulus Astrology, Technical Notes on Primary
 * Directions, "Interplanetary Directions – Placidus Under the Pole", p. 10.
 */
const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
const signed = value => ((value + 540) % 360) - 180;
const norm = value => ((value % 360) + 360) % 360;
const TOL = 1e-10;

function validatePoint(point) {
  if (!point || !Number.isFinite(point.rightAscension) ||
      point.rightAscension < 0 || point.rightAscension >= 360 ||
      !Number.isFinite(point.declination) ||
      point.declination <= -90 || point.declination >= 90) {
    throw new TypeError("Сигнификатор должен иметь RA в [0°, 360°) и склонение строго между −90° и +90°.");
  }
}

/**
 * Calculate the Placidus under-the-pole latitude of a significator.
 *
 * Inputs are equatorial coordinates, geographic latitude and RAMC.
 * The horizon side is derived from spherical altitude, not from a
 * Whole-Sign house or an assumed chart quadrant.
 */
export function calculatePlacidusUnderPoleSignificator({
  significator, geographicLatitude, rightAscensionMC
} = {}) {
  validatePoint(significator);
  if (!Number.isFinite(geographicLatitude) ||
      geographicLatitude <= -90 || geographicLatitude >= 90) {
    throw new RangeError("Географическая широта должна быть строго между −90° и +90°.");
  }
  if (!Number.isFinite(rightAscensionMC)) {
    throw new TypeError("Нужно конечное прямое восхождение MC (RAMC).");
  }

  const phi = geographicLatitude * DEG;
  const delta = significator.declination * DEG;
  const ra = significator.rightAscension;
  const ramc = norm(rightAscensionMC);
  const hourAngle = signed(ra - ramc);
  const sinAltitude = Math.sin(phi) * Math.sin(delta) +
    Math.cos(phi) * Math.cos(delta) * Math.cos(hourAngle * DEG);
  const altitude = Math.asin(Math.max(-1, Math.min(1, sinAltitude))) * RAD;

  if (Math.abs(altitude) <= TOL) {
    return Object.freeze({
      status: "unsupported-horizon-boundary",
      altitude,
      explanation: "Сигнификатор точно на горизонте; выбор восточной/западной граничной конвенции не задан."
    });
  }

  const adProduct = Math.tan(phi) * Math.tan(delta);
  if (Math.abs(Math.abs(adProduct) - 1) <= 1e-12) {
    return Object.freeze({
      status: "unsupported-grazing",
      altitude,
      ascensionalDifferenceProduct: adProduct,
      explanation: "Сигнификатор касается горизонта; полу́дуга вырождается."
    });
  }
  if (!Number.isFinite(adProduct) || Math.abs(adProduct) > 1) {
    return Object.freeze({
      status: "unsupported-circumpolar",
      altitude,
      ascensionalDifferenceProduct: adProduct,
      explanation: "Сигнификатор циркумполярен; конечная полу́дуга и полюс этим методом не определяются."
    });
  }

  const ascensionalDifference = Math.asin(adProduct) * RAD;
  const aboveHorizon = altitude > 0;
  const diurnalSemiArc = 90 + ascensionalDifference;
  const nocturnalSemiArc = 90 - ascensionalDifference;
  const meridianDistance = aboveHorizon
    ? Math.abs(hourAngle)
    : Math.abs(signed(ra - norm(ramc + 180)));
  const semiArc = aboveHorizon ? diurnalSemiArc : nocturnalSemiArc;

  if (semiArc <= 0 || meridianDistance > semiArc + 1e-8) {
    return Object.freeze({
      status: "unsupported-inconsistent-geometry",
      altitude,
      ascensionalDifference,
      meridianDistance,
      semiArc,
      explanation: "Сторона горизонта, расстояние до меридиана и полу́дуга не согласуются; проверьте координаты."
    });
  }

  const tangentDeclination = Math.tan(delta);
  if (Math.abs(tangentDeclination) < 1e-14) {
    return Object.freeze({
      status: "unsupported-equatorial-declination",
      altitude,
      ascensionalDifference,
      meridianDistance,
      semiArc,
      explanation: "При нулевом склонении формула полюса вырождается; значение не подменяется числом."
    });
  }

  const proportionalAscensionalDifference =
    meridianDistance * ascensionalDifference / semiArc;
  const pole = Math.atan(
    Math.sin(proportionalAscensionalDifference * DEG) / tangentDeclination
  ) * RAD;

  return Object.freeze({
    status: "ok",
    method: "Placidus under the pole — significator pole",
    significator: Object.freeze({
      rightAscension: ra,
      declination: significator.declination
    }),
    geographicLatitude,
    rightAscensionMC: ramc,
    hourAngle,
    altitude,
    horizonSide: aboveHorizon ? "above-horizon" : "below-horizon",
    ascensionalDifference,
    diurnalSemiArc,
    nocturnalSemiArc,
    selectedSemiArc: aboveHorizon ? "diurnal" : "nocturnal",
    meridianDistance,
    semiArc,
    proportionalAscensionalDifference,
    pole,
    explanation: "Вычислен только полюс фиксированного сигнификатора по Placidus Under the Pole. Это ещё не дуга дирекции и не датировка события."
  });
}
