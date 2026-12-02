/** @typedef {{ tag: string, role: string | null, name: string, visibleFocus: boolean, landmark?: string | null }} TabStop */

const slug = (/** @type {string} */ s) => s.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")

/**
 * Which expected landmarks were reached by tabbing, and how many stops showed no visible focus.
 * A stop matches a landmark by its `landmark` tag, else by its accessible name slug.
 * @param {TabStop[]} stops
 * @param {string[]} expected
 */
export function evaluateTabOrder(stops, expected) {
  const reached = expected.filter((l) => stops.some((s) => (s.landmark ?? slug(s.name)) === l))
  return {
    reached,
    missing: expected.filter((l) => !reached.includes(l)),
    noFocusRing: stops.filter((s) => !s.visibleFocus).length,
  }
}
