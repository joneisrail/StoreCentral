/**
 * Imports owner-supplied fragrance families from a CSV (columns sku,handle,
 * families; extra columns ignored). Nothing is inferred or guessed.
 *
 * DRY RUN BY DEFAULT. Writes only with FRAGRANCE_APPLY=1:
 *
 *   FRAGRANCE_CSV=fragrance-template.csv npx medusa exec ./src/scripts/import-fragrance-families.ts
 *   FRAGRANCE_CSV=fragrance-template.csv FRAGRANCE_APPLY=1 npx medusa exec ./src/scripts/import-fragrance-families.ts
 *
 * If many SKUs are not found, save the sku column as Text in your spreadsheet
 * so leading zeros and long numbers are kept (a warning prints above 20%).
 * A row with any unknown family is skipped whole and reported.
 *
 * An empty families cell is skipped unless FRAGRANCE_CLEAR_EMPTY=1 (then the
 * key is cleared). Only metadata.fragrance_family is sent: the product
 * repository's mergeMetadata merges it into the stored metadata (no other key
 * is lost) and an empty string deletes the key. Unchanged products are not
 * rewritten, so re-running is safe. Unknown SKUs/families and conflicting or
 * ambiguous rows are reported and skipped. product.updated reaches only this exec
 * process, so run reindex-recent-products.ts afterwards to update search.
 */
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import type { ExecArgs } from "@medusajs/framework/types"
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows"
import { toSkus } from "../search/helpers/fragrance"
import {
  SPREADSHEET_ADVICE,
  checkColumns,
  parseCsv,
  planImport,
  unknownSkuWarning,
  type PlanProduct,
} from "./helpers/fragrance-csv"

const PAGE = 500
const BATCH = 50
const SHOW = 20

export default async function importFragranceFamilies({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER) as any
  const query = container.resolve(ContainerRegistrationKeys.QUERY) as any
  const csvPath = process.env.FRAGRANCE_CSV?.trim()
  const apply = process.env.FRAGRANCE_APPLY === "1"
  const clearEmpty = process.env.FRAGRANCE_CLEAR_EMPTY === "1"

  if (!csvPath) {
    logger.error("import-fragrance-families: set FRAGRANCE_CSV to the path of the CSV file")
    return
  }
  let text: string
  try {
    text = readFileSync(resolve(csvPath), "utf8")
  } catch {
    logger.error(`import-fragrance-families: cannot read the CSV file at ${resolve(csvPath)}`)
    return
  }
  const rows = parseCsv(text)
  const columnProblem = checkColumns(rows)
  if (columnProblem) {
    logger.error(`import-fragrance-families: ${columnProblem}; nothing planned`)
    return
  }

  const products: PlanProduct[] = []
  for (let skip = 0; ; skip += PAGE) {
    const { data } = await query.graph({
      entity: "product",
      fields: ["id", "handle", "metadata", "variants.sku"],
      pagination: { skip, take: PAGE, order: { id: "ASC" } },
    })
    for (const p of data as any[]) {
      products.push({ id: p.id, handle: p.handle, metadata: p.metadata, skus: toSkus(p.variants) })
    }
    if ((data as any[]).length < PAGE) break
  }

  const plan = planImport(rows, products, { clearEmpty })
  logger.info(
    `import-fragrance-families${apply ? "" : " (dry run, nothing will be written)"}: ${rows.length} rows, ` +
      `${plan.updates.length} to update, ${plan.unchanged} unchanged, ${plan.unknownSkus.length} unknown SKUs, ` +
      `${plan.unknownFamilies.length} unknown families, ${plan.errors.length} errors`
  )
  const skuWarning = unknownSkuWarning(rows.length, plan.unknownSkus.length)
  if (skuWarning) logger.warn(skuWarning)
  if (plan.unknownSkus.length) {
    for (const sku of plan.unknownSkus.slice(0, SHOW)) logger.warn(`unknown SKU: ${sku}`)
    logger.warn(SPREADSHEET_ADVICE)
  }
  for (const e of plan.errors.slice(0, SHOW)) logger.warn(`line ${e.line}: ${e.message}`)

  if (apply) {
    for (let i = 0; i < plan.updates.length; i += BATCH) {
      const batch = plan.updates.slice(i, i + BATCH)
      await updateProductsWorkflow(container).run({
        input: {
          products: batch.map((u) => ({
            id: u.id,
            // Medusa merges metadata: only this key is sent; "" deletes it.
            metadata: { fragrance_family: u.families.length ? u.families : "" },
          })),
        },
      })
      logger.info(`import-fragrance-families: updated ${Math.min(i + BATCH, plan.updates.length)}/${plan.updates.length}`)
    }
    logger.info(`import-fragrance-families: done, ${plan.updates.length} products updated`)
  } else {
    logger.info("import-fragrance-families: dry run only. Add FRAGRANCE_APPLY=1 to write.")
  }
  logger.info(
    "Next: after writing, run `npx medusa exec ./src/scripts/reindex-recent-products.ts` from apps/backend. " +
      "This is needed because exec processes do not reach the running backend's event bus; a backend with a Redis " +
      "event bus may index automatically (unverified)."
  )
}
