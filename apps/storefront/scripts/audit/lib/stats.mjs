/** @param {number[]} nums @returns {number | null} */
export function median(nums) {
  if (!nums.length) return null
  const s = [...nums].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}

/**
 * Nearest-rank percentile; always returns a value from the data.
 * @param {number[]} nums
 * @param {number} p 0 to 100, clamped
 * @returns {number | null}
 */
export function percentile(nums, p) {
  if (!nums.length) return null
  const s = [...nums].sort((a, b) => a - b)
  const clamped = Math.min(100, Math.max(0, p))
  const rank = Math.max(1, Math.ceil((clamped / 100) * s.length))
  return s[rank - 1]
}

/** @param {number[]} nums @returns {{ n: number, min: number, p50: number, p95: number, max: number } | null} */
export function summarise(nums) {
  if (!nums.length) return null
  const s = [...nums].sort((a, b) => a - b)
  return {
    n: s.length,
    min: s[0],
    p50: /** @type {number} */ (percentile(s, 50)),
    p95: /** @type {number} */ (percentile(s, 95)),
    max: s[s.length - 1],
  }
}
