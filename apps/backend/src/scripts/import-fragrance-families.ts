/**
 * Imports owner-supplied fragrance families from a CSV (columns sku,handle,
 * families; extra columns ignored). Nothing is inferred or guessed.
 *
 * DRY RUN BY DEFAULT. Writes only with FRAGRANCE_APPLY=1:
 *
 *   FRAGRANCE_CSV=fragrance-template.csv npx medusa exec ./src/scripts/import-fragrance-families.ts
 *   FRAGRANCE_CSV=fragrance-template.csv FRAGRANCE_APPLY=1 npx medusa exec ./src/scripts/import-fragrance-families.ts
 *
 * An empty families cell is skipped unless FRAGRANCE_CLEAR_EMPTY=1 (then the
 * key is cleared). Only metadata.fragrance_family changes; the existing
 * metadata is spread so no other key is lost. Unchanged products are not
 * rewritten, so re-running is safe. Unknown SKUs/families and conflicting or
 * ambiguous rows are reported and skipped. product.updated is emitted by the
 * workflow, which re-indexes search (see docs/storefront/SEARCH_ARCHITECTURE.md).
 */
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import type { ExecArgs } from "@medusajs/framework/types"
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows"
import { toSkus } from "../search/helpers/fragrance"
import { parseCsv, planImport, type PlanProduct } from "./helpers/fragrance-csv"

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
  const rows = parseCsv(readFileSync(resolve(csvPath), "utf8"))

  const products: PlanProduct[] = []
  const metadataById = new Map<string, Record<string, unknown>>()
  for (let skip = 0; ; skip += PAGE) {
    const { data } = await query.graph({
      entity: "product",
      fields: ["id", "handle", "metadata", "variants.sku"],
      pagination: { skip, take: PAGE, order: { id: "ASC" } },
    })
    for (const p of data as any[]) {
      products.push({ id: p.id, handle: p.handle, metadata: p.metadata, skus: toSkus(p.variants) })
      metadataById.set(p.id, p.metadata ?? {})
    }
    if ((data as any[]).length < PAGE) break
  }

  const plan = planImport(rows, products, { clearEmpty })
  logger.info(
    `import-fragrance-families${apply ? "" : " (dry run, nothing will be written)"}: ${rows.length} rows, ` +
      `${plan.updates.length} to update, ${plan.unchanged} unchanged, ${plan.unknownSkus.length} unknown SKUs, ` +
      `${plan.unknownFamilies.length} unknown families, ${plan.errors.length} errors`
  )
  for (const sku of plan.unknownSkus.slice(0, SHOW)) logger.warn(`unknown SKU: ${sku}`)
  for (const f of plan.unknownFamilies.slice(0, SHOW)) logger.warn(`line ${f.line}: unknown family "${f.value}"`)
  for (const e of plan.errors.slice(0, SHOW)) logger.warn(`line ${e.line}: ${e.message}`)

  if (apply) {
    for (let i = 0; i < plan.updates.length; i += BATCH) {
      const batch = plan.updates.slice(i, i + BATCH)
      await updateProductsWorkflow(container).run({
        input: {
          products: batch.map((u) => ({
            id: u.id,
            // Clearing writes "" (reads as no families); unverified whether Medusa also drops the key.
            metadata: { ...metadataById.get(u.id), fragrance_family: u.families.length ? u.families : "" },
          })),
        } as any,
      })
      logger.info(`import-fragrance-families: updated ${Math.min(i + BATCH, plan.updates.length)}/${plan.updates.length}`)
    }
    logger.info(`import-fragrance-families: done, ${plan.updates.length} products updated`)
  } else {
    logger.info("import-fragrance-families: dry run only. Add FRAGRANCE_APPLY=1 to write.")
  }
  logger.info(
    "Next: confirm the family facet in /store. Product updates re-index search automatically; if the counts do not " +
      "change, run `npx medusa exec ./src/scripts/sync-search-settings.ts` or restart the backend."
  )
}
