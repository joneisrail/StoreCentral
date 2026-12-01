"use server"

import { sdk } from "@lib/config"
import {
  type AccountActionResult,
  type AccountErrorCode,
  ACCOUNT_ERROR_MESSAGES,
  RESET_REQUESTED_MESSAGE,
  accountErrorStatus,
  isNetworkFailure,
  mapAccountError,
} from "@lib/util/account-errors"

// Server actions mask thrown messages in production, so the recovery pages call
// these instead of the SDK. They never throw and every error text comes from
// ACCOUNT_ERROR_MESSAGES.

const MIN_PASSWORD_LENGTH = 8
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const fail = (code: AccountErrorCode): AccountActionResult<never> => ({
  ok: false,
  code,
  error: ACCOUNT_ERROR_MESSAGES[code],
})

// Logs a fixed label and the HTTP status only: messages and bodies can carry
// customer data or reset tokens.
const logFailure = (label: string, error: unknown) => {
  const status = accountErrorStatus(error)
  console.error(`Account ${label} failed`, status ?? "")
}

/**
 * Whether the backend can send reset emails (it reports a notification
 * provider). Any failure counts as unavailable.
 */
export async function getRecoveryAvailabilityAction(): Promise<boolean> {
  try {
    const { available } = await sdk.client.fetch<{ available?: unknown }>(
      "/store/password-recovery/status",
      { method: "GET" }
    )
    return available === true
  } catch (error) {
    logFailure("recovery status", error)
    return false
  }
}

/**
 * Requests a password reset email. It first re-checks availability, so nothing
 * is requested while the backend cannot send email. For any well-formed email
 * the answer is then the same whether or not an account exists (the backend
 * answers 201 for both), so it cannot be used to find registered emails. Only
 * failures that do not depend on the email, a network error or a 5xx, report
 * `reset_unavailable`.
 */
export async function requestPasswordResetAction(
  email: string
): Promise<AccountActionResult> {
  const identifier = typeof email === "string" ? email.trim() : ""
  if (!EMAIL.test(identifier)) {
    return fail("unknown")
  }

  if (!(await getRecoveryAvailabilityAction())) {
    return fail("reset_unavailable")
  }

  try {
    await sdk.auth.resetPassword("customer", "emailpass", { identifier })
  } catch (error) {
    const status = accountErrorStatus(error)
    if (
      isNetworkFailure(error) ||
      (status !== undefined && status >= 500)
    ) {
      logFailure("reset request", error)
      return fail("reset_unavailable")
    }
    // A 4xx such as "no such account" must look exactly like success.
  }

  return { ok: true, message: RESET_REQUESTED_MESSAGE }
}

/** Sets a new password using the token from the emailed reset link. */
export async function resetPasswordAction(
  token: string,
  email: string,
  password: string
): Promise<AccountActionResult> {
  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
    return fail("weak_password")
  }
  if (!token || !email) {
    return fail("reset_invalid")
  }

  try {
    await sdk.auth.updateProvider(
      "customer",
      "emailpass",
      { email, password },
      token
    )
  } catch (error) {
    logFailure("password reset", error)
    const { code } = mapAccountError(error, "reset")
    if (code === "network" || code === "weak_password") {
      return fail(code)
    }
    const status = accountErrorStatus(error)
    return fail(status !== undefined && status >= 500 ? "unknown" : "reset_invalid")
  }

  return { ok: true }
}
