/**
 * Numerically solves the six independent intermediate Placidus ecliptic cusps
 * and derives their four antipodal counterparts. This research module is not
 * a primary-direction engine.
 */
import { norm } from "./astro-math.js";
import { calculateLocalSphericalPosition } from "./local-sphere.js";

const EPS = 1e-10;
function bisect(fn, left, right, fLeft) {
  let a = left, b = right, fa = fLeft;
  for (let i = 0; i < 60; i++) {
    const mid = (a + b) / 2, fm = fn(mid);
    if (!Number.isFinite(fm)) return null;
    if (Math.abs(fm) < EPS || b - a < 1e-10) return mid;
    if (Math.sign(fm) === Math.sign(fa)) { a = mid; fa = fm; }
    else b = mid;
  }
  return (a + b) / 2;
}
function evaluate(longitude, options) {
  try {
    const p = calculateLocalSphericalPosition({ longitude, ...options });
    return p.semiArcStatus === "regular" && p.temporalFraction !== null ? p : null;
  } catch { return null; }
}
function solveCusp(target, quadrant, options, samples) {
  const candidates = [], step = 360 / samples;
  let previous = null;
  for (let i = 0; i <= samples; i++) {
    const longitude = i * step, p = evaluate(longitude, options);
    const h = p?.hourAngle, d = p?.diurnalSemiArc;
    const inQuadrant = p && (quadrant === "eastern-diurnal"
      ? h < -1e-8 && h > -d - 1e-7
      : quadrant === "western-nocturnal"
        ? h > d + 1e-7 && h < 180
        : quadrant === "eastern-nocturnal"
          ? h < -d - 1e-7 && h > -180
          : false);
    const current = inQuadrant ? { longitude, value: p.temporalFraction - target } : null;
    if (current && Math.abs(current.value) < 1e-8) candidates.push(norm(longitude));
    if (previous && current && Math.sign(previous.value) !== Math.sign(current.value)) {
      const root = bisect(lambda => {
        const value = evaluate(lambda, options);
        return value ? value.temporalFraction - target : NaN;
      }, previous.longitude, current.longitude, previous.value);
      if (root !== null) candidates.push(norm(root));
    }
    previous = current;
  }
  const unique = candidates.filter((value, index) =>
    candidates.findIndex(other => Math.abs(((value - other + 540) % 360) - 180) < 1e-5) === index
  );
  return {
    status: unique.length === 1 ? "solved" : unique.length ? "ambiguous" : "no-solution",
    longitude: unique.length === 1 ? unique[0] : null,
    candidates: unique,
    targetTemporalFraction: target,
    quadrant
  };
}

/** Solve the six independently positioned intermediate cusps; derive their true antipodes. */
export function calculatePlacidusIntermediateCusps({
  localSiderealTime, geographicLatitude, obliquity, samples = 1440
} = {}) {
  if (![localSiderealTime, geographicLatitude, obliquity].every(Number.isFinite)) {
    throw new TypeError("Местное звёздное время, широта и наклон эклиптики должны быть числами.");
  }
  if (geographicLatitude <= -66 || geographicLatitude >= 66) {
    throw new RangeError("Промежуточные куспиды пока ограничены широтами строго между −66° и +66°.");
  }
  if (obliquity <= 0 || obliquity >= 90) throw new RangeError("Наклон эклиптики должен быть между 0° и 90°.");
  if (!Number.isInteger(samples) || samples < 360 || samples > 14400) {
    throw new RangeError("Число шагов поиска должно быть целым от 360 до 14400.");
  }
  const options = { localSiderealTime, geographicLatitude, obliquity };
  const diagnostics = {
    2: solveCusp(5 / 6, "eastern-nocturnal", options, samples),
    3: solveCusp(2 / 3, "eastern-nocturnal", options, samples),
    5: solveCusp(1 / 3, "western-nocturnal", options, samples),
    6: solveCusp(1 / 6, "western-nocturnal", options, samples),
    11: solveCusp(1 / 3, "eastern-diurnal", options, samples),
    12: solveCusp(1 / 6, "eastern-diurnal", options, samples)
  };
  const solved = Object.values(diagnostics).every(item => item.status === "solved");
  const cusps = solved ? Object.freeze({
    2: diagnostics[2].longitude,
    3: diagnostics[3].longitude,
    5: diagnostics[5].longitude,
    6: diagnostics[6].longitude,
    8: norm(diagnostics[2].longitude + 180),
    9: norm(diagnostics[3].longitude + 180),
    11: diagnostics[11].longitude,
    12: diagnostics[12].longitude
  }) : null;
  return Object.freeze({
    status: solved ? "solved" : "incomplete",
    method: "Численное решение временных долей дневной и ночной полудуг Плацидуса",
    localSiderealTime: norm(localSiderealTime),
    geographicLatitude, obliquity, cusps,
    diagnostics: Object.freeze(diagnostics),
    limitations: Object.freeze([
      "Независимо решаются промежуточные куспиды 2, 3, 5, 6, 11 и 12; 8 и 9 получаются строго противоположными к 2 и 3.",
      "Куспиды 1, 4, 7 и 10 должны поступать из отдельно проверенного расчёта Asc/IC/Desc/MC.",
      "Местное звёздное время и наклон эклиптики передаются вызывающей стороной.",
      "При отсутствии единственного корня возвращается incomplete; неоднозначность не маскируется произвольным выбором.",
      "Это не расчёт position circles и не движок первичных дирекций.",
      "Результат исследовательский до независимой сверки с профессиональными контрольными картами."
    ])
  });
}
