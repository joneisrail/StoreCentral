/**
 * @param {{ violations: Array<{ id: string, impact: string | null, help: string, nodes: unknown[] }>, passes: unknown[] } | null} result
 * @param {number} pageStatus
 * @returns {{ checked: boolean, violations: Array<{ id: string, impact: string, nodes: number, help: string }>, byImpact: Record<string, number> }}
 */
export function summariseAxe(result, pageStatus) {
  const ok = pageStatus >= 200 && pageStatus < 300
  if (!ok || !result || (result.violations.length === 0 && result.passes.length === 0)) {
    return { checked: false, violations: [], byImpact: {} }
  }
  /** @type {Record<string, number>} */
  const byImpact = {}
  const violations = result.violations.map((v) => {
    const impact = v.impact ?? "unknown"
    byImpact[impact] = (byImpact[impact] ?? 0) + v.nodes.length
    return { id: v.id, impact, nodes: v.nodes.length, help: v.help }
  })
  return { checked: true, violations, byImpact }
}
