/**
 * Re-indexes recently changed products in the live search index.
 *
 *   npx medusa exec ./src/scripts/reindex-recent-products.ts
 *   REINDEX_SINCE_HOURS=48 npx medusa exec ./src/scripts/reindex-recent-products.ts
 *
 * Needed after a bulk script such as import-fragrance-families.ts: the
 * product.updated event is emitted on the exec process's own in-memory event
 * bus and never reaches the running backend, so the index stays unchanged
 * (a backend restart does not catch up). This runs a scoped in-place reindex
 * (strategy "in_place" with `since`; never "swap", which would build a version
 * holding only the changed documents). The job runs asynchronously inside this
 * process, so the script waits (scaled to the product count, 5 minute cap).
 */
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import type { ExecArgs } from "@medusajs/framework/types"
import { reindexSearchIndexesWorkflow } from "@medusajs/core-flows"
import { parseSinceHours, waitMs } from "./helpers/reindex-since"

export default async function reindexRecentProducts({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER) as any
  const query = container.resolve(ContainerRegistrationKeys.QUERY) as any

  const { hours, warning } = parseSinceHours(process.env.REINDEX_SINCE_HOURS)
  if (warning) logger.warn(`reindex-recent-products: ${warning}`)
  const since = new Date(Date.now() - hours * 60 * 60 * 1000)

  const { data } = await query.graph({
    entity: "product",
    fields: ["id"],
    filters: { updated_at: { $gte: since } },
  })
  const count = (data as any[]).length
  logger.info(`reindex-recent-products: ${count} products changed since ${since.toISOString()}`)

  await reindexSearchIndexesWorkflow(container).run({
    // The typings say string; the live-verified call passed a Date.
    input: { index: "product", since: since as unknown as string, strategy: "in_place" },
  })
  // The job runs inside this process: keep it alive until it should be done.
  await new Promise((r) => setTimeout(r, waitMs(count)))
  logger.info(
    `reindex requested for products changed in the last ${hours} hours; check the facet in /fragrance`
  )
}
