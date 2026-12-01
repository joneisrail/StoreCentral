export type AccountErrorCode =
  | "invalid_credentials"
  | "email_taken"
  | "weak_password"
  | "reset_invalid"
  | "reset_unavailable"
  | "network"
  | "signed_out"
  | "address_failed"
  | "transfer_failed"
  | "transfer_action_failed"
  | "session_expired"
  | "profile_failed"
  | "unknown"

/**
 * Same shape as checkout-errors' ActionResult, but with account error codes
 * (that type's `code` is fixed to CheckoutErrorCode). `message` carries the
 * fixed confirmation text for a successful request.
 */
export type AccountActionResult<T = void> =
  | { ok: true; data?: T; message?: string }
  | { ok: false; code: AccountErrorCode; error: string }

/** The only texts an account failure ever shows. No input is echoed. */
export const ACCOUNT_ERROR_MESSAGES: Record<AccountErrorCode, string> = {
  invalid_credentials: "That email and password don't match.",
  email_taken: "An account with this email already exists.",
  weak_password: "Choose a password of at least 8 characters.",
  reset_invalid:
    "This reset link is invalid or has expired. Request a new one.",
  reset_unavailable:
    "Password recovery is not available right now. Please try again later.",
  network: "We couldn't reach the store. Check your connection and try again.",
  signed_out: "Please sign in to continue.",
  address_failed:
    "We couldn't save that address. Please check the details and try again.",
  transfer_failed:
    "We couldn't request that transfer. Please check the order ID and try again.",
  transfer_action_failed:
    "We couldn't complete that transfer. The link may be invalid or expired.",
  session_expired: "Please sign in again.",
  profile_failed: "We couldn't save your changes. Please try again.",
  unknown: "Something went wrong. Please try again.",
}

export const RESET_REQUESTED_MESSAGE =
  "If an account exists for that email, a reset link is on its way."

const asRecord = (value: unknown): Record<string, unknown> | undefined =>
  typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : undefined

const str = (value: unknown) => (typeof value === "string" ? value : "")

const NETWORK =
  /fetch failed|network|econnrefused|econnreset|enotfound|etimedout|socket hang up|timed? ?out|abort|no response received/
const TAKEN = /already exists|already registered|already in use/
const WEAK = /password.*(at least|too short|too weak|too long|minimum|length|characters)/
const RESET_INVALID = /invalid token|token.*(invalid|expired)|jwt|expired/
const CREDENTIALS =
  /invalid email or password|invalid credentials|incorrect (email|password)|wrong password|unauthorized/

/** HTTP status of a js-sdk FetchError or an axios-style error, if any. */
export const accountErrorStatus = (input: unknown): number | undefined => {
  const outer = asRecord(input)
  if (typeof outer?.status === "number") return outer.status
  const response = asRecord(outer?.response)
  return typeof response?.status === "number" ? response.status : undefined
}

/** The raw message of an error. Only ever matched against, never displayed. */
export const accountErrorText = (input: unknown): string => {
  if (typeof input === "string") return input.toLowerCase()
  const outer = asRecord(input)
  const body = asRecord(asRecord(outer?.response)?.data)
  return (str(outer?.message) || str(body?.message)).toLowerCase()
}

export const isNetworkFailure = (input: unknown): boolean => {
  const outer = asRecord(input)
  if (!outer) return false
  return (
    outer.noResponse === true ||
    str(outer.name) === "AbortError" ||
    NETWORK.test(accountErrorText(input))
  )
}

export type AccountErrorContext = "login" | "signup" | "reset"

const classify = (
  input: unknown,
  context: AccountErrorContext
): AccountErrorCode => {
  if (isNetworkFailure(input)) return "network"
  const message = accountErrorText(input)
  const status = accountErrorStatus(input)
  if (context === "signup") {
    if (TAKEN.test(message)) return "email_taken"
    if (WEAK.test(message)) return "weak_password"
    return "unknown"
  }
  if (context === "reset") {
    if (WEAK.test(message)) return "weak_password"
    if (RESET_INVALID.test(message) || status === 401) return "reset_invalid"
    return "unknown"
  }
  if (CREDENTIALS.test(message) || status === 401) {
    return "invalid_credentials"
  }
  return "unknown"
}

/**
 * Maps any sign-in, sign-up or password-recovery failure to a fixed code and
 * text. `context` decides what a failure means: only a login 401 is "wrong
 * credentials", only a reset failure can be an invalid link. The returned message is always one of `ACCOUNT_ERROR_MESSAGES`, so no
 * raw backend or user-supplied text ever reaches the page.
 */
export function mapAccountError(
  input: unknown,
  context: AccountErrorContext = "login"
): {
  code: AccountErrorCode
  message: string
} {
  let code: AccountErrorCode
  try {
    code = classify(input, context)
  } catch {
    code = "unknown"
  }
  return { code, message: ACCOUNT_ERROR_MESSAGES[code] }
}
