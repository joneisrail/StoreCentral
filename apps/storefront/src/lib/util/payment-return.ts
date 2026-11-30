/**
 * What the payment-return route does with Stripe's `redirect_status`:
 * - `complete`: the payment succeeded, so the cart is completed.
 * - `processing`: the money has not arrived yet; the shopper goes back to the
 *   payment step with a notice and the cart is left alone (the webhook
 *   completes it once Stripe confirms).
 * - `failed`: anything else (failed, missing or unknown); the shopper goes
 *   back to the payment step to try again.
 */
export type PaymentReturnDecision = "complete" | "processing" | "failed"

export function decideReturn(
  redirectStatus: string | null | undefined
): PaymentReturnDecision {
  if (redirectStatus === "succeeded") {
    return "complete"
  }
  if (redirectStatus === "processing") {
    return "processing"
  }
  return "failed"
}

/**
 * The checkout payment-step path for a return that did not complete. Only the
 * normalized `redirect_status` is forwarded: never the PaymentIntent client
 * secret or id.
 */
export function paymentStepPath(
  decision: Exclude<PaymentReturnDecision, "complete">
): string {
  const params = new URLSearchParams({
    step: "payment",
    redirect_status: decision,
  })
  return `/checkout?${params}`
}
