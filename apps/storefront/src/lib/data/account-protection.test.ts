import { beforeEach, describe, expect, it, vi } from "vitest"

// A signed-out visitor: the auth cookie is missing, but a cart cookie exists.
vi.mock("./cookies", () => ({
  getAuthHeaders: vi.fn().mockResolvedValue({}),
  getCacheOptions: vi.fn().mockResolvedValue({}),
  getCacheTag: vi.fn().mockResolvedValue("tag"),
  getCartId: vi.fn().mockResolvedValue("cart_1"),
  getPendingCustomer: vi.fn(),
  removeAuthToken: vi.fn(),
  removeCartId: vi.fn(),
  removePendingCustomer: vi.fn(),
  setAuthToken: vi.fn(),
  setPendingCustomer: vi.fn(),
}))

const backend = vi.hoisted(() => ({
  fetch: vi.fn(),
  customerUpdate: vi.fn(),
  createAddress: vi.fn(),
  updateAddress: vi.fn(),
  deleteAddress: vi.fn(),
  retrieve: vi.fn(),
  transferCart: vi.fn(),
  requestTransfer: vi.fn(),
  acceptTransfer: vi.fn(),
  declineTransfer: vi.fn(),
}))

vi.mock("@lib/config", () => ({
  sdk: {
    auth: { login: vi.fn(), register: vi.fn(), logout: vi.fn() },
    client: { fetch: backend.fetch },
    store: {
      customer: {
        update: backend.customerUpdate,
        createAddress: backend.createAddress,
        updateAddress: backend.updateAddress,
        deleteAddress: backend.deleteAddress,
        retrieve: backend.retrieve,
      },
      cart: { transferCart: backend.transferCart },
      order: {
        requestTransfer: backend.requestTransfer,
        acceptTransfer: backend.acceptTransfer,
        declineTransfer: backend.declineTransfer,
      },
    },
  },
}))
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }))
vi.mock("next/navigation", () => ({ redirect: vi.fn() }))

import { getAuthHeaders } from "./cookies"
import {
  addCustomerAddress,
  deleteCustomerAddress,
  retrieveCustomer,
  transferCart,
  updateCustomer,
  updateCustomerAddress,
} from "./customer"
import {
  acceptTransferRequest,
  createTransferRequest,
  declineTransferRequest,
  listOrders,
  retrieveOrderTracking,
} from "./orders"
import {
  listWishlistAction,
  toggleWishlistAction,
} from "./wishlist"

const form = (values: Record<string, string>) => {
  const data = new FormData()
  for (const [key, value] of Object.entries(values)) data.set(key, value)
  return data
}

const anyBackendCall = () =>
  Object.values(backend).some((fn) => fn.mock.calls.length > 0)

const ADDRESS_FAILED =
  "We couldn't save that address. Please check the details and try again."

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(getAuthHeaders).mockResolvedValue({})
})

describe("signed out: no backend call", () => {
  it("retrieveCustomer", async () => {
    expect(await retrieveCustomer()).toBeNull()
    expect(anyBackendCall()).toBe(false)
  })

  it("updateCustomer returns the fixed sign-in-again text", async () => {
    expect(await updateCustomer({ first_name: "A" })).toEqual({
      ok: false,
      code: "session_expired",
      error: "Please sign in again.",
    })
    expect(anyBackendCall()).toBe(false)
  })

  it("addCustomerAddress, updateCustomerAddress, deleteCustomerAddress", async () => {
    const added = await addCustomerAddress({}, form({ first_name: "A" }))
    const updated = await updateCustomerAddress(
      { addressId: "addr_1" },
      form({ first_name: "A" })
    )
    const deleted = await deleteCustomerAddress("addr_1")
    for (const result of [added, updated, deleted]) {
      expect(result).toMatchObject({
        ok: false,
        code: "signed_out",
        error: "Please sign in to continue.",
      })
    }
    expect(anyBackendCall()).toBe(false)
  })

  it("listOrders returns nothing", async () => {
    expect(await listOrders()).toEqual([])
    expect(anyBackendCall()).toBe(false)
  })

  it("order transfer actions fail without a request", async () => {
    const created = await createTransferRequest(
      { success: false, error: null, order: null },
      form({ order_id: "order_1" })
    )
    const accepted = await acceptTransferRequest("order_1", "tok")
    const declined = await declineTransferRequest("order_1", "tok")
    for (const result of [created, accepted, declined]) {
      expect(result).toMatchObject({
        success: false,
        error: "Please sign in to continue.",
      })
    }
    expect(anyBackendCall()).toBe(false)
  })

  it("retrieveOrderTracking returns [] without a request", async () => {
    expect(await retrieveOrderTracking("order_1")).toEqual([])
    expect(anyBackendCall()).toBe(false)
  })

  it("transferCart does not call the backend", async () => {
    await transferCart()
    expect(anyBackendCall()).toBe(false)
  })

  it("wishlist actions return ok:false without a request", async () => {
    expect(await listWishlistAction()).toMatchObject({ ok: false })
    expect(await toggleWishlistAction("prod_1", true)).toMatchObject({
      ok: false,
    })
    expect(anyBackendCall()).toBe(false)
  })
})

describe("signed in: address actions", () => {
  beforeEach(() => {
    vi.mocked(getAuthHeaders).mockResolvedValue({ authorization: "Bearer t" })
  })

  const boom = () =>
    Object.assign(new Error("duplicate key secret-123 for user a@b.co"), {
      status: 400,
    })

  it("add succeeds with ok:true and keeps the default flags", async () => {
    backend.createAddress.mockResolvedValueOnce({})
    const result = await addCustomerAddress(
      { isDefaultBilling: true, isDefaultShipping: false },
      form({ first_name: "A" })
    )
    expect(result).toEqual({
      ok: true,
      isDefaultBilling: true,
      isDefaultShipping: false,
    })
    expect(backend.createAddress.mock.calls[0][2]).toEqual({
      authorization: "Bearer t",
    })
  })

  it("add failure returns the fixed text, not the raw error", async () => {
    backend.createAddress.mockRejectedValueOnce(boom())
    vi.spyOn(console, "error").mockImplementation(() => {})
    const result = await addCustomerAddress(
      { isDefaultBilling: true },
      form({ first_name: "A" })
    )
    expect(result).toMatchObject({
      ok: false,
      code: "address_failed",
      error: ADDRESS_FAILED,
      isDefaultBilling: true,
    })
    expect(JSON.stringify(result)).not.toContain("secret-123")
  })

  it("edit failure returns the fixed text", async () => {
    backend.updateAddress.mockRejectedValueOnce(boom())
    vi.spyOn(console, "error").mockImplementation(() => {})
    const result = await updateCustomerAddress(
      {},
      form({ addressId: "addr_1", first_name: "A" })
    )
    expect(result).toMatchObject({ ok: false, error: ADDRESS_FAILED })
    expect(JSON.stringify(result)).not.toContain("secret-123")
  })

  it("edit without an address id fails with the fixed text", async () => {
    const result = await updateCustomerAddress({}, form({ first_name: "A" }))
    expect(result).toMatchObject({ ok: false, error: ADDRESS_FAILED })
    expect(backend.updateAddress).not.toHaveBeenCalled()
  })

  it("delete failure returns the fixed text; success returns ok", async () => {
    backend.deleteAddress.mockRejectedValueOnce(boom())
    vi.spyOn(console, "error").mockImplementation(() => {})
    expect(await deleteCustomerAddress("addr_1")).toMatchObject({
      ok: false,
      error: ADDRESS_FAILED,
    })
    backend.deleteAddress.mockResolvedValueOnce({})
    expect(await deleteCustomerAddress("addr_1")).toEqual({ ok: true })
  })

  it("transfer request failure shows a fixed text", async () => {
    backend.requestTransfer.mockRejectedValueOnce(boom())
    const result = await createTransferRequest(
      { success: false, error: null, order: null },
      form({ order_id: "order_1" })
    )
    expect(result.error).toBe(
      "We couldn't request that transfer. Please check the order ID and try again."
    )
  })

  it("accept and decline failures show a fixed text, not the raw message", async () => {
    backend.acceptTransfer.mockRejectedValueOnce(boom())
    backend.declineTransfer.mockRejectedValueOnce(boom())
    for (const result of [
      await acceptTransferRequest("order_1", "tok"),
      await declineTransferRequest("order_1", "tok"),
    ]) {
      expect(result.error).toBe(
        "We couldn't complete that transfer. The link may be invalid or expired."
      )
      expect(JSON.stringify(result)).not.toContain("secret-123")
    }
  })

  it("updateCustomer failure shows a fixed text; success returns ok", async () => {
    backend.customerUpdate.mockRejectedValueOnce(boom())
    vi.spyOn(console, "error").mockImplementation(() => {})
    const failed = await updateCustomer({ first_name: "A" })
    expect(failed).toMatchObject({
      ok: false,
      error: "We couldn't save your changes. Please try again.",
    })
    expect(JSON.stringify(failed)).not.toContain("secret-123")
    backend.customerUpdate.mockResolvedValueOnce({})
    expect(await updateCustomer({ first_name: "A" })).toEqual({ ok: true })
  })

  it("retrieveOrderTracking calls the customer route and projects the result", async () => {
    backend.fetch.mockResolvedValueOnce({
      fulfillments: [
        {
          id: "ful_1",
          canceled_at: null,
          data: { secret: 1 },
          labels: [
            {
              tracking_number: "1Z",
              tracking_url: "https://c.example/1Z",
              label_url: "https://labels.example/l.pdf",
            },
          ],
        },
        { id: "ful_2", canceled_at: "2026-01-01", labels: [{ tracking_number: "X" }] },
      ],
    })
    const result = await retrieveOrderTracking("order_1")
    expect(backend.fetch.mock.calls[0][0]).toBe(
      "/store/customers/me/orders/order_1/tracking"
    )
    expect(backend.fetch.mock.calls[0][1].headers).toEqual({
      authorization: "Bearer t",
    })
    expect(result).toEqual([
      {
        id: "ful_1",
        labels: [{ tracking_number: "1Z", tracking_url: "https://c.example/1Z" }],
      },
    ])
  })

  it("retrieveOrderTracking never throws", async () => {
    backend.fetch.mockRejectedValueOnce(new Error("404"))
    expect(await retrieveOrderTracking("order_1")).toEqual([])
    backend.fetch.mockResolvedValueOnce("garbage")
    expect(await retrieveOrderTracking("order_1")).toEqual([])
  })

  it("the order requests never ask for fulfillments", async () => {
    const { ORDER_DETAIL_FIELDS, ORDER_LIST_FIELDS } = await import(
      "@lib/util/order-fields"
    )
    expect(ORDER_DETAIL_FIELDS).not.toContain("fulfillment")
    expect(ORDER_LIST_FIELDS).not.toContain("fulfillment")
  })
})
