// @vitest-environment jsdom
import { CHECKOUT_ERROR_MESSAGES } from "@lib/util/checkout-errors"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, render, userEvent } from "../../../../test/render"
import { ToastProvider } from "@modules/common/components/toast"
import QuickAdd from "./quick-add"

const addToCart = vi.fn()
const refresh = vi.fn()

// The component calls the result-returning action; `addToCart` names the fake.
vi.mock("@lib/data/checkout-actions", () => ({
  addLineAction: (...args: unknown[]) => addToCart(...args),
}))
vi.mock("next/navigation", () => ({
  useParams: () => ({ countryCode: "us" }),
  useRouter: () => ({ refresh }),
}))

type Props = Parameters<typeof QuickAdd>[0]

const setup = (props: Partial<Props> = {}) =>
  render(
    <ToastProvider>
      <QuickAdd
        productId="prod_1"
        title="Oud"
        inStock={true}
        singleVariantId="variant_1"
        href="/products/oud"
        {...props}
      />
    </ToastProvider>
  )

const button = () => document.querySelector("button") as HTMLButtonElement

beforeEach(() => {
  addToCart.mockReset()
  refresh.mockReset()
})

afterEach(cleanup)

describe("QuickAdd", () => {
  it("renders a disabled Sold out button when out of stock", async () => {
    setup({ inStock: false })
    expect(button().textContent).toBe("Sold out")
    expect(button().disabled).toBe(true)
    await act(async () => {
      await userEvent.click(button())
    })
    expect(addToCart).not.toHaveBeenCalled()
  })

  it("adds once even when clicked twice quickly, then toasts", async () => {
    let resolve: () => void = () => {}
    addToCart.mockReturnValue(
      new Promise((r) => {
        resolve = () => r({ ok: true })
      })
    )
    setup()
    await act(async () => {
      const el = button()
      el.click()
      el.click()
    })
    expect(addToCart).toHaveBeenCalledTimes(1)
    expect(addToCart).toHaveBeenCalledWith({
      variantId: "variant_1",
      quantity: 1,
      countryCode: "us",
    })
    expect(button().disabled).toBe(true)
    await act(async () => {
      resolve()
    })
    expect(document.body.textContent).toContain("Added to cart")
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(button().disabled).toBe(false)
  })

  it("shows an error toast and re-enables on failure", async () => {
    addToCart.mockRejectedValue(new Error("No stock left"))
    setup()
    await act(async () => {
      await userEvent.click(button())
    })
    expect(document.body.textContent).toContain("Couldn't add to cart")
    expect(button().disabled).toBe(false)
    expect(refresh).not.toHaveBeenCalled()
  })

  it("has accessible names containing the visible text", () => {
    setup({ inStock: false })
    expect(button().getAttribute("aria-label")).toBe("Sold out: Oud")
    cleanup()
    setup()
    expect(button().getAttribute("aria-label")).toBe("Add to cart: Oud")
    cleanup()
    setup({ singleVariantId: null })
    expect(document.querySelector("a")?.getAttribute("aria-label")).toBe(
      "Choose options: Oud"
    )
  })

  it.each([undefined, null])("treats inStock %s as purchasable", (inStock) => {
    setup({ inStock })
    expect(button().textContent).toBe("Add to cart")
    expect(button().disabled).toBe(false)
  })

  it("does not throw when unmounted while the add is pending", async () => {
    let resolve: () => void = () => {}
    addToCart.mockReturnValue(
      new Promise((r) => {
        resolve = () => r({ ok: true })
      })
    )
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    const unhandled = vi.fn()
    process.on("unhandledRejection", unhandled)
    const view = setup()
    await act(async () => {
      button().click()
    })
    view.unmount()
    await act(async () => {
      resolve()
    })
    expect(addToCart).toHaveBeenCalledTimes(1)
    await new Promise((r) => setTimeout(r, 0))
    process.off("unhandledRejection", unhandled)
    expect(unhandled).not.toHaveBeenCalled()
    expect(errorSpy).not.toHaveBeenCalled()
  })

  it("shows the fixed message even when the action throws a real message", async () => {
    addToCart.mockRejectedValue(new Error("Variant is out of stock"))
    setup()
    await act(async () => {
      await userEvent.click(button())
    })
    expect(document.body.textContent).toContain("Couldn't add to cart")
    expect(document.body.textContent).not.toContain("Variant is out of stock")
  })

  it("renders a link and no button for multi-variant products", () => {
    setup({ singleVariantId: null })
    expect(document.querySelector("button")).toBeNull()
    const link = document.querySelector("a") as HTMLAnchorElement
    expect(link.getAttribute("href")).toBe("/products/oud")
    expect(link.textContent).toBe("Choose options")
  })

  it("toasts the mapped text from a failed result without refreshing", async () => {
    addToCart.mockResolvedValue({
      ok: false,
      code: "insufficient_stock",
      error: CHECKOUT_ERROR_MESSAGES.insufficient_stock,
    })
    setup()
    await act(async () => {
      await userEvent.click(button())
    })
    expect(document.body.textContent).toContain("Couldn't add to cart")
    expect(document.body.textContent).toContain(
      CHECKOUT_ERROR_MESSAGES.insufficient_stock
    )
    expect(document.body.textContent).not.toContain("Added to cart")
    expect(refresh).not.toHaveBeenCalled()
  })

  it("makes all three footer controls 44px tall at every width", () => {
    for (const props of [
      { inStock: false },
      { singleVariantId: "variant_1" },
    ]) {
      setup(props)
      const cls = button().className
      expect(cls).toContain("min-h-[44px]")
      expect(cls).not.toContain("lg:min-h-0")
      expect(cls.split(" ").filter((c) => c.startsWith("!"))).toEqual([])
      cleanup()
    }
  })

  it("keeps the Choose options link a 44px target at every width", () => {
    setup({ singleVariantId: null })
    const cls = document.querySelector("a")?.className ?? ""
    expect(cls).toContain("min-h-[44px]")
    expect(cls).not.toMatch(/lg:min-h|h-8/)
  })

  it("rounds the Choose options link like the footer buttons", () => {
    setup({ singleVariantId: null })
    const cls = document.querySelector("a")?.className ?? ""
    expect(cls).toContain("rounded-soft")
    expect(cls).not.toContain("rounded-base")
  })
})
