"use client"

import { useActionState } from "react"
import Input from "@modules/common/components/input"
import { LOGIN_VIEW } from "@modules/account/templates/login-template"
import ErrorMessage from "@modules/checkout/components/error-message"
import { SubmitButton } from "@modules/checkout/components/submit-button"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { signup } from "@lib/data/customer"
import { getSitePageHref } from "@lib/content/site-pages"

type Props = {
  setCurrentView: (view: LOGIN_VIEW) => void
  storeName: string
}

const Register = ({ setCurrentView, storeName }: Props) => {
  const [message, formAction] = useActionState(signup, null)
  const privacyHref = getSitePageHref("privacy")
  const termsHref = getSitePageHref("terms")

  return (
    <div
      className="mx-auto w-full max-w-md bg-paper border border-line rounded-soft p-8 flex flex-col items-center"
      data-testid="register-page"
    >
      <h1 className="font-serif font-light text-3xl text-charcoal mb-4 text-center">
        Become a {storeName} Member
      </h1>
      <p className="text-center text-base-regular text-warm-grey mb-6">
        Create your {storeName} Member profile, and get access to an enhanced
        shopping experience.
      </p>
      {message?.state === "verification_required" && (
        <div
          className="w-full mb-4 text-center text-base-regular text-charcoal bg-ivory border border-line-strong rounded-soft p-4"
          data-testid="register-verification-message"
        >
          We sent a verification link to <strong>{message.email}</strong>.
          Please check your inbox to verify your email, then sign in.
        </div>
      )}
      <form className="w-full flex flex-col" action={formAction}>
        <div className="flex flex-col w-full gap-y-2">
          <Input
            label="First name"
            name="first_name"
            required
            autoComplete="given-name"
            data-testid="first-name-input"
          />
          <Input
            label="Last name"
            name="last_name"
            required
            autoComplete="family-name"
            data-testid="last-name-input"
          />
          <Input
            label="Email"
            name="email"
            required
            type="email"
            autoComplete="email"
            data-testid="email-input"
          />
          <Input
            label="Phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            data-testid="phone-input"
          />
          <Input
            label="Password"
            name="password"
            required
            type="password"
            autoComplete="new-password"
            data-testid="password-input"
          />
        </div>
        <ErrorMessage
          error={message?.state === "error" ? message.error : null}
          data-testid="register-error"
        />
        <span className="text-center text-charcoal text-small-regular mt-6">
          By creating an account, you agree to {storeName}&apos;s{" "}
          {privacyHref ? (
            <LocalizedClientLink
              href={privacyHref}
              className="inline-flex items-center min-h-[44px] underline"
            >
              Privacy Policy
            </LocalizedClientLink>
          ) : (
            "Privacy Policy"
          )}{" "}
          and{" "}
          {termsHref ? (
            <LocalizedClientLink
              href={termsHref}
              className="inline-flex items-center min-h-[44px] underline"
            >
              Terms of Use
            </LocalizedClientLink>
          ) : (
            "Terms of Use"
          )}
          .
        </span>
        <SubmitButton className="w-full mt-6" data-testid="register-button">
          Join
        </SubmitButton>
      </form>
      <span className="text-center text-charcoal text-small-regular mt-6">
        Already a member?{" "}
        <button
          onClick={() => setCurrentView(LOGIN_VIEW.SIGN_IN)}
          className="inline-flex items-center min-h-[44px] underline"
        >
          Sign in
        </button>
        .
      </span>
    </div>
  )
}

export default Register
