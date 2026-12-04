// @vitest-environment jsdom
import type { HttpTypes } from "@medusajs/types"
import { useContext, useState } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, render, userEvent } from "../../../../test/render"

// Like Stripe's Elements, the fake keeps the client secret it mounted with.
vi.mock("@stripe/react-stripe-js", async () => {
  const { useEffect, useRef, useState } = await import("react")
  return {
    Elements: ({
      children,
      options,
    }: {
      children: React.ReactNode
      options: { clientSecret: string; appearance?: { theme?: string } }
    }) => {
      const [mountedSecret] = useState(options.clientSecret)
      const mounts = useRef(0)
      const [mountCount, setMountCount] = useState(0)
      useEffect(() => {
        mounts.current += 1
        setMountCount(mounts.current)
      }, [])
      const mountedTheme = options.appearance?.theme ?? ""
      return (
        <div
          data-testid="elements"
          data-secret={mountedSecret}
          data-theme={mountedTheme}
          data-mounts={mountCount}
        >
          {children}
        </div>
      )
    },
  }
})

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

function Counter() {
  const [n, setN] = useState(0)
  return (
    <>
      <span data-testid="count">{n}</span>
      <button data-testid="bump" onClick={() => setN(n + 1)} />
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

  it("remounts Elements when the client secret changes", () => {
    const view = (secret: string) => (
      <StripeWrapper
        paymentSession={session({ client_secret: secret })}
        stripeKey="pk_test"
        stripePromise={Promise.resolve(null)}
      >
        <Probe />
      </StripeWrapper>
    )
    const { rerender } = render(view("cs_1"))
    expect(q("elements")?.getAttribute("data-secret")).toBe("cs_1")
    rerender(view("cs_2"))
    expect(q("elements")?.getAttribute("data-secret")).toBe("cs_2")
  })

  it("re-themes the live card form on a mode change without remounting the checkout", async () => {
    document.documentElement.dataset.mode = "light"
    render(
      <StripeWrapper
        paymentSession={session({ client_secret: "cs_1" })}
        stripeKey="pk_test"
        stripePromise={Promise.resolve(null)}
      >
        <Probe />
        <Counter />
      </StripeWrapper>
    )
    expect(q("elements")?.getAttribute("data-theme")).toBe("stripe")
    await userEvent.click(q("bump") as HTMLElement)
    expect(q("count")?.textContent).toBe("1")

    await act(async () => {
      document.documentElement.dataset.mode = "dark"
    })
    await vi.waitFor(() =>
      expect(q("elements")?.getAttribute("data-theme")).toBe("night")
    )
    expect(q("elements")?.getAttribute("data-mounts")).toBe("1")
    expect(q("count")?.textContent).toBe("1")
    delete document.documentElement.dataset.mode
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
