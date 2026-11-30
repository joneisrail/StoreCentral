import { describe, expect, it } from "vitest"
import { listSelectableProviders } from "./payment-providers"

const ids = (providers: { id: string }[]) => providers.map((p) => p.id)

describe("listSelectableProviders", () => {
  it("keeps the native Stripe and Medusa Payments card providers", () => {
    expect(
      ids(
        listSelectableProviders([
          { id: "pp_stripe_stripe" },
          { id: "pp_medusa-payments_default" },
        ])
      )
    ).toEqual(["pp_stripe_stripe", "pp_medusa-payments_default"])
  })

  it("never offers the system default (simulated) provider", () => {
    expect(listSelectableProviders([{ id: "pp_system_default" }])).toEqual([])
  })

  it("excludes PayPal and the other Stripe-based methods", () => {
    expect(
      ids(
        listSelectableProviders([
          { id: "pp_paypal_paypal" },
          { id: "pp_stripe-ideal_stripe" },
          { id: "pp_stripe-bancontact_stripe" },
          { id: "pp_system_default" },
          { id: "pp_stripe_stripe" },
        ])
      )
    ).toEqual(["pp_stripe_stripe"])
  })

  it("returns an empty list for null, undefined or malformed input", () => {
    expect(listSelectableProviders(null)).toEqual([])
    expect(listSelectableProviders(undefined)).toEqual([])
    expect(
      listSelectableProviders([
        {} as { id: string },
        null as unknown as { id: string },
      ])
    ).toEqual([])
  })

  it("keeps the provider objects as given", () => {
    const stripe = { id: "pp_stripe_stripe", is_enabled: true }
    expect(listSelectableProviders([stripe])[0]).toBe(stripe)
  })
})
