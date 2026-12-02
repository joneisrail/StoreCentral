export const TARGETS = { performance: 90, accessibility: 90, "best-practices": 90, seo: 95 }

/**
 * @param {Record<string, number | null | undefined>} scores 0 to 100
 * @returns {Array<{ category: string, score: number | null, target: number, met: boolean | null }>}
 */
export function evaluateScores(scores) {
  return Object.entries(TARGETS).map(([category, target]) => {
    const raw = scores[category]
    const score = typeof raw === "number" && Number.isFinite(raw) ? raw : null
    return { category, score, target, met: score === null ? null : score >= target }
  })
}
