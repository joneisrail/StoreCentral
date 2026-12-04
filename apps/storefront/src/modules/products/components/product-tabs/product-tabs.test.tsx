// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest"
import { HttpTypes } from "@medusajs/types"
import { act, cleanup, render, userEvent } from "../../../../test/render"
import ProductTabs from "./index"

afterEach(cleanup)

const bare = { id: "p", title: "T" } as HttpTypes.StoreProduct
const specced = { ...bare, material: "Glass" } as HttpTypes.StoreProduct

describe("ProductTabs", () => {
  it("omits both items when there is nothing to show", () => {
    const { container } = render(<ProductTabs product={bare} />)
    expect(container.textContent).not.toContain("Specifications")
    expect(container.textContent).not.toContain("Shipping and returns")
  })

  it("shows Specifications only when specs exist", () => {
    const { container } = render(<ProductTabs product={specced} />)
    expect(container.textContent).toContain("Specifications")
    expect(container.textContent).not.toContain("Shipping and returns")
  })

  it("shows Shipping and returns when a note is given", () => {
    const { container } = render(
      <ProductTabs product={bare} shippingNote="Ships in 2 days" returnsNote="  " />
    )
    expect(container.textContent).toContain("Shipping and returns")
    expect(container.textContent).not.toContain("Specifications")
  })

  it("renders nothing with no spec rows and no notes", () => {
    const { container } = render(<ProductTabs product={bare} />)
    expect(container.innerHTML).toBe("")
  })

  it("toggles aria-expanded and reaches the panel from the header", () => {
    const { container } = render(
      <ProductTabs product={bare} shippingNote="Ships in 2 days" />
    )
    const header = container.querySelector("button[aria-expanded]") as HTMLElement
    expect(header.getAttribute("aria-expanded")).toBe("false")
    act(() => {
      header.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }))
    })
    expect(header.getAttribute("aria-expanded")).toBe("true")
    const panel = container.ownerDocument.getElementById(
      header.getAttribute("aria-controls") as string
    )
    expect(panel?.textContent).toContain("Ships in 2 days")
    act(() => {
      header.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }))
    })
    expect(header.getAttribute("aria-expanded")).toBe("false")
  })

  it("puts an h2 before the accordion h3 headers", () => {
    const { container } = render(
      <ProductTabs product={specced} shippingNote="Ships" />
    )
    const heads = Array.from(container.querySelectorAll("h2, h3"))
    expect(heads[0].tagName).toBe("H2")
    expect(heads[0].textContent).toBe("Product details")
    expect(heads.slice(1).every((h) => h.tagName === "H3")).toBe(true)
    expect(heads.length).toBeGreaterThan(1)
  })

  it("opens a panel from the keyboard", async () => {
    const { container } = render(
      <ProductTabs product={bare} shippingNote="Ships in 2 days" />
    )
    const header = container.querySelector("button[aria-expanded]") as HTMLElement
    header.focus()
    await userEvent.keyboard("{Enter}")
    expect(header.getAttribute("aria-expanded")).toBe("true")
    await userEvent.keyboard(" ")
    expect(header.getAttribute("aria-expanded")).toBe("false")
    await userEvent.keyboard(" ")
    expect(header.getAttribute("aria-expanded")).toBe("true")
  })
})
