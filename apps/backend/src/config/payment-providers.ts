import type { InputConfigModules } from "@medusajs/framework/types"

type PaymentEnv = Record<string, string | undefined>

function clean(value: string | undefined): string | undefined {
  const trimmed = value?.trim()
  return trimmed ? trimmed : undefined
}

/**
 * Payment Module entry that registers Stripe (provider id pp_stripe_stripe),
 * or null when STRIPE_API_KEY is absent or blank so the backend boots with
 * Medusa's default payment module (pp_system_default only).
 *
 * The system provider is not listed: the Payment module registers
 * pp_system_default itself on every boot, and `providers` only adds to it.
 * A missing webhook secret stays undefined; the Stripe provider warns about
 * it on its own.
 */
export function buildPaymentModule(
  env: PaymentEnv
): InputConfigModules[number] | null {
  const apiKey = clean(env.STRIPE_API_KEY)
  if (!apiKey) {
    return null
  }

  return {
    resolve: "@medusajs/medusa/payment",
    options: {
      providers: [
        {
          resolve: "@medusajs/medusa/payment-stripe",
          id: "stripe",
          options: {
            apiKey,
            webhookSecret: clean(env.STRIPE_WEBHOOK_SECRET),
            // Nothing in the backend captures payments and authorisations
            // expire, so Stripe captures at once.
            capture: true,
          },
        },
      ],
    },
  }
}

/** Adds `add` to `existing` once; never removes or reorders existing entries. */
export function withProvider(existing: string[], add: string): string[] {
  return existing.includes(add) ? [...existing] : [...existing, add]
}
