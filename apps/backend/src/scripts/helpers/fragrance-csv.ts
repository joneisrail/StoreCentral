/**
 * CSV parsing/writing and the pure import planner for fragrance families.
 * No Medusa imports and no database access.
 */
import { parseFamilyCell } from "./fragrance-families"

/** Parses RFC-4180 CSV. Rows carry a non-enumerable `__line` (1-based, header = 1). */
export function parseCsv(text: string): Array<Record<string, string>> {
  const src = text.replace(/^﻿/, "")
  const records: Array<{ line: number; cells: string[] }> = []
  let cells: string[] = []
  let cell = ""
  let inQuotes = false
  let line = 1
  let startLine = 1
  let sawContent = false

  const endRow = () => {
    cells.push(cell)
    if (sawContent || cells.length > 1) records.push({ line: startLine, cells })
    cells = []
    cell = ""
    sawContent = false
  }

  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"'
          i++
        } else inQuotes = false
      } else {
        if (ch === "\n") line++
        cell += ch
      }
      continue
    }
    if (ch === '"') {
      inQuotes = true
      sawContent = true
    } else if (ch === ",") {
      cells.push(cell)
      cell = ""
      sawContent = true
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && src[i + 1] === "\n") i++
      endRow()
      line++
      startLine = line
    } else {
      cell += ch
      if (ch.trim()) sawContent = true
    }
  }
  if (cell !== "" || cells.length || sawContent) endRow()

  if (!records.length) return []
  const header = records[0].cells.map((h) => h.trim().toLowerCase())
  return records.slice(1).map((r) => {
    const row: Record<string, string> = {}
    header.forEach((name, i) => {
      row[name] = r.cells[i] ?? ""
    })
    Object.defineProperty(row, "__line", { value: r.line, enumerable: false })
    return row
  })
}

function quote(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

/** Prefixes a single quote to a text cell a spreadsheet would run as a formula. */
export function neutraliseCell(value: string): string {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
}

export function toCsv(header: string[], rows: string[][]): string {
  return [header, ...rows].map((r) => r.map(quote).join(",")).join("\r\n") + "\r\n"
}

export type PlanProduct = {
  id: string
  handle?: string | null
  metadata?: Record<string, unknown> | null
  skus: string[]
}

export type PlanUpdate = {
  id: string
  sku?: string
  handle?: string
  families: string[]
  current: string[]
}

export type ImportPlan = {
  updates: PlanUpdate[]
  unchanged: number
  unknownSkus: string[]
  unknownFamilies: Array<{ line: number; value: string }>
  errors: Array<{ line: number; message: string }>
}

/** Trims; drops one leading `'` (the export's formula guard) and re-trims. */
function stripFormulaGuard(value: string): string {
  return value.trim().replace(/^'/, "").trim()
}

function currentFamilies(metadata: PlanProduct["metadata"]): string[] {
  const raw = metadata?.fragrance_family
  const items = typeof raw === "string" ? raw.split(",") : Array.isArray(raw) ? raw : []
  return items
    .filter((x): x is string => typeof x === "string")
    .map((x) => x.trim())
    .filter(Boolean)
}

const sameSet = (a: string[], b: string[]) => {
  const x = new Set(a.map((s) => s.toLowerCase()))
  const y = new Set(b.map((s) => s.toLowerCase()))
  return x.size === y.size && [...x].every((s) => y.has(s))
}

/**
 * Pure planner. Several rows may point at one product (one row per variant
 * SKU): equal families are merged, conflicting ones are reported in `errors`
 * and the product is skipped. A SKU shared by two products is ambiguous and
 * skipped. A row with any unknown family is skipped whole (reported in
 * `errors`), never guessed or partially applied: the whole product is then
 * left unchanged, so a sibling variant row cannot write a partial result. The
 * same holds for an ambiguous sku or a sku/handle mismatch. A leading `'` on
 * sku or handle (added by the template export to neutralise spreadsheet
 * formulas) is ignored.
 */
export function planImport(
  rows: Array<Record<string, string>>,
  products: PlanProduct[],
  options: { clearEmpty?: boolean } = {}
): ImportPlan {
  const bySku = new Map<string, PlanProduct[]>()
  const byHandle = new Map<string, PlanProduct>()
  for (const p of products) {
    if (p.handle) byHandle.set(p.handle.trim().toLowerCase(), p)
    for (const sku of p.skus) {
      const key = sku.trim().toLowerCase()
      const list = bySku.get(key) ?? []
      if (!list.includes(p)) list.push(p)
      bySku.set(key, list)
    }
  }

  const plan: ImportPlan = { updates: [], unchanged: 0, unknownSkus: [], unknownFamilies: [], errors: [] }
  const wanted = new Map<
    string,
    { product: PlanProduct; families: string[]; sku?: string; handle?: string; line: number }
  >()
  const conflicted = new Set<string>()
  // Products blocked by a bad row, and every row line seen for each product.
  const blocked = new Set<string>()
  const linesByProduct = new Map<string, number[]>()
  const erroredLines = new Set<number>()
  const fail = (line: number, message: string) => {
    erroredLines.add(line)
    plan.errors.push({ line, message })
  }
  const block = (...ids: string[]) =>
    ids.forEach((id) => {
      conflicted.add(id)
      blocked.add(id)
    })
  const noteLine = (id: string, line: number) =>
    linesByProduct.set(id, [...(linesByProduct.get(id) ?? []), line])

  rows.forEach((row, index) => {
    const line: number = (row as any).__line ?? index + 2
    const sku = stripFormulaGuard(row.sku ?? "")
    const handle = stripFormulaGuard(row.handle ?? "")
    if (!sku && !handle) {
      fail(line, "row has neither sku or handle")
      return
    }

    let product: PlanProduct | undefined
    if (sku) {
      const matches = bySku.get(sku.toLowerCase()) ?? []
      if (matches.length > 1) {
        block(...matches.map((m) => m.id))
        matches.forEach((m) => noteLine(m.id, line))
        fail(
          line,
          `sku ${sku} is ambiguous: it belongs to ${matches.length} products; row skipped and those products left unchanged`
        )
        return
      }
      product = matches[0]
    }
    if (product && handle) {
      const named = byHandle.get(handle.toLowerCase())
      if (named && named.id !== product.id) {
        block(product.id, named.id)
        noteLine(product.id, line)
        noteLine(named.id, line)
        fail(
          line,
          `sku ${sku} belongs to ${product.handle ?? product.id} but handle ${handle} names a different product; row skipped and both products left unchanged`
        )
        return
      }
    }
    if (!product && handle) product = byHandle.get(handle.toLowerCase())
    if (!product) {
      plan.unknownSkus.push(sku || handle)
      return
    }

    noteLine(product.id, line)
    const cell = row.families ?? ""
    const parsed = parseFamilyCell(cell)
    for (const value of parsed.unknown) plan.unknownFamilies.push({ line, value })
    if (parsed.unknown.length) {
      block(product.id)
      fail(
        line,
        `unknown family ${parsed.unknown.map((v) => `"${v}"`).join(", ")}; whole row skipped, product left unchanged (all its rows are skipped)`
      )
      return
    }
    if (!cell.trim() && !options.clearEmpty) return

    const earlier = wanted.get(product.id)
    if (earlier) {
      if (!sameSet(earlier.families, parsed.families)) {
        conflicted.add(product.id)
        fail(line, `conflict: rows for the same product (line ${earlier.line}) list different families`)
      }
      return
    }
    wanted.set(product.id, {
      product,
      families: parsed.families,
      sku: sku || undefined,
      handle: product.handle ?? undefined,
      line,
    })
  })

  // Every other row of a blocked product is skipped too; say so, so no line
  // looks applied.
  for (const id of blocked) {
    for (const line of linesByProduct.get(id) ?? []) {
      if (erroredLines.has(line)) continue
      fail(line, "row skipped: another row for the same product has a problem, so the product is left unchanged")
    }
  }
  plan.errors.sort((a, b) => a.line - b.line)

  for (const [id, w] of wanted) {
    if (conflicted.has(id)) continue
    const current = currentFamilies(w.product.metadata)
    if (sameSet(current, w.families)) {
      plan.unchanged++
      continue
    }
    const update: PlanUpdate = { id, families: w.families, current }
    if (w.sku) update.sku = w.sku
    if (w.handle) update.handle = w.handle
    plan.updates.push(update)
  }
  return plan
}

export const SPREADSHEET_ADVICE =
  "If many SKUs are not found, save the sku column as Text in your spreadsheet so leading zeros and long numbers are kept."

/** Warning text when more than 20% of rows (and at least 5) have unknown SKUs, else null. */
export function unknownSkuWarning(totalRows: number, unknownCount: number): string | null {
  if (totalRows <= 0 || unknownCount < 5 || unknownCount / totalRows <= 0.2) return null
  const pct = Math.round((unknownCount / totalRows) * 100)
  return `WARNING: ${pct}% of rows (${unknownCount} of ${totalRows}) have unknown SKUs. ${SPREADSHEET_ADVICE}`
}

/** One clear message when the CSV cannot be planned at all, else null. */
export function checkColumns(rows: Array<Record<string, string>>): string | null {
  if (!rows.length) return "the CSV has no data rows"
  const cols = Object.keys(rows[0])
  if (!cols.includes("families")) return "the CSV has no families column"
  if (!cols.includes("sku") && !cols.includes("handle")) return "the CSV has neither a sku nor a handle column"
  return null
}
