import { signout } from "@lib/data/customer"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

// Rendered for signed-in users on routes that exist only in the signed-out
// @login slot (forgot-password, reset-password): they must never see the
// reset form, so they get a short note instead.
export default function DashboardDefault() {
  return (
    <div
      className="w-full flex flex-col items-start gap-4 px-8 py-8"
      data-testid="already-signed-in"
    >
      <p className="font-serif text-2xl text-charcoal">
        You&apos;re already signed in.
      </p>
      <LocalizedClientLink
        href="/account"
        className="inline-flex items-center min-h-[44px] text-charcoal underline hover:text-gold-deep"
      >
        Go to your account
      </LocalizedClientLink>
      <form action={signout}>
        <button
          type="submit"
          className="inline-flex items-center justify-center h-11 px-4 rounded-base bg-paper text-charcoal border border-line-strong hover:bg-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep focus-visible:ring-offset-2 focus-visible:ring-offset-ivory"
        >
          Sign out
        </button>
      </form>
    </div>
  )
}
