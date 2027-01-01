/**
 * Integrated report for Placidus semi-arc mundane aspect directions.
 *
 * Keeps geometric candidates, symbolic key-date projections and the
 * diagnostic SVG/HTML chart together without implying a complete,
 * independently validated primary-direction engine.
 */
import { enumeratePlacidianSemiArcMundaneAspects } from "./placidian-semiarc-aspect-directions.js";
import { projectPlacidianSemiArcKeyDates } from "./placidian-semiarc-key-dates.js";
import { renderDirectionalArcChart } from "./direction-chart.js";

export function buildPlacidianSemiArcAspectReport({
  points,
  ramc,
  geographicLatitude,
  aspects,
  natalInstant,
  orientations = ["forward", "backward"],
  includeClassicalConverse = true,
  keys = ["ptolemy", "naibod"],
  includeModernConverse = false
} = {}) {
  const geometry = enumeratePlacidianSemiArcMundaneAspects({
    points,
    ramc,
    geographicLatitude,
    aspects,
    orientations,
    includeClassicalConverse
  });

  const projection = projectPlacidianSemiArcKeyDates({
    candidates: geometry.candidates,
    natalInstant,
    keys,
    includeModernConverse
  });

  const projectionById = new Map(
    projection.results.map(result => [result.candidateId, result])
  );
  const candidates = geometry.candidates.map(candidate => {
    const dateProjection = projectionById.get(candidate.id) ?? Object.freeze({
      candidateId: candidate.id,
      status: "not-projected",
      reason: "projection-result-not-found",
      dates: Object.freeze([])
    });
    return Object.freeze({
      ...candidate,
      dateProjection,
      interpretation: Object.freeze({
        title: candidate.promissor + " → " + candidate.significator,
        aspect: candidate.aspect.name + " (" + candidate.aspect.angle + "°)",
        branch: candidate.aspectOrientation,
        motion: candidate.motion,
        arc: Number.isFinite(candidate.directionalArc)
          ? candidate.directionalArc.toFixed(5) + "°"
          : null,
        explanation: candidate.status !== "solved"
          ? "Геометрия не поддержана; числовая дуга и дата не назначаются."
          : candidate.motion === "classical-converse"
            ? "Классическая converse рассчитана отдельной геометрией с перестановкой промиссора и сигнификатора. Дата здесь не назначена: требуется отдельная проверка конвенции датировки."
            : dateProjection.status === "projected"
              ? "Прямая мунданная аспектная геометрия рассчитана; ниже приведены символические оценки даты по выбранным ключам."
              : "Геометрическая дуга рассчитана, но дата не назначена: " + (dateProjection.reason ?? "неподдержанная конвенция") + "."
      })
    });
  });

  const chartItems = candidates
    .filter(candidate => Number.isFinite(candidate.directionalArc))
    .map(candidate => {
      const firstDate = candidate.dateProjection.dates[0]?.result;
      return {
        directionalArc: candidate.directionalArc,
        promissor: candidate.promissor,
        significator: candidate.significator,
        aspect: candidate.aspect.name,
        aspectSide: candidate.aspectOrientation,
        motion: candidate.motion,
        ageYears: firstDate?.ageYears,
        date: firstDate?.date,
        explanation: candidate.interpretation.explanation
      };
    });
  const chartHtml = renderDirectionalArcChart(chartItems, {
    title: "Мунданные аспектные дирекции Placidus — диагностическая карта",
    maxItems: chartItems.length
  });

  const projectedCount = candidates.filter(item =>
    item.dateProjection.status === "projected").length;
  const ambiguousCount = candidates.filter(item =>
    item.dateProjection.status === "ambiguous").length;
  const notProjectedCount = candidates.length - projectedCount - ambiguousCount;

  return Object.freeze({
    status: geometry.status,
    method: geometry.method,
    natalInstant,
    geometry,
    projection,
    candidates: Object.freeze(candidates),
    chartHtml,
    counts: Object.freeze({
      total: candidates.length,
      solvedGeometry: geometry.solvedCount,
      unsupportedGeometry: geometry.unsupportedCount,
      projected: projectedCount,
      ambiguous: ambiguousCount,
      notProjected: notProjectedCount
    }),
    limitations: Object.freeze([
      ...geometry.limitations,
      ...projection.limitations,
      "Диагностическая SVG-карта показывает геометрические дуги по кругу; радиус условный и не кодирует величину.",
      "Этот отчёт объединяет расчётные слои, но не заменяет независимую полнокартную проверку и не подтверждает паритет с GERMES 2.43."
    ])
  });
}
