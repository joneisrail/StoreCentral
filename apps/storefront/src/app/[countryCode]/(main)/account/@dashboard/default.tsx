import { signout } from "@lib/data/customer"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

// Rendered for signed-in users on routes that exist only in the signed-out
// @login slot (forgot-password, reset-password): they must never see the
// reset form, so they get a short note instead.
export default function DashboardDefault() {
  return (
    <div
      className="mx-auto w-full max-w-md bg-paper border border-line rounded-soft p-8 flex flex-col items-start gap-4"
      data-testid="already-signed-in"
    >
      <h1 className="font-serif font-light text-3xl text-charcoal">
        You&apos;re already signed in.
      </h1>
      <LocalizedClientLink
        href="/account"
        className="inline-flex items-center min-h-[44px] text-charcoal underline hover:text-gold-deep"
      >
        Go to your account
      </LocalizedClientLink>
      <form action={signout}>
        <button
          type="submit"
          className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-soft bg-paper text-charcoal border border-line-strong hover:bg-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep focus-visible:ring-offset-2 focus-visible:ring-offset-ivory"
        >
          Sign out
        </button>
      </form>
    </div>
  )
}
