/**
 * Replays an ai-fragrance catalog export (export-ai-fragrance-catalog.ts) on
 * this backend. Same product/variant/offer/inventory logic as
 * import-ai-fragrance.ts, minus CSV parsing: the exported items' imageUrls
 * were only ever reachable on the machine that exported them (a dev
 * backend's own local file storage, not R2), so images are instead read as
 * bytes from a local directory (IMAGES_DIR) holding copies of those same
 * files, keyed by URL basename, and uploaded through this backend's own file
 * module exactly as a fresh download would be.
 *
 *   npx medusa exec ./src/scripts/import-ai-fragrance-from-json.ts <export.json> <images-dir>           (dry run)
 *   npx medusa exec ./src/scripts/import-ai-fragrance-from-json.ts <export.json> <images-dir> apply      (writes)
 *   ... apply limit=5
 *
 * Only rows with stock above zero are used (the export already filters this).
 * A row whose SKU already exists is UPDATED in place; every other row creates
 * a new published product. Re-running is safe: products already imported
 * (metadata.source === SOURCE_LABEL, inventory already managed) are skipped.
 *
 * Afterwards run split-existing-stock.ts apply and reindex-recent-products.ts,
 * because `medusa exec` events never reach the running backend. Take a
 * database backup first.
 */
import {
  createInventoryLevelsWorkflow,
  createProductCategoriesWorkflow,
  createProductsWorkflow,
  updateProductVariantsWorkflow,
  updateProductsWorkflow,
} from '@medusajs/medusa/core-flows'
import {
  ContainerRegistrationKeys,
  Modules,
  ProductStatus,
} from '@medusajs/framework/utils'
import type { ExecArgs } from '@medusajs/framework/types'
import { readFileSync, writeFileSync, existsSync } from 'fs'
import { basename, extname, join } from 'path'
import { CHANNEL_OFFERS_MODULE } from '../modules/channel-offers'
import type ChannelOffersModuleService from '../modules/channel-offers/service'
import { readChannelIdsInCreationOrder } from '../workflows/steps/split-received-stock-across-channels'
import { SOURCE_LABEL, brandHandles } from './helpers/ai-fragrance'

const MIME_FOR_EXT: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
}

type ExportedItem = {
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
  thumbnail: string | null
}

const CHANNEL_NAMES = [
  'Default Sales Channel',
  'Point of Sale',
  'Mobile App',
  'Amazon',
  'aifragrance.com',
]
const BATCH_SIZE = 20

const message = (error: unknown) => {
  if (error instanceof Error) {
    return error.message
  }

  if (error && typeof error === 'object') {
    const text = (error as { message?: unknown }).message

    return (typeof text === 'string' ? text : JSON.stringify(error)).slice(0, 500)
  }

  return String(error).slice(0, 500)
}

export default async function importAiFragranceFromJson({ container, args }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const apply = args.includes('apply')
  const limitArg = args.find((arg) => arg.startsWith('limit='))
  const limit = limitArg ? Number(limitArg.slice('limit='.length)) : undefined
  const positional = args.filter((arg) => arg !== 'apply' && !arg.startsWith('limit='))
  const [jsonPath, imagesDir] = positional

  if (!jsonPath || !imagesDir) {
    throw new Error('Pass the exported catalog JSON path and the local images directory as the first two arguments.')
  }

  const all = JSON.parse(readFileSync(jsonPath, 'utf8')) as ExportedItem[]
  const items = limit ? all.slice(0, limit) : all

  const { data: variants } = await query.graph({
    entity: 'product_variant',
    fields: [
      'id',
      'sku',
      'manage_inventory',
      'product_id',
      'product.status',
      'product.metadata',
      'inventory_items.inventory_item_id',
    ],
    filters: { sku: items.map((i) => i.sku) },
  })
  const variantBySku = new Map(variants.map((v) => [v.sku as string, v]))
  const existing = items.filter((i) => variantBySku.has(i.sku))
  const fresh = items.filter((i) => !variantBySku.has(i.sku))
  const brands = [...new Set(items.map((i) => i.brand).filter((b): b is string => Boolean(b)))]
  const prices = items.map((i) => i.priceDollars)

  logger.info(
    [
      `Items in export: ${items.length}`,
      `Already in the store (will be updated and published): ${existing.length}`,
      `New products: ${fresh.length}`,
      `Brands: ${brands.length}`,
      `Units of stock: ${items.reduce((n, i) => n + i.stock, 0)}`,
      `Price range: $${Math.min(...prices)} to $${Math.max(...prices)}`,
    ].join('\n')
  )

  if (!apply) {
    logger.info('Dry run: nothing was changed. Add the word apply to write.')
    return
  }

  const report = {
    created: 0,
    updated: 0,
    levelsCreated: 0,
    levelsKept: 0,
    imageFailures: [] as { sku: string; reason: string }[],
    failures: [] as { sku: string; reason: string }[],
  }
  const reportPath = `./ai-fragrance-json-import-report-${Date.now()}.json`
  const saveReport = () => writeFileSync(reportPath, JSON.stringify(report, null, 2))

  const { data: channels } = await query.graph({
    entity: 'sales_channel',
    fields: ['id', 'name'],
    filters: { name: CHANNEL_NAMES },
  })
  const missing = CHANNEL_NAMES.filter((name) => !channels.some((c) => c.name === name))

  if (missing.length) {
    throw new Error(`Sales channels not found: ${missing.join(', ')}`)
  }

  const { data: locations } = await query.graph({
    entity: 'stock_location',
    fields: ['id', 'name'],
  })

  if (locations.length !== 1) {
    throw new Error(`Expected exactly one stock location, found ${locations.length}.`)
  }

  const locationId = locations[0].id
  const fileModule = container.resolve(Modules.FILE)
  const inventoryModule = container.resolve(Modules.INVENTORY)
  const offersModule = container.resolve<ChannelOffersModuleService>(CHANNEL_OFFERS_MODULE)
  const channelIds = await readChannelIdsInCreationOrder(container)

  // Brand categories, matched without regard to case.
  const { data: categories } = await query.graph({
    entity: 'product_category',
    fields: ['id', 'handle', 'name', 'parent_category_id'],
  })
  let brandsParentId = categories.find((c) => c.handle === 'brands')?.id as string | undefined

  if (!brandsParentId) {
    const { result } = await createProductCategoriesWorkflow(container).run({
      input: { product_categories: [{ name: 'Brands', handle: 'brands', is_active: true }] },
    })
    brandsParentId = result[0].id
  }

  const brandCategory = new Map(
    categories
      .filter((c) => c.parent_category_id === brandsParentId)
      .map((c) => [String(c.name).toLowerCase(), c.id as string])
  )
  const newBrands = brands.filter((b) => !brandCategory.has(b.toLowerCase()))
  const handles = brandHandles(newBrands, categories.map((c) => c.handle))

  if (newBrands.length) {
    const { result } = await createProductCategoriesWorkflow(container).run({
      input: {
        product_categories: [...handles.entries()].map(([name, handle]) => ({
          name,
          handle,
          parent_category_id: brandsParentId as string,
          is_active: true,
        })),
      },
    })

    for (const category of result) {
      brandCategory.set(String(category.name).toLowerCase(), category.id)
    }
  }

  const metadataFor = (item: ExportedItem, previous: Record<string, unknown> | null) => ({
    ...(previous ?? {}),
    source: SOURCE_LABEL,
    ...(item.brand ? { brand: item.brand } : {}),
    ...(item.gender ? { gender: item.gender } : {}),
    ...(item.concentration ? { concentration: item.concentration } : {}),
    ...(item.size ? { size: item.size } : {}),
    ...(item.gtin ? { gtin: item.gtin } : {}),
    ...(item.shortDescription ? { short_description: item.shortDescription } : {}),
    list_price: item.listPriceDollars,
  })

  // A barcode can belong to one variant only; a repeat keeps its GTIN in metadata.
  const { data: barcodeRows } = await query.graph({
    entity: 'product_variant',
    fields: ['barcode', 'sku'],
    filters: { barcode: items.map((i) => i.gtin).filter((g): g is string => Boolean(g)) },
  })
  const barcodeOwner = new Map(barcodeRows.map((r) => [r.barcode as string, r.sku as string]))
  const barcodeFor = (item: ExportedItem) => {
    if (!item.gtin) {
      return undefined
    }

    const owner = barcodeOwner.get(item.gtin)

    if (owner && owner !== item.sku) {
      return undefined
    }

    barcodeOwner.set(item.gtin, item.sku)

    return item.gtin
  }

  const todo = items.filter((i) => {
    const variant = variantBySku.get(i.sku)
    // Already imported by an earlier run: leave it alone.
    return !(
      variant &&
      variant.manage_inventory &&
      (variant.product?.metadata as Record<string, unknown> | null)?.source === SOURCE_LABEL
    )
  })

  const uploadImages = async (item: ExportedItem) => {
    const urls: string[] = []

    for (const [index, sourceUrl] of item.imageUrls.entries()) {
      const localPath = join(imagesDir, basename(sourceUrl))

      if (!existsSync(localPath)) {
        report.imageFailures.push({ sku: item.sku, reason: `missing local file: ${localPath}` })
        continue
      }

      try {
        const ext = extname(localPath).toLowerCase()
        const file = await fileModule.createFiles({
          filename: `ai-fragrance/${item.sku}-${index + 1}${ext}`,
          mimeType: MIME_FOR_EXT[ext] ?? 'image/jpeg',
          content: readFileSync(localPath).toString('base64'),
          access: 'public',
        })
        urls.push(file.url)
      } catch (error) {
        report.imageFailures.push({ sku: item.sku, reason: message(error) })
      }
    }

    return urls
  }

  for (let start = 0; start < todo.length; start += BATCH_SIZE) {
    const batch = todo.slice(start, start + BATCH_SIZE)

    for (const item of batch) {
      try {
        const urls = await uploadImages(item)
        const categoryId = item.brand ? brandCategory.get(item.brand.toLowerCase()) : undefined
        const variant = variantBySku.get(item.sku)
        let variantId: string

        if (variant) {
          await updateProductsWorkflow(container).run({
            input: {
              products: [
                {
                  id: variant.product_id as string,
                  title: item.title,
                  description: item.description,
                  status: ProductStatus.PUBLISHED,
                  ...(urls.length
                    ? { thumbnail: urls[0], images: urls.map((url) => ({ url })) }
                    : {}),
                  ...(categoryId ? { category_ids: [categoryId] } : {}),
                  sales_channels: channels.map((c) => ({ id: c.id })),
                  metadata: metadataFor(item, (variant.product?.metadata as Record<string, unknown>) ?? null),
                },
              ],
            },
          })
          await updateProductVariantsWorkflow(container).run({
            input: {
              selector: { id: variant.id },
              update: {
                manage_inventory: true,
                allow_backorder: false,
                ...(barcodeFor(item) ? { barcode: item.gtin as string } : {}),
                prices: [{ currency_code: 'usd', amount: item.priceDollars }],
              },
            },
          })
          variantId = variant.id
          report.updated += 1
        } else {
          const { result } = await createProductsWorkflow(container).run({
            input: {
              products: [
                {
                  title: item.title,
                  handle: item.handle,
                  description: item.description,
                  status: ProductStatus.PUBLISHED,
                  thumbnail: urls[0],
                  images: urls.map((url) => ({ url })),
                  category_ids: categoryId ? [categoryId] : [],
                  sales_channels: channels.map((c) => ({ id: c.id })),
                  options: [{ title: 'Title', values: ['Default'] }],
                  metadata: metadataFor(item, null),
                  variants: [
                    {
                      title: 'Default',
                      sku: item.sku,
                      barcode: barcodeFor(item),
                      manage_inventory: true,
                      allow_backorder: false,
                      options: { Title: 'Default' },
                      prices: [{ currency_code: 'usd', amount: item.priceDollars }],
                    },
                  ],
                },
              ],
            },
          })
          variantId = result[0].variants![0].id
          report.created += 1
        }

        await offersModule.ensureOffers([variantId], channelIds)

        const { data: linked } = await query.graph({
          entity: 'product_variant',
          fields: ['id', 'inventory_items.inventory_item_id'],
          filters: { id: variantId },
        })
        const inventoryItemId = linked[0]?.inventory_items?.[0]?.inventory_item_id as string | undefined

        if (!inventoryItemId) {
          throw new Error('no inventory item after enabling inventory')
        }

        const levels = await inventoryModule.listInventoryLevels({
          inventory_item_id: inventoryItemId,
          location_id: locationId,
        })

        if (levels.length) {
          report.levelsKept += 1
        } else {
          await createInventoryLevelsWorkflow(container).run({
            input: {
              inventory_levels: [
                { inventory_item_id: inventoryItemId, location_id: locationId, stocked_quantity: item.stock },
              ],
            },
          })
          report.levelsCreated += 1
        }
      } catch (error) {
        report.failures.push({ sku: item.sku, reason: message(error) })
      }
    }

    saveReport()
    logger.info(
      `Batch ${start / BATCH_SIZE + 1}/${Math.ceil(todo.length / BATCH_SIZE)}: created ${report.created}, updated ${report.updated}, levels ${report.levelsCreated}, failures ${report.failures.length}`
    )
  }

  saveReport()
  logger.info(
    `Done. Created ${report.created}, updated ${report.updated}, stock levels ${report.levelsCreated} (kept ${report.levelsKept}), failures ${report.failures.length}. Report: ${reportPath}`
  )
}
