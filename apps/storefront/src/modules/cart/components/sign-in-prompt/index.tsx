import { Button, Text } from "@modules/common/components/ui"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

const SignInPrompt = () => {
  return (
    <div
      className="flex flex-col gap-4 rounded-soft border border-line px-4 py-3 small:flex-row small:items-center small:justify-between"
      data-testid="sign-in-prompt"
    >
      <div>
        <h2 className="font-serif text-lg font-normal text-charcoal">
          Already have an account?
        </h2>
        <Text className="mt-1 text-sm text-warm-grey">
          Sign in for a better experience.
        </Text>
      </div>
      <LocalizedClientLink href="/account" className="shrink-0">
        <Button variant="secondary" data-testid="sign-in-button">
          Sign in
        </Button>
      </LocalizedClientLink>
    </div>
  )
}

export default SignInPrompt
