// @vitest-environment jsdom
import type { HttpTypes } from "@medusajs/types"
import { useContext } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render } from "../../../../test/render"

vi.mock("@stripe/react-stripe-js", () => ({
  Elements: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="elements">{children}</div>
  ),
}))

import StripeWrapper, {
  StripeContext,
  StripeSetupFailedContext,
} from "./stripe-wrapper"

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function Probe() {
  return (
    <>
      <span data-testid="ready">{String(useContext(StripeContext))}</span>
      <span data-testid="failed">
        {String(useContext(StripeSetupFailedContext))}
      </span>
    </>
  )
}

const q = (id: string) => document.querySelector(`[data-testid="${id}"]`)

const session = (data: Record<string, unknown>) =>
  ({ id: "ps_1", provider_id: "pp_stripe_stripe", data }) as unknown as HttpTypes.StorePaymentSession

describe("StripeWrapper", () => {
  it("wraps the checkout in Elements when the key and client secret exist", () => {
    render(
      <StripeWrapper
        paymentSession={session({ client_secret: "cs_1" })}
        stripeKey="pk_test"
        stripePromise={Promise.resolve(null)}
      >
        <Probe />
      </StripeWrapper>
    )
    expect(q("elements")).not.toBeNull()
    expect(q("ready")?.textContent).toBe("true")
    expect(q("failed")?.textContent).toBe("false")
  })

  it("does not throw a raw message when the client secret is missing; card entry stays unavailable", () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    render(
      <StripeWrapper
        paymentSession={session({})}
        stripeKey="pk_test"
        stripePromise={Promise.resolve(null)}
      >
        <Probe />
      </StripeWrapper>
    )
    expect(q("elements")).toBeNull()
    expect(q("ready")?.textContent).toBe("false")
    expect(q("failed")?.textContent).toBe("true")
  })

  it("does not throw when the key is missing", () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    render(
      <StripeWrapper
        paymentSession={session({ client_secret: "cs_1" })}
        stripeKey={undefined}
        stripePromise={null}
      >
        <Probe />
      </StripeWrapper>
    )
    expect(q("ready")?.textContent).toBe("false")
  })
})
