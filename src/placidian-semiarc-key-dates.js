/**
 * Attach symbolic Ptolemy/Naibod key-date estimates to validated
 * Placidus semi-arc mundane direction candidates.
 *
 * Classical converse is deliberately excluded: it is produced by swapping
 * promissor/significator roles and must not be converted by negating an arc.
 */
import { convertPrimaryDirectionArcToKeyDate } from "./primary-direction-key-date.js";

const SUPPORTED_KEYS = new Set(["ptolemy", "naibod"]);
const HALF_CIRCLE_EPSILON = 1e-8;

function validateCandidates(candidates) {
  if (!Array.isArray(candidates)) {
    throw new TypeError("candidates должен быть массивом кандидатов дирекций.");
  }
  for (const candidate of candidates) {
    if (!candidate || typeof candidate !== "object" ||
        typeof candidate.motion !== "string" ||
        typeof candidate.status !== "string") {
      throw new TypeError("Каждый кандидат должен содержать motion и status.");
    }
    if (candidate.status === "solved" && !Number.isFinite(candidate.directionalArc)) {
      throw new TypeError("Для решённого кандидата нужна числовая directionalArc.");
    }
  }
}

/**
 * @param {object} options
 * @param {Array<object>} options.candidates Output candidates from the
 *   semi-arc mundane aspect enumerator.
 * @param {string} options.natalInstant ISO birth instant with explicit zone.
 * @param {string[]} [options.keys] Ptolemy and/or Naibod.
 * @param {boolean} [options.includeModernConverse=false] Explicitly include
 *   modern converse estimates as the opposite signed arc.
 */
export function projectPlacidianSemiArcKeyDates({
  candidates,
  natalInstant,
  keys = ["ptolemy", "naibod"],
  includeModernConverse = false
} = {}) {
  validateCandidates(candidates);
  if (!Array.isArray(keys) || keys.length === 0 ||
      keys.some(key => !SUPPORTED_KEYS.has(key)) ||
      new Set(keys).size !== keys.length) {
    throw new RangeError("Ключи должны быть уникальным непустым списком ptolemy и/или naibod.");
  }
  if (typeof includeModernConverse !== "boolean") {
    throw new TypeError("includeModernConverse должен быть логическим значением.");
  }

  const results = [];
  for (const candidate of candidates) {
    if (candidate.status !== "solved") {
      results.push(Object.freeze({
        candidateId: candidate.id ?? null,
        motion: candidate.motion,
        status: "not-projected",
        reason: "unsupported-geometric-candidate",
        dates: Object.freeze([])
      }));
      continue;
    }

    if (candidate.motion === "classical-converse") {
      results.push(Object.freeze({
        candidateId: candidate.id ?? null,
        motion: candidate.motion,
        status: "not-projected",
        reason: "classical-converse-requires-role-swapped-geometric-calculation",
        dates: Object.freeze([])
      }));
      continue;
    }

    if (candidate.motion !== "direct") {
      results.push(Object.freeze({
        candidateId: candidate.id ?? null,
        motion: candidate.motion,
        status: "not-projected",
        reason: "unsupported-motion-convention",
        dates: Object.freeze([])
      }));
      continue;
    }

    const arc = candidate.directionalArc;
    if (Math.abs(Math.abs(arc) - 180) <= HALF_CIRCLE_EPSILON) {
      results.push(Object.freeze({
        candidateId: candidate.id ?? null,
        motion: candidate.motion,
        status: "ambiguous",
        reason: "half-circle-direction-sign-is-ambiguous",
        dates: Object.freeze([])
      }));
      continue;
    }

    const projections = [];
    if (arc >= 0) {
      for (const key of keys) {
        projections.push(Object.freeze({
          convention: "direct",
          key,
          result: convertPrimaryDirectionArcToKeyDate({
            natalInstant, signedArc: arc, key, directionConvention: "direct"
          })
        }));
      }
    } else {
      results.push(Object.freeze({
        candidateId: candidate.id ?? null,
        motion: candidate.motion,
        status: "not-projected",
        reason: "negative-arc-is-not-assumed-to-be-direct",
        dates: Object.freeze([])
      }));
      if (includeModernConverse) {
        for (const key of keys) {
          projections.push(Object.freeze({
            convention: "modern-converse",
            key,
            result: convertPrimaryDirectionArcToKeyDate({
              natalInstant, signedArc: -Math.abs(arc), key,
              directionConvention: "modern-converse"
            })
          }));
        }
      }
      if (projections.length) {
        results[results.length - 1] = Object.freeze({
          candidateId: candidate.id ?? null,
          motion: "modern-converse",
          status: "projected",
          reason: "explicit-modern-converse-option",
          dates: Object.freeze(projections)
        });
      }
      continue;
    }

    if (includeModernConverse && arc > 0) {
      for (const key of keys) {
        projections.push(Object.freeze({
          convention: "modern-converse",
          key,
          result: convertPrimaryDirectionArcToKeyDate({
            natalInstant, signedArc: -arc, key,
            directionConvention: "modern-converse"
          })
        }));
      }
    }

    results.push(Object.freeze({
      candidateId: candidate.id ?? null,
      motion: candidate.motion,
      status: "projected",
      reason: null,
      dates: Object.freeze(projections)
    }));
  }

  return Object.freeze({
    status: "completed",
    natalInstant,
    keys: Object.freeze([...keys]),
    includeModernConverse,
    dateType: "symbolic-key estimate",
    results: Object.freeze(results),
    limitations: Object.freeze([
      "Ключевые даты являются символическими оценками, а не эфемеридными событиями.",
      "Классическая converse не датируется инверсией знака: ей нужен отдельный расчёт с перестановкой ролей и независимая проверка принятой конвенции.",
      "Современная converse включается только по явному запросу и использует отрицательную дугу той же величины.",
      "Даты наследуют точность и ограничения исходной геометрической дирекции."
    ])
  });
}
