// @vitest-environment jsdom
import type { HttpTypes } from "@medusajs/types"
import { afterEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, render, userEvent } from "../../../../test/render"

const addAction = vi.fn()
const updateAction = vi.fn()
const deleteAction = vi.fn()
vi.mock("@lib/data/customer", () => ({
  addCustomerAddress: (...a: unknown[]) => addAction(...a),
  updateCustomerAddress: (...a: unknown[]) => updateAction(...a),
  deleteCustomerAddress: (...a: unknown[]) => deleteAction(...a),
}))
vi.mock("@medusajs/icons", () => ({
  Plus: () => <i />,
  PencilSquare: () => <i />,
  Trash: () => <i />,
}))
vi.mock("@modules/checkout/components/country-select", () => ({
  default: () => <select name="country_code" />,
}))
vi.mock("@modules/common/components/modal", () => {
  const Modal = ({
    isOpen,
    children,
  }: {
    isOpen: boolean
    children: React.ReactNode
  }) => (isOpen ? <div>{children}</div> : null)
  const Passthrough = ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  )
  Modal.Title = Passthrough
  Modal.Body = Passthrough
  Modal.Footer = Passthrough
  return { default: Modal }
})

import AddAddress from "./add-address"
import EditAddress from "./edit-address-modal"

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

const FIXED =
  "We couldn't save that address. Please check the details and try again."
const region = { countries: [] } as unknown as HttpTypes.StoreRegion
const address = {
  id: "addr_1",
  first_name: "A",
  last_name: "B",
} as unknown as HttpTypes.StoreCustomerAddress

const failure = { ok: false, code: "address_failed", error: FIXED }

const submit = async (container: HTMLElement) => {
  const form = container.querySelector("form")!
  form.noValidate = true
  await act(async () => {
    form.requestSubmit()
  })
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0))
  })
}

describe("address forms", () => {
  it("add shows the fixed text when the action fails", async () => {
    addAction.mockResolvedValue(failure)
    const { container } = render(<AddAddress region={region} addresses={[]} />)
    await userEvent.click(
      container.querySelector('[data-testid="add-address-button"]')!
    )
    await submit(container)
    expect(
      container.querySelector('[data-testid="address-error"]')?.textContent
    ).toBe(FIXED)
  })

  it("edit shows the fixed text when the action fails", async () => {
    updateAction.mockResolvedValue(failure)
    const { container } = render(
      <EditAddress region={region} address={address} />
    )
    await userEvent.click(
      container.querySelector('[data-testid="address-edit-button"]')!
    )
    await submit(container)
    expect(
      container.querySelector('[data-testid="address-error"]')?.textContent
    ).toBe(FIXED)
  })

  it("remove shows the fixed text when the action fails", async () => {
    deleteAction.mockResolvedValue(failure)
    const { container } = render(
      <EditAddress region={region} address={address} />
    )
    await userEvent.click(
      container.querySelector('[data-testid="address-delete-button"]')!
    )
    expect(
      container.querySelector('[data-testid="address-remove-error"]')
        ?.textContent
    ).toBe(FIXED)
  })

  it("shows no error before any submit", () => {
    const { container } = render(
      <EditAddress region={region} address={address} />
    )
    expect(container.querySelector('[data-testid="address-error"]')).toBeNull()
  })
})
