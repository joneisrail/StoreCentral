import { MedusaError } from "@medusajs/framework/utils"

import {
  MANUAL_PAYMENT_NOT_ALLOWED_MESSAGE,
  isManualPaymentAllowed,
  manualPaymentSalesChannels,
} from "../../config/manual-payment"
import { guardManualPaymentSession } from "../../api/store/payment-collections/manual-payment-guard"

const MANUAL = "pp_system_default"
const STRIPE = "pp_stripe_stripe"

describe("manualPaymentSalesChannels", () => {
  it.each([
    ["unset", {}],
    ["empty", { MANUAL_PAYMENT_SALES_CHANNELS: "" }],
    ["blank", { MANUAL_PAYMENT_SALES_CHANNELS: "  , ,  " }],
  ])("falls back to the POS channel when %s", (_label, env) => {
    expect(manualPaymentSalesChannels(env)).toEqual(["Point of Sale"])
  })

  it("splits and trims the env list", () => {
    expect(
      manualPaymentSalesChannels({ MANUAL_PAYMENT_SALES_CHANNELS: " sc_1 , Kiosk ," })
    ).toEqual(["sc_1", "Kiosk"])
  })
})

describe("isManualPaymentAllowed", () => {
  it("allows the POS channel by default, ignoring case", () => {
    expect(
      isManualPaymentAllowed(
        { providerId: MANUAL, channelId: "sc_pos", channelName: "point of SALE" },
        {}
      )
    ).toBe(true)
  })

  it("rejects the storefront channel by default", () => {
    expect(
      isManualPaymentAllowed(
        { providerId: MANUAL, channelId: "sc_web", channelName: "Default Sales Channel" },
        {}
      )
    ).toBe(false)
  })

  it("uses an env override by name, ignoring case", () => {
    const env = { MANUAL_PAYMENT_SALES_CHANNELS: "kiosk" }
    expect(
      isManualPaymentAllowed({ providerId: MANUAL, channelId: "sc_k", channelName: "Kiosk" }, env)
    ).toBe(true)
    expect(
      isManualPaymentAllowed(
        { providerId: MANUAL, channelId: "sc_pos", channelName: "Point of Sale" },
        env
      )
    ).toBe(false)
  })

  it("uses an env override by id", () => {
    const env = { MANUAL_PAYMENT_SALES_CHANNELS: "Other, sc_01ABC" }
    expect(
      isManualPaymentAllowed({ providerId: MANUAL, channelId: "sc_01ABC", channelName: null }, env)
    ).toBe(true)
    expect(
      isManualPaymentAllowed({ providerId: MANUAL, channelId: "sc_01XYZ", channelName: null }, env)
    ).toBe(false)
  })

  it("rejects manual payment when the cart was not resolved", () => {
    expect(isManualPaymentAllowed({ providerId: MANUAL }, {})).toBe(false)
    expect(
      isManualPaymentAllowed({ providerId: MANUAL, channelId: null, channelName: " " }, {})
    ).toBe(false)
  })

  it("never restricts other providers", () => {
    expect(isManualPaymentAllowed({ providerId: STRIPE }, {})).toBe(true)
    expect(
      isManualPaymentAllowed({ providerId: STRIPE, channelId: "sc_web", channelName: "Web" }, {})
    ).toBe(true)
  })

  it("falls back to the POS channel when the env value is blank", () => {
    expect(
      isManualPaymentAllowed(
        { providerId: MANUAL, channelId: "sc_pos", channelName: "Point of Sale" },
        { MANUAL_PAYMENT_SALES_CHANNELS: "   " }
      )
    ).toBe(true)
  })
})

describe("guardManualPaymentSession", () => {
  const ORIGINAL = process.env.MANUAL_PAYMENT_SALES_CHANNELS

  afterEach(() => {
    if (ORIGINAL === undefined) {
      delete process.env.MANUAL_PAYMENT_SALES_CHANNELS
    } else {
      process.env.MANUAL_PAYMENT_SALES_CHANNELS = ORIGINAL
    }
  })

  function request(providerId: string, graph: jest.Mock) {
    return {
      body: { provider_id: providerId },
      params: { id: "pay_col_1" },
      scope: { resolve: () => ({ graph }) },
    } as any
  }

  function cartIn(channelId: string, name: string) {
    return jest.fn().mockResolvedValue({
      data: [{ id: "pay_col_1", cart: { id: "cart_1", sales_channel_id: channelId, sales_channel: { name } } }],
    })
  }

  beforeEach(() => {
    delete process.env.MANUAL_PAYMENT_SALES_CHANNELS
  })

  it("passes Stripe through without a lookup", async () => {
    const graph = jest.fn()
    const next = jest.fn()
    await guardManualPaymentSession(request(STRIPE, graph), {} as any, next)
    expect(next).toHaveBeenCalledTimes(1)
    expect(graph).not.toHaveBeenCalled()
  })

  it("looks the cart up through the payment collection and allows the POS channel", async () => {
    const graph = cartIn("sc_pos", "Point of Sale")
    const next = jest.fn()
    await guardManualPaymentSession(request(MANUAL, graph), {} as any, next)
    expect(next).toHaveBeenCalledTimes(1)
    expect(graph).toHaveBeenCalledWith(
      expect.objectContaining({
        entity: "payment_collection",
        filters: { id: "pay_col_1" },
        fields: expect.arrayContaining(["cart.sales_channel_id", "cart.sales_channel.name"]),
      })
    )
  })

  it("rejects the storefront channel with NOT_ALLOWED", async () => {
    const next = jest.fn()
    const call = guardManualPaymentSession(
      request(MANUAL, cartIn("sc_web", "Default Sales Channel")),
      {} as any,
      next
    )
    await expect(call).rejects.toMatchObject({
      type: MedusaError.Types.NOT_ALLOWED,
      message: MANUAL_PAYMENT_NOT_ALLOWED_MESSAGE,
    })
    expect(next).not.toHaveBeenCalled()
  })

  it.each([
    ["no cart is linked", jest.fn().mockResolvedValue({ data: [{ id: "pay_col_1", cart: null }] })],
    ["the collection is missing", jest.fn().mockResolvedValue({ data: [] })],
    ["the lookup fails", jest.fn().mockRejectedValue(new Error("db down"))],
  ])("rejects manual payment when %s", async (_label, graph) => {
    const next = jest.fn()
    await expect(
      guardManualPaymentSession(request(MANUAL, graph), {} as any, next)
    ).rejects.toMatchObject({ type: MedusaError.Types.NOT_ALLOWED })
    expect(next).not.toHaveBeenCalled()
  })

  it("reads the env allow-list at request time", async () => {
    process.env.MANUAL_PAYMENT_SALES_CHANNELS = "Default Sales Channel"
    const next = jest.fn()
    await guardManualPaymentSession(
      request(MANUAL, cartIn("sc_web", "Default Sales Channel")),
      {} as any,
      next
    )
    expect(next).toHaveBeenCalledTimes(1)
  })
})
