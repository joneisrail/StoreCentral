import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@lib/config", () => ({
  sdk: {
    client: { fetch: vi.fn() },
    store: {
      cart: {
        update: vi.fn(),
        complete: vi.fn(),
        addShippingMethod: vi.fn(),
        updateLineItem: vi.fn(),
        deleteLineItem: vi.fn(),
        createLineItem: vi.fn(),
        create: vi.fn(),
      },
      payment: { initiatePaymentSession: vi.fn() },
    },
  },
}))
vi.mock("./cookies", () => ({
  getAuthHeaders: vi.fn(),
  getCacheOptions: vi.fn(),
  getCacheTag: vi.fn(),
  getCartId: vi.fn(),
  removeCartId: vi.fn(),
  setCartId: vi.fn(),
}))
vi.mock("./regions", () => ({ getRegion: vi.fn() }))
vi.mock("./locale-actions", () => ({ getLocale: vi.fn() }))
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }))
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw Object.assign(new Error("NEXT_REDIRECT"), {
      digest: `NEXT_REDIRECT;replace;${url};307;`,
    })
  }),
}))

import { sdk } from "@lib/config"
import { CHECKOUT_ERROR_MESSAGES } from "@lib/util/checkout-errors"
import { redirect } from "next/navigation"
import { revalidateTag } from "next/cache"
import { getCacheTag, getCartId, removeCartId, setCartId } from "./cookies"
import { getRegion } from "./regions"
import {
  completeCart,
  getOrSetCart,
  removeDiscount,
  retrieveCart,
  setAddresses,
} from "./cart"
import {
  addLineAction,
  applyPromotionAction,
  placeOrderAction,
  removeLineAction,
  removePromotionAction,
  setShippingMethodAction,
  startPaymentAction,
  updateLineAction,
} from "./checkout-actions"

type Mock = ReturnType<typeof vi.fn>
const m = (fn: unknown) => fn as Mock
const cartApi = sdk.store.cart as unknown as Record<string, Mock>
const fetchMock = m(sdk.client.fetch)
const initiateMock = m(sdk.store.payment.initiatePaymentSession)
const redirectMock = m(redirect)

const SECRET = "db password=hunter2 at pg://internal"

// The js-sdk FetchError shape.
const fetchError = (status: number, message = SECRET) =>
  Object.assign(new Error(message), { status, statusText: "Err" })

const expectNoLeak = (result: unknown) => {
  const text = JSON.stringify(result)
  expect(text).not.toContain("hunter2")
  expect(text).not.toContain("internal")
}

const cartWith = (codes: string[]) => ({
  cart: { id: "cart_1", promotions: codes.map((code) => ({ code })) },
})

describe("checkout actions", () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.spyOn(console, "error").mockImplementation(() => {})
    m(getCartId).mockResolvedValue("cart_1")
    redirectMock.mockImplementation((url: string) => {
      throw Object.assign(new Error("NEXT_REDIRECT"), {
        digest: `NEXT_REDIRECT;replace;${url};307;`,
      })
    })
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe("placeOrderAction", () => {
    it("redirects once to the confirmation when the order is created", async () => {
      cartApi.complete.mockResolvedValue({ type: "order", order: { id: "order_1" } })
      await expect(placeOrderAction()).rejects.toMatchObject({
        digest: expect.stringContaining("NEXT_REDIRECT"),
      })
      expect(redirectMock).toHaveBeenCalledTimes(1)
      expect(redirectMock).toHaveBeenCalledWith("/order/order_1/confirmed")
      expect(cartApi.complete).toHaveBeenCalledWith("cart_1", {}, {})
      expect(m(removeCartId)).toHaveBeenCalled()
    })

    it("uses the cart id it is given when it is the cookie cart", async () => {
      m(getCartId).mockResolvedValue("cart_9")
      cartApi.complete.mockResolvedValue({ type: "order", order: { id: "order_2" } })
      await expect(placeOrderAction("cart_9")).rejects.toBeDefined()
      expect(cartApi.complete).toHaveBeenCalledWith("cart_9", {}, {})
    })

    it("ignores a foreign cart id and never completes it", async () => {
      cartApi.complete.mockImplementation(async (id: string) =>
        id === "cart_foreign"
          ? { type: "order", order: { id: "order_foreign" } }
          : {
              type: "cart",
              cart: { id },
              error: { message: "x", name: "Error", type: "payment_authorization_error" },
            }
      )
      const result = await placeOrderAction("cart_foreign")
      expect(result).toMatchObject({ ok: false })
      expect(cartApi.complete).not.toHaveBeenCalledWith("cart_foreign", {}, {})
      expect(cartApi.complete).toHaveBeenCalledWith("cart_1", {}, {})
      expect(m(removeCartId)).not.toHaveBeenCalled()
      expect(redirectMock).not.toHaveBeenCalled()
    })

    it("completeCart ignores a foreign id too", async () => {
      cartApi.complete.mockResolvedValue({ type: "order", order: { id: "order_1" } })
      await completeCart("cart_foreign")
      expect(cartApi.complete).toHaveBeenCalledWith("cart_1", {}, {})
      expect(cartApi.complete).not.toHaveBeenCalledWith("cart_foreign", {}, {})
    })

    it("redirects to the existing order when the cart was already completed", async () => {
      cartApi.complete
        .mockRejectedValueOnce(fetchError(409, "Cart is already being completed by another request"))
        .mockResolvedValueOnce({ type: "order", order: { id: "order_3" } })
      await expect(placeOrderAction()).rejects.toMatchObject({
        digest: expect.stringContaining("/order/order_3/confirmed"),
      })
      expect(redirectMock).toHaveBeenCalledTimes(1)
    })

    it("returns cart_completed when the order cannot be found", async () => {
      cartApi.complete.mockRejectedValue(fetchError(400, "Cart cart_1 is already completed."))
      expect(await placeOrderAction()).toEqual({
        ok: false,
        code: "cart_completed",
        error: "This order has already been placed.",
      })
      expect(cartApi.complete).toHaveBeenCalledTimes(2)
      expect(redirectMock).not.toHaveBeenCalled()
    })

    it("maps a cart result with a payment error", async () => {
      cartApi.complete.mockResolvedValue({
        type: "cart",
        cart: { id: "cart_1" },
        error: { message: SECRET, name: "Error", type: "payment_authorization_error" },
      })
      const result = await placeOrderAction()
      expect(result).toEqual({
        ok: false,
        code: "authentication_failed",
        error: "We couldn't verify your payment. Please try again or use another card.",
      })
      expectNoLeak(result)
      expect(redirectMock).not.toHaveBeenCalled()
    })

    it("maps a stock failure", async () => {
      cartApi.complete.mockRejectedValue(
        fetchError(400, "Variant v_1 does not have the required inventory")
      )
      expect(await placeOrderAction()).toEqual({
        ok: false,
        code: "insufficient_stock",
        error:
          "Some items in your cart are no longer available in the quantity you chose. Please update your cart.",
      })
    })

    it("returns cart_expired without a cart id", async () => {
      m(getCartId).mockResolvedValue(undefined)
      expect(await placeOrderAction()).toMatchObject({ ok: false, code: "cart_expired" })
      expect(cartApi.complete).not.toHaveBeenCalled()
    })

    describe("without a cookie cart", () => {
      beforeEach(() => {
        m(getCartId).mockResolvedValue(undefined)
      })

      it("redirects a supplied completed cart to its existing order", async () => {
        fetchMock.mockResolvedValue({
          cart: { id: "cart_old", completed_at: "2026-11-30T10:00:00.000Z" },
        })
        cartApi.complete.mockResolvedValue({ type: "order", order: { id: "order_old" } })
        await expect(placeOrderAction("cart_old")).rejects.toMatchObject({
          digest: expect.stringContaining("/order/order_old/confirmed"),
        })
        expect(fetchMock).toHaveBeenCalledWith(
          "/store/carts/cart_old",
          expect.objectContaining({
            query: { fields: "id,completed_at" },
            cache: "no-store",
          })
        )
        expect(cartApi.complete).toHaveBeenCalledWith("cart_old", {}, {})
        expect(redirectMock).toHaveBeenCalledTimes(1)
      })

      it("returns cart_expired for a supplied active cart and never completes it", async () => {
        fetchMock.mockResolvedValue({ cart: { id: "cart_live", completed_at: null } })
        cartApi.complete.mockResolvedValue({ type: "order", order: { id: "order_x" } })
        expect(await placeOrderAction("cart_live")).toMatchObject({
          ok: false,
          code: "cart_expired",
        })
        expect(cartApi.complete).not.toHaveBeenCalled()
        expect(redirectMock).not.toHaveBeenCalled()
      })

      it("returns cart_expired when the supplied cart is not found", async () => {
        fetchMock.mockRejectedValue(fetchError(404))
        expect(await placeOrderAction("cart_gone")).toMatchObject({
          ok: false,
          code: "cart_expired",
        })
        expect(cartApi.complete).not.toHaveBeenCalled()
      })

      it("returns cart_completed when a completed cart's order cannot be resolved", async () => {
        fetchMock.mockResolvedValue({
          cart: { id: "cart_old", completed_at: "2026-11-30T10:00:00.000Z" },
        })
        cartApi.complete.mockRejectedValue(fetchError(500))
        expect(await placeOrderAction("cart_old")).toMatchObject({
          ok: false,
          code: "cart_completed",
        })
        expect(redirectMock).not.toHaveBeenCalled()
      })
    })

    it("returns unknown for an unexpected failure without leaking it", async () => {
      cartApi.complete.mockRejectedValue(fetchError(500))
      const result = await placeOrderAction()
      expect(result).toEqual({
        ok: false,
        code: "unknown",
        error: "Something went wrong. Please try again.",
      })
      expectNoLeak(result)
    })
  })

  describe("applyPromotionAction", () => {
    it("adds the code to the existing ones", async () => {
      fetchMock.mockResolvedValue(cartWith(["OLD"]))
      cartApi.update.mockResolvedValue(cartWith(["OLD", "NEW"]))
      expect(await applyPromotionAction("NEW")).toEqual({ ok: true })
      expect(cartApi.update).toHaveBeenCalledWith(
        "cart_1",
        { promo_codes: ["OLD", "NEW"] },
        {},
        {}
      )
    })

    it("reports a code the backend did not apply as invalid", async () => {
      fetchMock.mockResolvedValue(cartWith([]))
      cartApi.update.mockResolvedValue(cartWith([]))
      expect(await applyPromotionAction("NOPE")).toMatchObject({
        ok: false,
        code: "discount_invalid",
      })
    })

    it("maps an invalid code without echoing it", async () => {
      fetchMock.mockResolvedValue(cartWith([]))
      cartApi.update.mockRejectedValue(
        fetchError(400, "The promotion code hunter2 is invalid")
      )
      const result = await applyPromotionAction("hunter2")
      expect(result).toEqual({
        ok: false,
        code: "discount_invalid",
        error: "That discount code isn't valid.",
      })
      expectNoLeak(result)
    })

    it.each(["TIMEOUT20", "INSTOCK", "ABORT", "NOTENOUGH", "EXPIRED10", "DECLINED"])(
      "maps a rejected code %s to discount_invalid whatever its words",
      async (code) => {
        fetchMock.mockResolvedValue(cartWith([]))
        cartApi.update.mockRejectedValue(
          fetchError(400, `The promotion code ${code} is invalid`)
        )
        expect(await applyPromotionAction(code)).toEqual({
          ok: false,
          code: "discount_invalid",
          error: "That discount code isn't valid.",
        })
      }
    )

    it("maps any non-network failure to discount_invalid", async () => {
      fetchMock.mockResolvedValue(cartWith([]))
      cartApi.update.mockRejectedValue(fetchError(500, "Request timed out upstream"))
      expect(await applyPromotionAction("SAVE")).toMatchObject({
        code: "discount_invalid",
      })
    })

    it("keeps a genuine network failure as network", async () => {
      fetchMock.mockResolvedValue(cartWith([]))
      cartApi.update.mockRejectedValue(new TypeError("fetch failed"))
      expect(await applyPromotionAction("SAVE")).toMatchObject({ code: "network" })
    })

    it("rejects an empty code without calling the backend", async () => {
      expect(await applyPromotionAction("  ")).toMatchObject({
        ok: false,
        code: "discount_invalid",
      })
      expect(cartApi.update).not.toHaveBeenCalled()
    })
  })

  describe("removeDiscount / removePromotionAction", () => {
    it("updates the cart with the remaining codes", async () => {
      fetchMock.mockResolvedValue(cartWith(["A", "B", "C"]))
      cartApi.update.mockResolvedValue(cartWith(["A", "C"]))
      await removeDiscount("B")
      expect(cartApi.update).toHaveBeenCalledWith(
        "cart_1",
        { promo_codes: ["A", "C"] },
        {},
        {}
      )
    })

    it("returns ok from the action", async () => {
      fetchMock.mockResolvedValue(cartWith(["A"]))
      cartApi.update.mockResolvedValue(cartWith([]))
      expect(await removePromotionAction("A")).toEqual({ ok: true })
      expect(cartApi.update).toHaveBeenCalledWith("cart_1", { promo_codes: [] }, {}, {})
    })

    it("returns a result when the backend fails", async () => {
      fetchMock.mockResolvedValue(cartWith(["A"]))
      cartApi.update.mockRejectedValue(fetchError(500))
      const result = await removePromotionAction("A")
      expect(result).toMatchObject({ ok: false, code: "unknown" })
      expectNoLeak(result)
    })
  })

  describe("setShippingMethodAction", () => {
    it("returns ok", async () => {
      cartApi.addShippingMethod.mockResolvedValue({ cart: {} })
      expect(
        await setShippingMethodAction({ cartId: "cart_1", shippingMethodId: "so_1" })
      ).toEqual({ ok: true })
      expect(cartApi.addShippingMethod).toHaveBeenCalledWith(
        "cart_1",
        { option_id: "so_1" },
        {},
        {}
      )
    })

    it("maps a fulfillment-provider error to shipping, not payment", async () => {
      cartApi.addShippingMethod.mockRejectedValue(
        fetchError(400, "Providers (manual_manual) are not enabled for the service location")
      )
      expect(
        await setShippingMethodAction({ cartId: "cart_1", shippingMethodId: "so_1" })
      ).toMatchObject({ ok: false, code: "shipping_unavailable" })
    })

    it("maps an unavailable option", async () => {
      cartApi.addShippingMethod.mockRejectedValue(
        fetchError(400, "Shipping option so_1 is not available hunter2 internal")
      )
      const result = await setShippingMethodAction({
        cartId: "cart_1",
        shippingMethodId: "so_1",
      })
      expect(result).toMatchObject({ ok: false, code: "shipping_unavailable" })
      expectNoLeak(result)
    })
  })

  describe("startPaymentAction", () => {
    it("initiates a session on the current cart", async () => {
      const cart = { id: "cart_1", payment_collection: { id: "paycol_1" } }
      fetchMock.mockResolvedValue({ cart })
      initiateMock.mockResolvedValue({ payment_collection: {} })
      expect(await startPaymentAction("pp_stripe_stripe")).toEqual({ ok: true })
      expect(initiateMock).toHaveBeenCalledWith(
        cart,
        {
          provider_id: "pp_stripe_stripe",
          data: { payment_method_types: ["card"] },
        },
        {},
        {}
      )
    })

    it.each([
      "pp_system_default",
      "pp_paypal_paypal",
      "",
      "pp_stripe-ideal_stripe",
    ])("refuses the non-card provider %j without calling the SDK", async (id) => {
      fetchMock.mockResolvedValue({ cart: { id: "cart_1" } })
      initiateMock.mockResolvedValue({ payment_collection: {} })
      expect(await startPaymentAction(id)).toEqual({
        ok: false,
        code: "payment_unavailable",
        error:
          "Card payments are not available right now. Please try again later.",
      })
      expect(initiateMock).not.toHaveBeenCalled()
      expect(fetchMock).not.toHaveBeenCalled()
    })

    it("refuses a non-string provider id", async () => {
      expect(
        await startPaymentAction(undefined as unknown as string)
      ).toMatchObject({ ok: false, code: "payment_unavailable" })
      expect(initiateMock).not.toHaveBeenCalled()
    })

    it("returns cart_expired when there is no cart", async () => {
      fetchMock.mockRejectedValue(fetchError(404))
      expect(await startPaymentAction("pp_stripe_stripe")).toMatchObject({
        ok: false,
        code: "cart_expired",
      })
      expect(initiateMock).not.toHaveBeenCalled()
    })

    it("maps a provider failure", async () => {
      fetchMock.mockResolvedValue({ cart: { id: "cart_1" } })
      initiateMock.mockRejectedValue(
        fetchError(400, "Payment provider failed: hunter2 internal")
      )
      const result = await startPaymentAction("pp_stripe_stripe")
      expect(result).toMatchObject({ ok: false, code: "payment_unavailable" })
      expectNoLeak(result)
    })
  })

  describe("line actions", () => {
    it("updateLineAction returns ok", async () => {
      cartApi.updateLineItem.mockResolvedValue({ cart: {} })
      expect(await updateLineAction({ lineId: "li_1", quantity: 2 })).toEqual({ ok: true })
      expect(cartApi.updateLineItem).toHaveBeenCalledWith(
        "cart_1",
        "li_1",
        { quantity: 2 },
        {},
        {}
      )
    })

    it("updateLineAction maps a stock failure", async () => {
      cartApi.updateLineItem.mockRejectedValue(
        fetchError(400, "Variant does not have the required inventory hunter2")
      )
      const result = await updateLineAction({ lineId: "li_1", quantity: 99 })
      expect(result).toMatchObject({ ok: false, code: "insufficient_stock" })
      expectNoLeak(result)
    })

    it("removeLineAction returns ok", async () => {
      cartApi.deleteLineItem.mockResolvedValue({})
      expect(await removeLineAction("li_1")).toEqual({ ok: true })
      expect(cartApi.deleteLineItem).toHaveBeenCalledWith("cart_1", "li_1", {}, {})
    })

    it("removeLineAction maps a network failure", async () => {
      cartApi.deleteLineItem.mockRejectedValue(new TypeError("fetch failed"))
      expect(await removeLineAction("li_1")).toEqual({
        ok: false,
        code: "network",
        error: "We couldn't reach the store. Check your connection and try again.",
      })
    })

    it("logs only a fixed prefix and the status", async () => {
      cartApi.deleteLineItem.mockRejectedValue(fetchError(500))
      await removeLineAction("li_1")
      const logged = JSON.stringify(m(console.error).mock.calls)
      expect(logged).not.toContain("hunter2")
    })
  })

  describe("addLineAction", () => {
    beforeEach(() => {
      m(getRegion).mockResolvedValue({ id: "reg_1" })
      fetchMock.mockResolvedValue({ cart: { id: "cart_1", region_id: "reg_1" } })
    })

    it("adds the variant to the cookie cart and returns ok", async () => {
      cartApi.createLineItem.mockResolvedValue({ cart: {} })
      expect(
        await addLineAction({ variantId: "var_1", quantity: 2, countryCode: "us" })
      ).toEqual({ ok: true })
      expect(cartApi.createLineItem).toHaveBeenCalledWith(
        "cart_1",
        { variant_id: "var_1", quantity: 2 },
        {},
        {}
      )
    })

    it("maps a stock failure without leaking it", async () => {
      cartApi.createLineItem.mockRejectedValue(
        fetchError(400, "Variant var_1 does not have the required inventory hunter2")
      )
      const result = await addLineAction({
        variantId: "var_1",
        quantity: 9,
        countryCode: "us",
      })
      expect(result).toEqual({
        ok: false,
        code: "insufficient_stock",
        error: CHECKOUT_ERROR_MESSAGES.insufficient_stock,
      })
      expectNoLeak(result)
    })

    it("returns a result for a missing variant id", async () => {
      expect(
        await addLineAction({ variantId: "", quantity: 1, countryCode: "us" })
      ).toMatchObject({ ok: false, code: "unknown" })
      expect(cartApi.createLineItem).not.toHaveBeenCalled()
    })

    it("returns a result when the region is unknown", async () => {
      m(getRegion).mockResolvedValue(null)
      expect(
        await addLineAction({ variantId: "var_1", quantity: 1, countryCode: "zz" })
      ).toMatchObject({ ok: false, code: "unknown" })
    })
  })

  // Drawer, cart page and checkout summary all read the cart through the
  // `carts` cache tag, so every mutation must revalidate it.
  describe("revalidation after mutations", () => {
    const revalidated = () => m(revalidateTag).mock.calls.map((c) => c[0])

    beforeEach(() => {
      m(getCacheTag).mockImplementation(async (tag: string) => `${tag}-tag`)
    })

    it("updateLineAction revalidates carts and fulfillment", async () => {
      cartApi.updateLineItem.mockResolvedValue({ cart: {} })
      await updateLineAction({ lineId: "li_1", quantity: 2 })
      expect(revalidated()).toEqual(
        expect.arrayContaining(["carts-tag", "fulfillment-tag"])
      )
    })

    it("removeLineAction revalidates carts and fulfillment", async () => {
      cartApi.deleteLineItem.mockResolvedValue({})
      await removeLineAction("li_1")
      expect(revalidated()).toEqual(
        expect.arrayContaining(["carts-tag", "fulfillment-tag"])
      )
    })

    it("applyPromotionAction revalidates carts and fulfillment", async () => {
      fetchMock.mockResolvedValue(cartWith([]))
      cartApi.update.mockResolvedValue(cartWith(["NEW"]))
      expect(await applyPromotionAction("NEW")).toEqual({ ok: true })
      expect(revalidated()).toEqual(
        expect.arrayContaining(["carts-tag", "fulfillment-tag"])
      )
    })

    it("removePromotionAction revalidates carts and fulfillment", async () => {
      fetchMock.mockResolvedValue(cartWith(["A"]))
      cartApi.update.mockResolvedValue(cartWith([]))
      await removePromotionAction("A")
      expect(revalidated()).toEqual(
        expect.arrayContaining(["carts-tag", "fulfillment-tag"])
      )
    })

    it("setShippingMethodAction revalidates carts", async () => {
      cartApi.addShippingMethod.mockResolvedValue({ cart: {} })
      await setShippingMethodAction({ cartId: "cart_1", shippingMethodId: "so_1" })
      expect(revalidated()).toContain("carts-tag")
    })

    it("addLineAction revalidates carts and fulfillment", async () => {
      m(getRegion).mockResolvedValue({ id: "reg_1" })
      fetchMock.mockResolvedValue({ cart: { id: "cart_1", region_id: "reg_1" } })
      cartApi.createLineItem.mockResolvedValue({ cart: {} })
      await addLineAction({ variantId: "var_1", quantity: 1, countryCode: "us" })
      expect(revalidated()).toEqual(
        expect.arrayContaining(["carts-tag", "fulfillment-tag"])
      )
    })

    it("a failed mutation does not revalidate", async () => {
      cartApi.updateLineItem.mockRejectedValue(fetchError(400, "not enough stock"))
      await updateLineAction({ lineId: "li_1", quantity: 99 })
      expect(revalidateTag).not.toHaveBeenCalled()
    })
  })

  describe("setAddresses", () => {
    const form = () => {
      const data = new FormData()
      data.set("email", "a@example.com")
      data.set("same_as_billing", "on")
      data.set("shipping_address.first_name", "Ana")
      return data
    }

    it("returns the mapped fixed text, never the raw message", async () => {
      cartApi.update.mockRejectedValue(fetchError(500))
      const result = await setAddresses(null, form())
      expect(result).toBe(CHECKOUT_ERROR_MESSAGES.unknown)
      expectNoLeak(result)
      expectNoLeak(m(console.error).mock.calls)
      expect(redirectMock).not.toHaveBeenCalled()
    })

    it("awaits the cookie and returns cart_expired text without a cart", async () => {
      m(getCartId).mockResolvedValue(undefined)
      expect(await setAddresses(null, form())).toBe(
        CHECKOUT_ERROR_MESSAGES.cart_expired
      )
      expect(cartApi.update).not.toHaveBeenCalled()
    })

    it("redirects to the delivery step on success", async () => {
      cartApi.update.mockResolvedValue({ cart: { id: "cart_1" } })
      await expect(setAddresses(null, form())).rejects.toMatchObject({
        digest: expect.stringContaining("/checkout?step=delivery"),
      })
      expect(cartApi.update).toHaveBeenCalledWith(
        "cart_1",
        expect.objectContaining({ email: "a@example.com" }),
        {},
        {}
      )
    })
  })

  describe("completed carts", () => {
    beforeEach(() => {
      m(getRegion).mockResolvedValue({ id: "reg_1" })
    })

    it("retrieveCart asks for completed_at and treats a completed cart as none", async () => {
      fetchMock.mockResolvedValue({
        cart: { id: "cart_1", completed_at: "2026-11-30T10:00:00.000Z" },
      })
      expect(await retrieveCart()).toBeNull()
      expect(fetchMock).toHaveBeenCalledWith(
        "/store/carts/cart_1",
        expect.objectContaining({
          query: { fields: expect.stringMatching(/,\+completed_at$/) },
        })
      )
    })

    // Pins the exact default list: a plain entry appended to it would make
    // Medusa drop the default totals (every price shows 0).
    it("retrieveCart sends the additive default fields with +completed_at", async () => {
      fetchMock.mockResolvedValue({ cart: { id: "cart_1" } })
      await retrieveCart()
      expect(fetchMock.mock.calls[0][1].query.fields).toBe(
        "*items, *region, *items.product, *items.variant, *items.thumbnail, *items.metadata, +items.total, *promotions, +shipping_methods.name,+completed_at"
      )
    })

    it.each([
      ["id,region_id", "id,region_id,completed_at"],
      ["id,*payment_collection", "id,*payment_collection,completed_at"],
    ])("retrieveCart adds plain completed_at to the explicit list %j", async (given, sent) => {
      fetchMock.mockResolvedValue({ cart: { id: "cart_1" } })
      await retrieveCart(undefined, given)
      expect(fetchMock.mock.calls[0][1].query.fields).toBe(sent)
    })

    it("retrieveCart keeps the totals of the response", async () => {
      fetchMock.mockResolvedValue({
        cart: { id: "cart_1", completed_at: null, total: 89, subtotal: 89, currency_code: "usd" },
      })
      expect(await retrieveCart()).toMatchObject({
        total: 89,
        subtotal: 89,
        currency_code: "usd",
      })
    })

    it("retrieveCart returns an active cart unchanged", async () => {
      const cart = { id: "cart_1", completed_at: null, items: [] }
      fetchMock.mockResolvedValue({ cart })
      expect(await retrieveCart()).toBe(cart)
    })

    it("getOrSetCart replaces a completed cart and overwrites the cookie", async () => {
      fetchMock.mockResolvedValue({
        cart: { id: "cart_1", region_id: "reg_1", completed_at: "2026-11-30T10:00:00.000Z" },
      })
      cartApi.create.mockResolvedValue({ cart: { id: "cart_new", region_id: "reg_1" } })
      const cart = await getOrSetCart("us")
      expect(cart).toMatchObject({ id: "cart_new" })
      expect(cartApi.create).toHaveBeenCalledTimes(1)
      expect(m(setCartId)).toHaveBeenCalledWith("cart_new")
    })

    it("getOrSetCart keeps an active cart", async () => {
      fetchMock.mockResolvedValue({
        cart: { id: "cart_1", region_id: "reg_1", completed_at: null },
      })
      const cart = await getOrSetCart("us")
      expect(cart).toMatchObject({ id: "cart_1" })
      expect(cartApi.create).not.toHaveBeenCalled()
      expect(m(setCartId)).not.toHaveBeenCalled()
    })
  })
})
