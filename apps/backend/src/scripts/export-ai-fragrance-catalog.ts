/**
 * Exports the already-imported ai-fragrance catalog (every product tagged
 * metadata.source === SOURCE_LABEL) as a JSON array of PlannedItem-shaped
 * rows, for import-ai-fragrance-from-json.ts to replay against another
 * backend (e.g. production) that shares the same R2 bucket, so image URLs
 * need no re-upload.
 *
 *   npx medusa exec ./src/scripts/export-ai-fragrance-catalog.ts <out.json>
 *
 * Read-only: never writes to this backend's own database.
 */
import { ContainerRegistrationKeys } from '@medusajs/framework/utils'
import type { ExecArgs } from '@medusajs/framework/types'
import { writeFileSync } from 'fs'
import { SOURCE_LABEL } from './helpers/ai-fragrance'

export default async function exportAiFragranceCatalog({ container, args }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const outPath = args[0]

  if (!outPath) {
    throw new Error('Pass the output JSON path as the first argument.')
  }

  const { data: products } = await query.graph({
    entity: 'product',
    fields: [
      'id',
      'title',
      'handle',
      'description',
      'thumbnail',
      'metadata',
      'images.url',
      'categories.name',
      'categories.parent_category.handle',
      'variants.id',
      'variants.sku',
      'variants.barcode',
      'variants.prices.currency_code',
      'variants.prices.amount',
      'variants.inventory_items.inventory.location_levels.stocked_quantity',
    ],
    // query.graph's generated filter type for "product" has no metadata
    // index signature; the runtime filter works, the static type doesn't know it.
    filters: { metadata: { source: SOURCE_LABEL } } as any,
  })

  const items = products.map((p) => {
    const variant = (p.variants as any[])?.[0]
    const prices = (variant?.prices as any[]) ?? []
    // Medusa v2 stores price amounts in the currency's own major unit (dollars),
    // not cents -- this matched import-ai-fragrance.ts passing priceDollars straight in.
    const usd = prices.find((pr) => pr.currency_code === 'usd')?.amount ?? prices[0]?.amount ?? 0
    const levels =
      (variant?.inventory_items as any[])?.[0]?.inventory?.location_levels ?? []
    const stock = levels.reduce((sum: number, l: any) => sum + (l.stocked_quantity ?? 0), 0)
    const brandCategory = (p.categories as any[])?.find(
      (c) => c.parent_category?.handle === 'brands'
    )
    const metadata = (p.metadata ?? {}) as Record<string, unknown>

    return {
      sku: variant?.sku ?? '',
      title: p.title,
      handle: p.handle,
      brand: (brandCategory?.name as string) ?? (metadata.brand as string) ?? null,
      gender: (metadata.gender as string) ?? null,
      concentration: (metadata.concentration as string) ?? null,
      size: (metadata.size as string) ?? null,
      priceDollars: usd,
      listPriceDollars: ((metadata.list_price as number) ?? usd) as number,
      stock,
      description: p.description ?? '',
      shortDescription: (metadata.short_description as string) ?? null,
      gtin: variant?.barcode ?? (metadata.gtin as string) ?? null,
      // Already on the shared R2 bucket: used as-is, never re-downloaded.
      imageUrls: ((p.images as any[]) ?? []).map((i) => i.url).filter(Boolean),
      thumbnail: p.thumbnail ?? null,
    }
  })

  const skipped = items.filter((i) => !i.sku || !i.title || i.stock < 1)
  const usable = items.filter((i) => i.sku && i.title && i.stock >= 1)

  writeFileSync(outPath, JSON.stringify(usable, null, 2))
  logger.info(
    `Exported ${usable.length} items to ${outPath} (${skipped.length} skipped: no sku/title/stock).`
  )
}
