type ManualPaymentEnv = Record<string, string | undefined>

/** Medusa's built-in manual provider: a session for it is authorized at once. */
export const MANUAL_PAYMENT_PROVIDER_ID = "pp_system_default"

/**
 * The sales channel the POS app sells through. setup-omnichannel.ts creates it
 * under this name and apps/pos uses its publishable key.
 */
export const DEFAULT_MANUAL_PAYMENT_SALES_CHANNELS = ["Point of Sale"]

export const MANUAL_PAYMENT_NOT_ALLOWED_MESSAGE =
  "Manual payment is not available for this sales channel."

/**
 * Sales channel names or ids allowed to pay with the manual provider, from the
 * comma-separated MANUAL_PAYMENT_SALES_CHANNELS. Unset or blank falls back to
 * the POS channel.
 */
export function manualPaymentSalesChannels(env: ManualPaymentEnv): string[] {
  const entries = (env.MANUAL_PAYMENT_SALES_CHANNELS ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
  return entries.length ? entries : [...DEFAULT_MANUAL_PAYMENT_SALES_CHANNELS]
}

export type ManualPaymentInput = {
  providerId: string | undefined
  /** The sales channel of the cart behind the payment collection; absent when the cart was not found. */
  channelId?: string | null
  channelName?: string | null
}

/**
 * Whether a payment session for `providerId` may be created. Only the manual
 * provider is restricted: anyone holding a public publishable key could
 * otherwise complete a cart with an order whose payment shows authorized but
 * was never paid. It is allowed only for a cart in an allow-listed sales
 * channel, matched by id exactly or by name ignoring case. A cart that could
 * not be resolved is rejected.
 */
export function isManualPaymentAllowed(
  input: ManualPaymentInput,
  env: ManualPaymentEnv
): boolean {
  if (input.providerId !== MANUAL_PAYMENT_PROVIDER_ID) {
    return true
  }
  const channelId = input.channelId?.trim()
  const channelName = input.channelName?.trim().toLowerCase()
  if (!channelId && !channelName) {
    return false
  }
  return manualPaymentSalesChannels(env).some(
    (entry) =>
      (!!channelId && entry === channelId) ||
      (!!channelName && entry.toLowerCase() === channelName)
  )
}
