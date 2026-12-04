"use client"

import { resetPasswordAction } from "@lib/data/account-actions"
import {
  type AccountActionResult,
  ACCOUNT_ERROR_MESSAGES,
} from "@lib/util/account-errors"
import ErrorMessage from "@modules/checkout/components/error-message"
import { Button } from "@modules/common/components/ui"
import Input from "@modules/common/components/input"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { useActionState } from "react"

type Props = {
  token?: string
  email?: string
}

const linkClass =
  "inline-flex items-center min-h-[44px] text-small-regular text-charcoal underline hover:text-gold-deep"

const ResetPassword = ({ token, email }: Props) => {
  const [result, formAction, isPending] = useActionState(
    async (
      _previous: AccountActionResult | null,
      formData: FormData
    ): Promise<AccountActionResult> => {
      const password = String(formData.get("password") ?? "")
      if (password.length < 8) {
        return {
          ok: false,
          code: "weak_password",
          error: ACCOUNT_ERROR_MESSAGES.weak_password,
        }
      }
      return resetPasswordAction(token ?? "", email ?? "", password)
    },
    null
  )

  const linkInvalid = !token || !email
  const tokenRejected = !!result && !result.ok && result.code === "reset_invalid"

  return (
    <div
      className="mx-auto w-full max-w-md bg-paper border border-line rounded-soft p-8 flex flex-col items-center"
      data-testid="reset-password-page"
    >
      <h1 className="font-serif font-light text-3xl text-charcoal mb-4 text-center">
        Choose a new password
      </h1>
      {linkInvalid || tokenRejected ? (
        <>
          <p
            role="alert"
            className="text-center text-base-regular text-charcoal mb-4"
            data-testid="reset-password-invalid"
          >
            {ACCOUNT_ERROR_MESSAGES.reset_invalid}
          </p>
          <LocalizedClientLink href="/account/forgot-password" className={linkClass}>
            Request a new link
          </LocalizedClientLink>
        </>
      ) : result?.ok ? (
        <>
          <p
            role="status"
            className="text-center text-base-regular text-charcoal mb-4"
            data-testid="reset-password-done"
          >
            Your password has been updated.
          </p>
          <LocalizedClientLink href="/account" className={linkClass}>
            Sign in
          </LocalizedClientLink>
        </>
      ) : (
        <form className="w-full" action={formAction}>
          <p className="text-center text-base-regular text-warm-grey mb-6">
            Use at least 8 characters.
          </p>
          <Input
            label="New password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            data-testid="reset-password-input"
          />
          <ErrorMessage
            error={result && !result.ok ? result.error : null}
            data-testid="reset-password-error"
          />
          <Button
            type="submit"
            isLoading={isPending}
            data-testid="reset-password-submit"
            className="w-full mt-6"
          >
            Update password
          </Button>
        </form>
      )}
    </div>
  )
}

export default ResetPassword
