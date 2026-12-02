/** @param {string | number | null | undefined} v */
const cell = (v) => (v === null || v === undefined ? "n/a" : String(v).replace(/\|/g, "\\|"))

/**
 * @param {string[]} headers
 * @param {Array<Array<string | number | null>>} rows
 */
export function renderTable(headers, rows) {
  const line = (/** @type {Array<string | number | null>} */ cells) => `| ${cells.map(cell).join(" | ")} |`
  return [line(headers), line(headers.map(() => "---")), ...rows.map(line)].join("\n")
}

/**
 * A failed page shows its status and "failed", never a score.
 * @param {{ kind: string, pages: Array<{ id: string, path: string, status: number | null, failed?: boolean, scores?: Record<string, number | null> }> }} run
 */
export function renderSummary(run) {
  const categories = [
    ...new Set(run.pages.filter((p) => !p.failed).flatMap((p) => Object.keys(p.scores ?? {}))),
  ]
  const width = Math.max(1, categories.length)
  const rows = run.pages.map((p) => {
    const tail = p.failed
      ? ["failed", ...Array.from({ length: width - 1 }, () => null)]
      : categories.length
        ? categories.map((c) => p.scores?.[c] ?? null)
        : [null]
    return [p.id, p.path, p.status, ...tail]
  })
  const headers = ["Page", "Path", "Status", ...(categories.length ? categories : ["Result"])]
  return `${run.kind}\n\n${renderTable(headers, rows)}\n`
}
