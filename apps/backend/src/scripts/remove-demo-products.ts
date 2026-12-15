/**
 * Deletes the four Medusa demo seed products (Medusa T-Shirt, Sweatshirt,
 * Sweatpants, Shorts) ahead of going live. Matches by title, not by a
 * metadata tag, since the seed never tagged them.
 *
 *   npx medusa exec ./src/scripts/remove-demo-products.ts
 */
import { deleteProductsWorkflow } from '@medusajs/medusa/core-flows'
import { ContainerRegistrationKeys } from '@medusajs/framework/utils'
import type { ExecArgs } from '@medusajs/framework/types'

const DEMO_TITLES = ['Medusa T-Shirt', 'Medusa Sweatshirt', 'Medusa Sweatpants', 'Medusa Shorts']

export default async function removeDemoProducts({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const { data: products } = await query.graph({
    entity: 'product',
    fields: ['id', 'title'],
    filters: { title: DEMO_TITLES },
  })

  if (!products.length) {
    logger.info('No demo products found, nothing to do.')
    return
  }

  await deleteProductsWorkflow(container).run({
    input: { ids: products.map((p) => p.id) },
  })

  logger.info(`Deleted ${products.length} demo product(s): ${products.map((p) => p.title).join(', ')}`)
}
