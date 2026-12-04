// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { StrictMode } from "react"
import { act, cleanup, render, userEvent } from "../../../../test/render"
import { ToastProvider } from "@modules/common/components/toast"
import QuickView from "./index"

const getQuickViewProduct = vi.fn()
const addToCart = vi.fn()
const refresh = vi.fn()

vi.mock("@lib/data/quick-view", () => ({
  getQuickViewProduct: (...args: unknown[]) => getQuickViewProduct(...args),
}))
vi.mock("@lib/data/checkout-actions", () => ({
  addLineAction: (...args: unknown[]) => addToCart(...args),
}))
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}))
vi.mock("@modules/common/components/localized-client-link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string
    children: React.ReactNode
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

const variant = (id: string, size: string, amount: number, inventory = 5) => ({
  id,
  options: [{ option_id: "opt_size", value: size }],
  manage_inventory: true,
  allow_backorder: false,
  inventory_quantity: inventory,
  calculated_price: {
    calculated_amount: amount,
    original_amount: amount,
    currency_code: "usd",
    calculated_price: { price_list_type: "default" },
  },
})

const product = (overrides: Record<string, unknown> = {}) => ({
  id: "prod_1",
  title: "Oud Royal",
  handle: "oud",
  thumbnail: null,
  images: [],
  categories: [{ name: "Lattafa", parent_category: { handle: "brands" } }],
  options: [
    {
      id: "opt_size",
      title: "Size",
      values: [{ value: "50ml" }, { value: "100ml" }],
    },
  ],
  variants: [variant("v50", "50ml", 5000), variant("v100", "100ml", 9000)],
  ...overrides,
})

type Props = Partial<Parameters<typeof QuickView>[0]>

const ui = (props: Props = {}) => (
  <ToastProvider>
    <QuickView
      handle="oud"
      title="Oud Royal"
      open
      onClose={() => {}}
      countryCode="us"
      {...props}
    />
  </ToastProvider>
)

const text = () => document.body.textContent ?? ""
const addButton = () =>
  document.querySelector("[data-testid=quick-view-add]") as HTMLButtonElement
const optionButtons = () =>
  Array.from(
    document.querySelectorAll("[data-testid=option-button]")
  ) as HTMLButtonElement[]

const dialogName = () => {
  const dialog = document.querySelector("[role=dialog]") as HTMLElement
  const labelId = dialog.getAttribute("aria-labelledby") as string
  return document.getElementById(labelId)?.textContent
}

const mountOpen = async (props: Props = {}) => {
  let view!: ReturnType<typeof render>
  await act(async () => {
    view = render(ui(props))
  })
  return view
}

beforeEach(() => {
  getQuickViewProduct.mockReset()
  addToCart.mockReset()
  refresh.mockReset()
  getQuickViewProduct.mockResolvedValue({ ok: true, product: product() })
})

afterEach(cleanup)

describe("QuickView", () => {
  it("renders nothing and does not load while closed", async () => {
    await mountOpen({ open: false })
    expect(document.querySelector("[role=dialog]")).toBeNull()
    expect(getQuickViewProduct).not.toHaveBeenCalled()
  })

  it("loads once on open and names the dialog after the product", async () => {
    const view = await mountOpen()
    expect(getQuickViewProduct).toHaveBeenCalledTimes(1)
    expect(getQuickViewProduct).toHaveBeenCalledWith({
      handle: "oud",
      countryCode: "us",
    })
    await act(async () => {
      view.rerender?.(ui())
    })
    expect(getQuickViewProduct).toHaveBeenCalledTimes(1)
    expect(dialogName()).toBe("Oud Royal")
    expect(
      document
        .getElementById(
          (document.querySelector("[role=dialog]") as HTMLElement).getAttribute(
            "aria-labelledby"
          ) as string
        )
        ?.contains(document.querySelector("[data-testid=close-modal-button]"))
    ).toBe(false)
  })

  it("shows a loading status that is announced, then the content", async () => {
    let resolve: (v: unknown) => void = () => {}
    getQuickViewProduct.mockReturnValue(new Promise((r) => (resolve = r)))
    await mountOpen()
    const loading = document.querySelector("[data-testid=quick-view-loading]")
    expect(loading?.getAttribute("role")).toBe("status")
    expect(loading?.hasAttribute("aria-busy")).toBe(false)
    expect(loading?.textContent).toContain("Loading")
    await act(async () => {
      resolve({ ok: true, product: product() })
    })
    expect(
      document.querySelector("[data-testid=quick-view-loading]")
    ).toBeNull()
    expect(dialogName()).toBe("Oud Royal")
    expect(document.querySelector("[data-testid=quick-view-title]")).toBeNull()
    expect(
      document.querySelector("[data-testid=quick-view-brand]")?.textContent
    ).toBe("Lattafa")
    expect(
      document
        .querySelector("[data-testid=quick-view-details]")
        ?.getAttribute("href")
    ).toBe("/products/oud")
  })

  it("shows the error and the details link when the load fails", async () => {
    getQuickViewProduct.mockResolvedValue({
      ok: false,
      error: "We couldn't load this product.",
    })
    await mountOpen()
    expect(
      document.querySelector("[data-testid=quick-view-error]")?.textContent
    ).toContain("We couldn't load this product.")
    expect(
      document
        .querySelector("[data-testid=quick-view-details]")
        ?.getAttribute("href")
    ).toBe("/products/oud")
  })

  it("also handles the action itself rejecting", async () => {
    getQuickViewProduct.mockImplementation(() => Promise.reject(new Error("x")))
    await mountOpen()
    expect(text()).toContain("We couldn't load this product.")
  })

  it("changes the price and enables Add when a variant is chosen", async () => {
    await mountOpen()
    expect(addButton().disabled).toBe(true)
    expect(addButton().textContent).toBe("Select options")
    expect(text()).toContain("From")
    await act(async () => {
      await userEvent.click(optionButtons()[1])
    })
    expect(
      document
        .querySelector("[data-testid=product-price]")
        ?.getAttribute("data-value")
    ).toBe("9000")
    expect(addButton().disabled).toBe(false)
    expect(addButton().textContent).toBe("Add to cart")
    expect(
      document.querySelector("[data-testid=quick-view-availability]")
        ?.textContent
    ).toBe("In stock")
  })

  it("shows Sold out and keeps Add disabled for an out-of-stock variant", async () => {
    getQuickViewProduct.mockResolvedValue({
      ok: true,
      product: product({
        variants: [
          variant("v50", "50ml", 5000, 0),
          variant("v100", "100ml", 9000),
        ],
      }),
    })
    await mountOpen()
    await act(async () => {
      await userEvent.click(optionButtons()[0])
    })
    expect(addButton().textContent).toBe("Sold out")
    expect(addButton().disabled).toBe(true)
  })

  it("adds the chosen variant, toasts, refreshes and closes", async () => {
    addToCart.mockResolvedValue({ ok: true })
    const onClose = vi.fn()
    await mountOpen({ onClose })
    await act(async () => {
      await userEvent.click(optionButtons()[1])
    })
    await act(async () => {
      await userEvent.click(addButton())
    })
    expect(addToCart).toHaveBeenCalledWith({
      variantId: "v100",
      quantity: 1,
      countryCode: "us",
    })
    expect(text()).toContain("Added to cart")
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it("shows the error toast and stays open when the add fails", async () => {
    addToCart.mockResolvedValue({ ok: false, error: "Out of stock now" })
    const onClose = vi.fn()
    await mountOpen({ onClose })
    await act(async () => {
      await userEvent.click(optionButtons()[0])
    })
    await act(async () => {
      await userEvent.click(addButton())
    })
    expect(text()).toContain("Couldn't add to cart")
    expect(text()).toContain("Out of stock now")
    expect(onClose).not.toHaveBeenCalled()
    expect(refresh).not.toHaveBeenCalled()
    expect(addButton().disabled).toBe(false)
  })

  it("shows the error toast when the add action throws", async () => {
    addToCart.mockImplementation(() => Promise.reject(new Error("boom")))
    await mountOpen()
    await act(async () => {
      await userEvent.click(optionButtons()[0])
    })
    await act(async () => {
      await userEvent.click(addButton())
    })
    expect(text()).toContain("Couldn't add to cart")
    expect(text()).not.toContain("boom")
  })

  it("closes on Escape", async () => {
    const onClose = vi.fn()
    await mountOpen({ onClose })
    await act(async () => {
      await userEvent.keyboard("{Escape}")
    })
    expect(onClose).toHaveBeenCalled()
  })

  it("shows the second product after the first is abandoned mid-load", async () => {
    let resolveFirst: (v: unknown) => void = () => {}
    getQuickViewProduct.mockImplementation(({ handle }: { handle: string }) =>
      handle === "oud"
        ? new Promise((r) => (resolveFirst = r))
        : Promise.resolve({
            ok: true,
            product: product({ id: "prod_2", title: "Amber", handle: "amber" }),
          })
    )
    const view = await mountOpen()
    await act(async () => {
      view.rerender?.(ui({ open: false }))
    })
    await act(async () => {
      view.rerender?.(ui({ handle: "amber", title: "Amber", open: true }))
    })
    await act(async () => {
      resolveFirst({ ok: true, product: product() })
    })
    expect(dialogName()).toBe("Amber")
    expect(text()).toContain("Amber")
    expect(getQuickViewProduct).toHaveBeenCalledTimes(2)
  })

  it("does not set state after unmount", async () => {
    let resolve: (v: unknown) => void = () => {}
    getQuickViewProduct.mockReturnValue(new Promise((r) => (resolve = r)))
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    const view = await mountOpen()
    view.unmount()
    await act(async () => {
      resolve({ ok: true, product: product() })
    })
    expect(errorSpy).not.toHaveBeenCalled()
    errorSpy.mockRestore()
  })

  it("shows no option selects for a single-variant product and enables Add", async () => {
    getQuickViewProduct.mockResolvedValue({
      ok: true,
      product: product({ variants: [variant("v50", "50ml", 5000)] }),
    })
    await mountOpen()
    expect(optionButtons()).toHaveLength(0)
    expect(addButton().disabled).toBe(false)
  })

  const inlineError = () =>
    document.querySelector("[data-testid=quick-view-add-error]")

  it("shows a failed add inline as an alert and clears it on a new choice", async () => {
    addToCart.mockResolvedValue({ ok: false, error: "Out of stock now" })
    await mountOpen()
    await act(async () => {
      await userEvent.click(optionButtons()[0])
    })
    await act(async () => {
      await userEvent.click(addButton())
    })
    expect(inlineError()?.getAttribute("role")).toBe("alert")
    expect(inlineError()?.textContent).toBe("Out of stock now")
    await act(async () => {
      await userEvent.click(optionButtons()[1])
    })
    expect(inlineError()).toBeNull()
  })

  it("shows a thrown add inline too", async () => {
    addToCart.mockImplementation(() => Promise.reject(new Error("boom")))
    await mountOpen()
    await act(async () => {
      await userEvent.click(optionButtons()[0])
    })
    await act(async () => {
      await userEvent.click(addButton())
    })
    expect(inlineError()?.getAttribute("role")).toBe("alert")
    expect(inlineError()?.textContent).not.toContain("boom")
    expect(inlineError()?.textContent?.length).toBeGreaterThan(0)
  })

  it("loads under StrictMode instead of hanging on Loading", async () => {
    await act(async () => {
      render(<StrictMode>{ui()}</StrictMode>)
    })
    expect(dialogName()).toBe("Oud Royal")
    expect(
      document.querySelector("[data-testid=quick-view-brand]")
    ).not.toBeNull()
    expect(
      document.querySelector("[data-testid=quick-view-loading]")
    ).toBeNull()
  })

  it("retries a failed load", async () => {
    getQuickViewProduct.mockResolvedValueOnce({
      ok: false,
      error: "We couldn't load this product.",
    })
    await mountOpen()
    expect(
      document.querySelector("[data-testid=quick-view-error]")
    ).not.toBeNull()
    await act(async () => {
      await userEvent.click(
        document.querySelector("[data-testid=quick-view-retry]") as HTMLElement
      )
    })
    expect(getQuickViewProduct).toHaveBeenCalledTimes(2)
    expect(dialogName()).toBe("Oud Royal")
    expect(
      document.querySelector("[data-testid=quick-view-brand]")
    ).not.toBeNull()
  })

  describe("with two options", () => {
    const twoOptions = () => {
      const v = (id: string, size: string, conc: string) => ({
        ...variant(id, size, 5000),
        options: [
          { option_id: "opt_size", value: size },
          { option_id: "opt_conc", value: conc },
        ],
      })
      return product({
        options: [
          {
            id: "opt_size",
            title: "Size",
            values: [{ value: "50ml" }, { value: "100ml" }],
          },
          {
            id: "opt_conc",
            title: "Concentration",
            values: [{ value: "EDP" }, { value: "Parfum" }],
          },
        ],
        // 100ml Parfum does not exist.
        variants: [
          v("a", "50ml", "EDP"),
          v("b", "50ml", "Parfum"),
          v("c", "100ml", "EDP"),
        ],
      })
    }

    it("asks for options, then adds a valid pick, and says Unavailable for a missing combination", async () => {
      getQuickViewProduct.mockResolvedValue({ ok: true, product: twoOptions() })
      await mountOpen()
      // buttons: [50ml, 100ml, EDP, Parfum]
      expect(optionButtons()).toHaveLength(4)

      await act(async () => {
        await userEvent.click(optionButtons()[0])
      })
      expect(addButton().disabled).toBe(true)
      expect(addButton().textContent).toBe("Select options")

      await act(async () => {
        await userEvent.click(optionButtons()[2])
      })
      expect(addButton().disabled).toBe(false)
      expect(addButton().textContent).toBe("Add to cart")
      expect(
        document
          .querySelector("[data-testid=product-price]")
          ?.getAttribute("data-value")
      ).toBe("5000")

      await act(async () => {
        await userEvent.click(optionButtons()[1])
      })
      await act(async () => {
        await userEvent.click(optionButtons()[3])
      })
      expect(addButton().disabled).toBe(true)
      expect(addButton().textContent).toBe("Unavailable")
    })
  })

  it("says Unavailable when the product has no variants", async () => {
    getQuickViewProduct.mockResolvedValue({
      ok: true,
      product: product({ variants: [] }),
    })
    await mountOpen()
    expect(addButton().disabled).toBe(true)
    expect(addButton().textContent).toBe("Unavailable")
  })

  it("clears a stale inline add error when the dialog reopens", async () => {
    addToCart.mockResolvedValue({ ok: false, error: "Out of stock now" })
    const view = await mountOpen()
    await act(async () => {
      await userEvent.click(optionButtons()[0])
    })
    await act(async () => {
      await userEvent.click(addButton())
    })
    expect(inlineError()).not.toBeNull()
    await act(async () => {
      view.rerender?.(ui({ open: false }))
    })
    await act(async () => {
      view.rerender?.(ui({ open: true }))
    })
    expect(inlineError()).toBeNull()
  })

  it("keeps focus inside the dialog after Try again", async () => {
    getQuickViewProduct.mockResolvedValueOnce({
      ok: false,
      error: "We couldn't load this product.",
    })
    await mountOpen()
    await act(async () => {
      await userEvent.click(
        document.querySelector("[data-testid=quick-view-retry]") as HTMLElement
      )
    })
    const dialog = document.querySelector("[role=dialog]") as HTMLElement
    expect(dialog.contains(document.activeElement)).toBe(true)
    expect(document.activeElement).not.toBe(document.body)
  })
})
