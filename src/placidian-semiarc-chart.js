/**
 * Batch chart-level diagnostics for Placidus/Ptolemaic semi-arc geometry.
 *
 * Each point is transformed on its own declination circle. The output
 * classifies its horizon/meridian quadrant and preserves unsupported
 * circumpolar or grazing states instead of inventing a semi-arc fraction.
 * This is chart geometry, not yet a complete direction enumerator.
 */
import { calculatePlacidianMundoPosition } from "./placidian-mundo-position.js";

const EPS = 1e-8;

/**
 * Classify one solved semi-arc position into a geometric sky quadrant.
 *
 * meridianOffset is RA - RAMC (not the conventional local hour angle,
 * which has the opposite sign): positive means east of the meridian.
 */
function classifyQuadrant(position) {
  const { altitude, hourAngle: meridianOffset } = position;
  if (Math.abs(altitude) <= EPS) return "horizon-boundary";
  if (Math.abs(meridianOffset) <= EPS ||
      Math.abs(Math.abs(meridianOffset) - 180) <= EPS) {
    return "meridian-boundary";
  }
  const vertical = altitude > 0 ? "upper" : "lower";
  const horizontal = meridianOffset > 0 ? "east" : "west";
  return vertical + "-" + horizontal;
}

/**
 * Calculate Placidus semi-arc position diagnostics for all supplied chart
 * points. points is an object: { Sun: { rightAscension, declination }, ... }.
 */
export function calculatePlacidianSemiArcChartPositions({
  points,
  ramc,
  geographicLatitude
} = {}) {
  if (!points || typeof points !== "object" || Array.isArray(points) ||
      Object.keys(points).length === 0) {
    throw new TypeError("Передайте непустой объект натальных точек с RA и склонением.");
  }
  if (!Number.isFinite(ramc) || ramc < 0 || ramc >= 360) {
    throw new RangeError("RAMC должен находиться в диапазоне [0°, 360°).");
  }
  if (!Number.isFinite(geographicLatitude) ||
      geographicLatitude <= -90 || geographicLatitude >= 90) {
    throw new RangeError("Географическая широта должна быть строго между −90° и +90°.");
  }

  const results = {};
  let solved = 0;
  let unsupported = 0;
  for (const [name, point] of Object.entries(points)) {
    if (!point || typeof point !== "object" || Array.isArray(point) ||
        !Number.isFinite(point.rightAscension) ||
        !Number.isFinite(point.declination)) {
      throw new TypeError("Для точки «" + name + "» нужны числовые RA и склонение.");
    }
    const position = calculatePlacidianMundoPosition({
      rightAscension: point.rightAscension,
      declination: point.declination,
      ramc,
      geographicLatitude
    });
    if (position.status !== "solved") {
      unsupported += 1;
      results[name] = Object.freeze({
        name,
        status: position.status,
        quadrant: null,
        semiArcType: null,
        semiArc: null,
        proportion: null,
        mundaneRightAscension: null,
        explanation: position.explanation
      });
      continue;
    }
    solved += 1;
    results[name] = Object.freeze({
      name,
      status: "solved",
      quadrant: classifyQuadrant(position),
      horizonSide: position.horizonSide,
      semiArcType: position.semiArcType,
      semiArc: position.semiArc,
      meridianOffset: position.hourAngle,
      altitude: position.altitude,
      proportion: position.proportion,
      mundaneRightAscension: position.mundaneRightAscension,
      explanation: position.explanation
    });
  }

  return Object.freeze({
    status: unsupported === 0 ? "solved" : solved === 0 ? "unsupported" : "partial",
    method: "Placidian/Ptolemaic semi-arc chart positions",
    ramc,
    geographicLatitude,
    pointCount: Object.keys(points).length,
    solvedCount: solved,
    unsupportedCount: unsupported,
    positions: Object.freeze(results),
    limitations: Object.freeze([
      "Квадрантные метки описывают положение относительно математического горизонта и меридиана; это не номера домов.",
      "Для каждой точки используется её собственное склонение и собственная дневная/ночная полу́дуга.",
      "Циркумполярные и касательные точки сохраняются как неподдерживаемые; доля полу́дуги для них не выдумывается.",
      "Этот слой не перечисляет пары промиссор–сигнификатор, аспекты, классические converse или даты дирекций."
    ])
  });
}
