import { Modules } from "@medusajs/framework/utils"

import { buildPaymentModule, withProvider } from "../../config/payment-providers"

const KEY = "sk_test_unit_key"
const HOOK = "whsec_unit_hook"

function stripeProvider(entry: any) {
  return entry.options.providers.find(
    (p: any) => p.resolve === "@medusajs/medusa/payment-stripe"
  )
}

describe("buildPaymentModule", () => {
  it.each([
    ["absent", {}],
    ["empty", { STRIPE_API_KEY: "" }],
    ["whitespace", { STRIPE_API_KEY: "   " }],
  ])("returns null when the key is %s", (_label, env) => {
    expect(buildPaymentModule(env)).toBeNull()
  })

  it("registers Stripe with a trimmed key and automatic capture", () => {
    const entry: any = buildPaymentModule({
      STRIPE_API_KEY: `  ${KEY} `,
      STRIPE_WEBHOOK_SECRET: ` ${HOOK} `,
    })
    expect(entry.resolve).toBe("@medusajs/medusa/payment")
    expect(stripeProvider(entry)).toEqual({
      resolve: "@medusajs/medusa/payment-stripe",
      id: "stripe",
      options: { apiKey: KEY, webhookSecret: HOOK, capture: true },
    })
  })

  it.each([[undefined], [""], ["  "]])(
    "leaves webhookSecret undefined (not an empty string) for %j",
    (secret) => {
      const entry: any = buildPaymentModule({
        STRIPE_API_KEY: KEY,
        STRIPE_WEBHOOK_SECRET: secret,
      })
      expect(stripeProvider(entry).options.webhookSecret).toBeUndefined()
    }
  )

  it("does not re-declare the system provider, which the Payment module always registers itself", () => {
    const entry: any = buildPaymentModule({ STRIPE_API_KEY: KEY })
    expect(entry.options.providers).toHaveLength(1)
  })
})

describe("withProvider", () => {
  it("adds the provider and keeps existing ones", () => {
    expect(withProvider(["pp_system_default"], "pp_stripe_stripe")).toEqual([
      "pp_system_default",
      "pp_stripe_stripe",
    ])
  })

  it("is unchanged when already present", () => {
    const existing = ["pp_system_default", "pp_stripe_stripe"]
    expect(withProvider(existing, "pp_stripe_stripe")).toEqual(existing)
  })

  it("does not mutate its input", () => {
    const existing = ["pp_system_default"]
    withProvider(existing, "pp_stripe_stripe")
    expect(existing).toEqual(["pp_system_default"])
  })
})

describe("medusa-config", () => {
  function loadConfig(env: Record<string, string>) {
    const saved = { ...process.env }
    Object.assign(process.env, env)
    try {
      let config: any
      jest.isolateModules(() => {
        config = require("../../../medusa-config")
      })
      return config
    } finally {
      process.env = saved
    }
  }

  it("includes the payment module with Stripe when STRIPE_API_KEY is set", () => {
    const config = loadConfig({ STRIPE_API_KEY: KEY })
    const payment = config.modules[Modules.PAYMENT]
    expect(payment.resolve).toBe("@medusajs/medusa/payment")
    expect(stripeProvider(payment).id).toBe("stripe")
  })

  it("keeps the default payment module without Stripe when the key is blank", () => {
    const config = loadConfig({ STRIPE_API_KEY: "" })
    const payment = config.modules[Modules.PAYMENT]
    expect(payment.resolve).toBe("@medusajs/medusa/payment")
    expect(payment.options?.providers).toBeUndefined()
  })
})
