"use server"

import { sdk } from "@lib/config"
import {
  type AccountActionResult,
  type AccountErrorCode,
  ACCOUNT_ERROR_MESSAGES,
  RESET_REQUESTED_MESSAGE,
  accountErrorStatus,
  accountErrorText,
  isNetworkFailure,
  mapAccountError,
} from "@lib/util/account-errors"

// Server actions mask thrown messages in production, so the recovery pages call
// these instead of the SDK. They never throw and every error text comes from
// ACCOUNT_ERROR_MESSAGES.

const MIN_PASSWORD_LENGTH = 8
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PROVIDER_MISSING = /notification|provider/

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
 * Requests a password reset email. For any well-formed email the answer is the
 * same whether or not an account exists (the backend itself answers 201 for
 * both), so it cannot be used to find registered emails. Only failures that do
 * not depend on the email, a network error, a 5xx, or a missing notification
 * provider, report `reset_unavailable`.
 */
export async function requestPasswordResetAction(
  email: string
): Promise<AccountActionResult> {
  const identifier = typeof email === "string" ? email.trim() : ""
  if (!EMAIL.test(identifier)) {
    return fail("unknown")
  }

  try {
    await sdk.auth.resetPassword("customer", "emailpass", { identifier })
  } catch (error) {
    const status = accountErrorStatus(error)
    if (
      isNetworkFailure(error) ||
      (status !== undefined && status >= 500) ||
      PROVIDER_MISSING.test(accountErrorText(error))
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
    const { code } = mapAccountError(error)
    if (code === "network" || code === "weak_password") {
      return fail(code)
    }
    const status = accountErrorStatus(error)
    return fail(status !== undefined && status >= 500 ? "unknown" : "reset_invalid")
  }

  return { ok: true }
}
