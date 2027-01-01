/**
 * Planet-specific Placidus Mundo cusp anchors on a body's own parallel of
 * declination. These are right-ascension positions, not ecliptic longitudes.
 *
 * Each body has its own diurnal/nocturnal semi-arcs. The intermediate cusp
 * anchors are placed at 1/3 and 2/3 of those arcs from the shared MC/IC.
 * The 4th and 10th anchors are common to all bodies.
 *
 * This module supplies cusp anchors only; it does not calculate a complete
 * primary direction, mundane aspects, or a chart-wide direction set.
 */
import { norm } from "./astro-math.js";
import { calculateSemiArcs } from "./placidus-semi-arc.js";

const EPS = 1e-9;

/**
 * Calculate the twelve Placidus Mundo cusp anchors for one body's declination.
 *
 * rightAscensionOfMC is the natal RAMC in degrees [0, 360).
 * declination and geographicLatitude are in degrees.
 */
export function calculatePlanetSpecificMundoCusps({
  rightAscensionOfMC,
  declination,
  geographicLatitude
} = {}) {
  if (!Number.isFinite(rightAscensionOfMC) ||
      rightAscensionOfMC < 0 || rightAscensionOfMC >= 360) {
    throw new RangeError("Прямое восхождение MC должно находиться в диапазоне [0°, 360°).");
  }
  if (!Number.isFinite(declination) || declination < -90 || declination > 90) {
    throw new RangeError("Склонение должно находиться в диапазоне от −90° до +90°.");
  }
  if (!Number.isFinite(geographicLatitude) ||
      geographicLatitude <= -90 || geographicLatitude >= 90) {
    throw new RangeError("Географическая широта должна быть строго между −90° и +90°.");
  }

  const arcs = calculateSemiArcs({ declination, geographicLatitude });
  if (arcs.status !== "regular") {
    return Object.freeze({
      status: arcs.status,
      method: "Planet-specific Placidus Mundo cusp anchors",
      rightAscensionOfMC,
      declination,
      geographicLatitude,
      diurnalSemiArc: arcs.diurnal,
      nocturnalSemiArc: arcs.nocturnal,
      cusps: null,
      explanation: arcs.explanation,
      limitations: Object.freeze([
        "При циркумполярности или касании горизонта конечные индивидуальные куспидные опоры не строятся.",
        "Это прямые восхождения на параллели склонения тела, а не эклиптические долготы куспидов.",
        "Расчёт опор сам по себе не является расчётом первичной дирекции."
      ])
    });
  }

  const mc = rightAscensionOfMC;
  const ic = norm(mc + 180);
  const dsa = arcs.diurnal;
  const nsa = arcs.nocturnal;

  // Above-horizon side: MC -> 11/12 -> Asc, and MC -> 9/8 -> Desc.
  const cusps = {
    1: norm(mc + dsa),
    2: norm(ic - (2 * nsa) / 3),
    3: norm(ic - nsa / 3),
    4: ic,
    5: norm(ic + nsa / 3),
    6: norm(ic + (2 * nsa) / 3),
    7: norm(mc - dsa),
    8: norm(mc - (2 * dsa) / 3),
    9: norm(mc - dsa / 3),
    10: mc,
    11: norm(mc + dsa / 3),
    12: norm(mc + (2 * dsa) / 3)
  };

  // Ascendant/Descendant must agree whether reached via the upper or lower
  // semi-arc. This also guards accidental changes to the arc convention.
  const ascFromNocturnal = norm(ic - nsa);
  const descFromNocturnal = norm(ic + nsa);
  const circularError = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
  const horizonConsistency = {
    ascendant: circularError(cusps[1], ascFromNocturnal),
    descendant: circularError(cusps[7], descFromNocturnal)
  };
  const consistent = Object.values(horizonConsistency).every(error => error < EPS);

  return Object.freeze({
    status: consistent ? "solved" : "inconsistent",
    method: "Planet-specific Placidus Mundo cusp anchors",
    rightAscensionOfMC: mc,
    rightAscensionOfIC: ic,
    declination,
    geographicLatitude,
    ascensionalDifference: arcs.ascensionalDifference,
    diurnalSemiArc: dsa,
    nocturnalSemiArc: nsa,
    cusps: consistent ? Object.freeze(cusps) : null,
    horizonConsistency: Object.freeze(horizonConsistency),
    explanation: "Промежуточные опоры расположены на собственной параллели склонения тела пропорционально его дневной или ночной полу́дуге. IV и X используют общие RA IC/MC; I и VII проверены с обеих сторон горизонта.",
    limitations: Object.freeze([
      "Значения cusps — RA-опоры на индивидуальной параллели склонения, а не эклиптические долготы обычной натальной сетки домов.",
      "Для каждого тела требуется его собственное склонение; нельзя переносить опоры одного тела на другое.",
      "Промиссорные опоры ещё требуется связать с проверенным измерением cuspal distance и полным алгоритмом дирекций.",
      "Не реализованы здесь аспекты в Mundo, пакетное перечисление направлений и проекция дуги на дату.",
      "При циркумполярности и касании горизонта результат явно не строится."
    ])
  });
}
