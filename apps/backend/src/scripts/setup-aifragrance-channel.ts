/**
 * Creates the "aifragrance.com" sales channel used by the ai-fragrance
 * catalog import (import-ai-fragrance.ts / import-ai-fragrance-from-json.ts),
 * and links it to the existing stock location so inventory levels can
 * actually be created against it.
 *
 *   npx medusa exec ./src/scripts/setup-aifragrance-channel.ts
 *
 * Safe to re-run: the channel/link is only created if missing.
 */
import {
  createSalesChannelsWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
} from '@medusajs/medusa/core-flows'
import { ContainerRegistrationKeys } from '@medusajs/framework/utils'
import type { ExecArgs } from '@medusajs/framework/types'

const CHANNEL_NAME = 'aifragrance.com'
const CHANNEL_DESCRIPTION = 'The ai-fragrance.com storefront'

export default async function setupAiFragranceChannel({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const { data: existingChannels } = await query.graph({
    entity: 'sales_channel',
    fields: ['id', 'name'],
  })

  let channel: { id: string } | undefined = existingChannels.find(
    (c) => c.name === CHANNEL_NAME
  )
  if (channel) {
    logger.info(`Sales channel "${CHANNEL_NAME}" already exists: ${channel.id}`)
  } else {
    const { result } = await createSalesChannelsWorkflow(container).run({
      input: {
        salesChannelsData: [{ name: CHANNEL_NAME, description: CHANNEL_DESCRIPTION }],
      },
    })
    const created = result[0]
    if (!created) {
      throw new Error('createSalesChannelsWorkflow returned no sales channel')
    }
    channel = { id: created.id }
    logger.info(`Created sales channel "${CHANNEL_NAME}": ${channel.id}`)
  }

  const { data: stockLocations } = await query.graph({
    entity: 'stock_location',
    fields: ['id', 'name', 'sales_channels.id'],
  })
  const stockLocation = stockLocations[0]

  if (stockLocation && !stockLocation.sales_channels?.some((sc) => sc?.id === channel.id)) {
    await linkSalesChannelsToStockLocationWorkflow(container).run({
      input: { id: stockLocation.id, add: [channel.id] },
    })
    logger.info(`Linked stock location "${stockLocation.name}" to "${CHANNEL_NAME}"`)
  } else if (!stockLocation) {
    logger.info('No stock location found, skipping stock location link.')
  } else {
    logger.info(`Stock location "${stockLocation.name}" already linked to "${CHANNEL_NAME}", skipping.`)
  }

  logger.info('aifragrance.com sales channel setup complete.')
}
