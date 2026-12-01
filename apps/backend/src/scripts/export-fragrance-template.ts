/**
 * Writes a CSV template for the owner to fill in fragrance families. Read-only:
 * it changes nothing in the database. One row per variant SKU (a product with
 * no SKU gets one row with an empty sku and its handle), columns
 * sku,handle,brand,title,families. The families column is prefilled from the
 * product's current `metadata.fragrance_family`; nothing is guessed.
 *
 *   FRAGRANCE_OUT=fragrance-template.csv npx medusa exec ./src/scripts/export-fragrance-template.ts
 *
 * FRAGRANCE_OUT defaults to fragrance-template.csv in the current directory.
 * If you edit it in a spreadsheet, save the sku column as Text so leading
 * zeros and long numbers are kept (otherwise SKUs will not be found on import).
 * Valid families: see FRAGRANCE_FAMILIES (separate several with `;`).
 *
 * Spreadsheet safety: a text cell (sku, handle, brand, title) that starts with
 * `=`, `+`, `-`, `@`, a tab or a carriage return would be run as a formula by
 * a spreadsheet, so it is written with a leading `'`. That quote is visible in
 * the spreadsheet cell; the import ignores one leading `'` on sku and handle,
 * so a round-tripped template still matches.
 */
import { writeFileSync } from "node:fs"
import { resolve } from "node:path"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import type { ExecArgs } from "@medusajs/framework/types"
import { toBrands, toMetadataValues, toSkus } from "../search/helpers/fragrance"
import { neutraliseCell, toCsv } from "./helpers/fragrance-csv"

const PAGE = 500

export default async function exportFragranceTemplate({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER) as any
  const query = container.resolve(ContainerRegistrationKeys.QUERY) as any
  const out = resolve(process.env.FRAGRANCE_OUT?.trim() || "fragrance-template.csv")

  const rows: string[][] = []
  let products = 0
  for (let skip = 0; ; skip += PAGE) {
    const { data } = await query.graph({
      entity: "product",
      fields: [
        "id",
        "handle",
        "title",
        "metadata",
        "variants.sku",
        "categories.name",
        "categories.handle",
        "categories.parent_category.handle",
      ],
      pagination: { skip, take: PAGE, order: { id: "ASC" } },
    })
    for (const p of data as any[]) {
      products++
      const brand = toBrands(p.categories).join(" / ")
      const families = toMetadataValues(p.metadata, "fragrance_family").join("; ")
      const skus = toSkus(p.variants)
      for (const sku of skus.length ? skus : [""]) {
        rows.push(
          [sku, p.handle ?? "", brand, p.title ?? ""].map(neutraliseCell).concat(families)
        )
      }
    }
    if ((data as any[]).length < PAGE) break
  }

  writeFileSync(out, "﻿" + toCsv(["sku", "handle", "brand", "title", "families"], rows), "utf8")
  logger.info(`export-fragrance-template: wrote ${rows.length} rows for ${products} products to ${out}`)
}
