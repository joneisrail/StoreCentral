"use client"

import { requestPasswordResetAction } from "@lib/data/account-actions"
import type { AccountActionResult } from "@lib/util/account-errors"
import ErrorMessage from "@modules/checkout/components/error-message"
import { SubmitButton } from "@modules/checkout/components/submit-button"
import Input from "@modules/common/components/input"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { useActionState } from "react"
import { ACCOUNT_ERROR_MESSAGES } from "@lib/util/account-errors"

const ForgotPassword = ({ available = true }: { available?: boolean }) => {
  const [result, formAction] = useActionState(
    async (
      _previous: AccountActionResult | null,
      formData: FormData
    ): Promise<AccountActionResult> =>
      requestPasswordResetAction(String(formData.get("email") ?? "")),
    null
  )

  return (
    <div
      className="max-w-sm w-full flex flex-col items-center"
      data-testid="forgot-password-page"
    >
      <h1 className="font-serif text-2xl text-charcoal mb-4">
        Reset your password
      </h1>
      <p className="text-center text-base-regular text-warm-grey mb-8">
        Enter the email you signed up with and we will send you a link to choose
        a new password.
      </p>
      {!available ? (
        <p
          role="alert"
          className="w-full text-center text-base-regular text-charcoal bg-paper border border-line-strong rounded-base p-4"
          data-testid="forgot-password-unavailable"
        >
          {ACCOUNT_ERROR_MESSAGES.reset_unavailable}
        </p>
      ) : result?.ok ? (
        <p
          role="status"
          className="w-full text-center text-base-regular text-charcoal bg-paper border border-line-strong rounded-base p-4"
          data-testid="forgot-password-sent"
        >
          {result.message}
        </p>
      ) : (
        <form className="w-full" action={formAction}>
          <Input
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            required
            data-testid="forgot-password-email"
          />
          <ErrorMessage
            error={result && !result.ok ? result.error : null}
            data-testid="forgot-password-error"
          />
          <SubmitButton
            data-testid="forgot-password-submit"
            className="w-full mt-6 h-11"
          >
            Send reset link
          </SubmitButton>
        </form>
      )}
      <LocalizedClientLink
        href="/account"
        className="inline-flex items-center min-h-[44px] mt-4 text-small-regular text-charcoal underline hover:text-gold-deep"
      >
        Back to sign in
      </LocalizedClientLink>
    </div>
  )
}

export default ForgotPassword
