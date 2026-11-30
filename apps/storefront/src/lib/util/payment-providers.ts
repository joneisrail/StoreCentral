import { isStripeLike } from "@lib/constants"

/**
 * The payment providers the storefront may offer: card payments through
 * Stripe (or Medusa Payments) only. `pp_system_default` marks a payment as
 * authorized without charging anyone, so it is never selectable; PayPal and
 * the other Stripe-based methods are out of scope.
 */
export function listSelectableProviders<T extends { id: string }>(
  providers: readonly T[] | null | undefined
): T[] {
  return (providers ?? []).filter(
    (provider): provider is T =>
      typeof provider?.id === "string" && !!isStripeLike(provider.id)
  )
}
