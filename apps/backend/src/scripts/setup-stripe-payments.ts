/**
 * Links the Stripe payment provider (pp_stripe_stripe) to the "United States"
 * region, keeping every provider the region already has (pp_system_default
 * included).
 *
 *   npx medusa exec ./src/scripts/setup-stripe-payments.ts
 *
 * Safe to re-run. Does nothing when no enabled Stripe provider row exists yet
 * (STRIPE_API_KEY unset, or set but the backend not restarted since). Prints
 * no env values.
 */
import { updateRegionsWorkflow } from '@medusajs/medusa/core-flows'
import { ContainerRegistrationKeys, MedusaError } from '@medusajs/framework/utils'
import type { ExecArgs } from '@medusajs/framework/types'

import { withProvider } from '../config/payment-providers'

const REGION_NAME = 'United States'
const STRIPE_PROVIDER_ID = 'pp_stripe_stripe'

export default async function setupStripePayments({ container }: ExecArgs) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const { data: providers } = await query.graph({
    entity: 'payment_provider',
    fields: ['id', 'is_enabled'],
    filters: { id: STRIPE_PROVIDER_ID },
  })
  if (!providers.some((p) => p.is_enabled)) {
    console.log(
      'Stripe is not registered yet. Set STRIPE_API_KEY, restart the backend so the provider row is created, then run this script again.'
    )
    return
  }

  const { data: regions } = await query.graph({
    entity: 'region',
    fields: ['id', 'name', 'payment_providers.id'],
    filters: { name: REGION_NAME },
  })
  const region = regions[0]
  if (!region) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Region "${REGION_NAME}" not found. Run setup-us-market first.`
    )
  }

  const existing: string[] = (region.payment_providers ?? [])
    .filter((p): p is { id: string } => !!p)
    .map((p) => p.id)
  const next = withProvider(existing, STRIPE_PROVIDER_ID)

  if (next.length === existing.length) {
    console.log(`${STRIPE_PROVIDER_ID} already linked to region ${region.id}`)
    return
  }

  await updateRegionsWorkflow(container).run({
    input: {
      selector: { id: region.id },
      update: { payment_providers: next },
    },
  })
  console.log(`Linked ${STRIPE_PROVIDER_ID} to region ${region.id}`)
}
