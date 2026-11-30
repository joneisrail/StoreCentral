/**
 * True for card payments through native Stripe (`pp_stripe_`) or Medusa
 * Payments (`pp_medusa-`); false for every other provider, including the other
 * Stripe-based methods (`pp_stripe-ideal_...`) and `pp_system_default`.
 */
export const isStripeLike = (providerId?: string | null): boolean =>
  typeof providerId === "string" &&
  (providerId.startsWith("pp_stripe_") || providerId.startsWith("pp_medusa-"))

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
      isStripeLike(provider?.id)
  )
}
