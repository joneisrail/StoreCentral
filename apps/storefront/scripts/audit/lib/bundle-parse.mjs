const UNIT_KB = { B: 0.001, kB: 1, MB: 1000 }
const ROW = /^[┌├└]\s+[○●ƒλ◐]\s+(\S+)\s+([\d.]+)\s*(B|kB|MB)\s+([\d.]+)\s*(B|kB|MB)\s*$/

/**
 * Parse the route table of a `next build` log. Sizes are in kB (1 kB = 1000 B, as Next prints them).
 * Only lines that start with a route marker are read, so shared-chunk and middleware lines are ignored.
 * @param {string} text
 * @returns {Array<{ route: string, sizeKb: number | null, firstLoadKb: number | null }>}
 */
export function parseBuildTable(text) {
  /** @type {Array<{ route: string, sizeKb: number | null, firstLoadKb: number | null }>} */
  const rows = []
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(ROW)
    if (!m) continue
    const kb = (/** @type {string} */ n, /** @type {string} */ u) =>
      Math.round(parseFloat(n) * UNIT_KB[/** @type {keyof typeof UNIT_KB} */ (u)] * 1e6) / 1e6
    rows.push({ route: m[1], sizeKb: kb(m[2], m[3]), firstLoadKb: kb(m[4], m[5]) })
  }
  return rows
}

/**
 * @param {Array<{ route: string, sizeKb: number | null, firstLoadKb: number | null }>} rows
 * @param {number} n
 */
export function largestRoutes(rows, n) {
  return [...rows].sort((a, b) => (b.firstLoadKb ?? -1) - (a.firstLoadKb ?? -1)).slice(0, n)
}
