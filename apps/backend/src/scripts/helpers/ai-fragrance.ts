import { brandHandles, slugify } from './perfume-center'

export { brandHandles, slugify }

export const SOURCE_LABEL = 'ai-fragrance-catalog-2026-10-07'

export type CatalogRow = Record<string, string>

export type PlannedItem = {
  sku: string
  title: string
  handle: string
  brand: string | null
  gender: string | null
  concentration: string | null
  size: string | null
  priceDollars: number
  listPriceDollars: number
  stock: number
  description: string
  shortDescription: string | null
  gtin: string | null
  imageUrls: string[]
}

export type SkipReason = 'no-sku' | 'no-title' | 'no-price' | 'no-stock'

export type Plan = {
  items: PlannedItem[]
  skipped: { sku: string; reason: SkipReason }[]
}

/** RFC 4180 reader: quoted fields may hold commas, quotes and line breaks. */
export function parseCsv(text: string): CatalogRow[] {
  const source = text.replace(/^﻿/, '')
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false

  for (let i = 0; i < source.length; i += 1) {
    const char = source[i]

    if (quoted) {
      if (char === '"') {
        if (source[i + 1] === '"') {
          field += '"'
          i += 1
        } else {
          quoted = false
        }
      } else {
        field += char
      }
    } else if (char === '"') {
      quoted = true
    } else if (char === ',') {
      row.push(field)
      field = ''
    } else if (char === '\n') {
      row.push(field.replace(/\r$/, ''))
      rows.push(row)
      row = []
      field = ''
    } else {
      field += char
    }
  }

  if (field || row.length) {
    row.push(field)
    rows.push(row)
  }

  const [header, ...body] = rows

  return body
    .filter((cells) => cells.some((cell) => cell.trim() !== ''))
    .map((cells) => Object.fromEntries(header.map((name, i) => [name.trim(), cells[i] ?? ''])))
}

const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&nbsp;': ' ',
}

/**
 * The storefront shows the description as plain text, so the catalog's HTML
 * becomes paragraphs separated by a blank line and "- " bullet lines.
 */
export function htmlToText(html: string): string {
  return html
    .replace(/\s*\n\s*/g, ' ')
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\s*li[^>]*>/gi, '\n- ')
    .replace(/<\/\s*(p|div|h[1-6]|ul|ol)\s*>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(amp|lt|gt|quot|nbsp|#39);/g, (entity) => ENTITIES[entity] ?? entity)
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

const text = (value: string | undefined) => (value ?? '').trim()
const orNull = (value: string | undefined) => text(value) || null

function money(value: string | undefined): number | null {
  const parsed = Number(text(value))

  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed * 100) / 100 : null
}

export function planItems(rows: CatalogRow[]): Plan {
  const items: PlannedItem[] = []
  const skipped: Plan['skipped'] = []
  const seen = new Set<string>()

  for (const row of rows) {
    const sku = text(row.sku)
    const title = text(row.title)
    const list = money(row.price)
    const sale = money(row.sale_price)
    const stock = Math.floor(Number(text(row.stock)))

    if (!sku || seen.has(sku)) {
      skipped.push({ sku, reason: 'no-sku' })
      continue
    }
    seen.add(sku)

    if (!title) {
      skipped.push({ sku, reason: 'no-title' })
      continue
    }

    if (list === null) {
      skipped.push({ sku, reason: 'no-price' })
      continue
    }

    if (!Number.isFinite(stock) || stock < 1) {
      skipped.push({ sku, reason: 'no-stock' })
      continue
    }

    items.push({
      sku,
      title,
      handle: `${slugify(title)}-${sku.toLowerCase()}`,
      brand: orNull(row.brand),
      gender: orNull(row.gender),
      concentration: orNull(row.concentration),
      size: orNull(row.size),
      // The sale price is the live selling price when it is lower than the list price.
      priceDollars: sale !== null && sale < list ? sale : list,
      listPriceDollars: list,
      stock,
      description: htmlToText(text(row.description)),
      shortDescription: orNull(row.short_description),
      gtin: orNull(row.gtin),
      imageUrls: text(row.images)
        .split('|')
        .map((url) => url.trim())
        .filter((url) => /^https:\/\//i.test(url)),
    })
  }

  return { items, skipped }
}
