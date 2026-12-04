import type { Appearance } from "@stripe/stripe-js"

export type StripeMode = "dark" | "light"

const FALLBACK_FONT = "system-ui, sans-serif"

/**
 * Builds the Stripe Elements appearance from the storefront tokens.
 *
 * `read` resolves a CSS custom property to its current value (blank when it is
 * not defined). Colours are never written here: a blank one is left out so
 * Stripe falls back to its own theme default.
 */
export function buildStripeAppearance(
  read: (name: string) => string,
  mode: StripeMode
): Appearance {
  const colours: Record<string, string> = {
    colorPrimary: read("--sc-gold-deep"),
    colorBackground: read("--sc-paper"),
    colorText: read("--sc-charcoal"),
    colorDanger: read("--sc-error"),
  }

  const variables: Record<string, string> = {}
  for (const [key, value] of Object.entries(colours)) {
    const trimmed = value?.trim()
    if (trimmed) {
      variables[key] = trimmed
    }
  }
  variables.fontFamily = read("--font-sans")?.trim() || FALLBACK_FONT
  variables.borderRadius = "2px"

  return {
    theme: mode === "dark" ? "night" : "stripe",
    variables,
  }
}
