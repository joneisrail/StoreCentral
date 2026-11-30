import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@lib/config", () => ({
  sdk: { client: { fetch: vi.fn() } },
}))
vi.mock("@lib/data/checkout-actions", () => ({
  placeOrderAction: vi.fn(),
}))
vi.mock("@lib/data/cookies", () => ({
  getAuthHeaders: vi.fn(async () => ({})),
  setCartId: vi.fn(),
}))
vi.mock("next/navigation", () => ({
  unstable_rethrow: vi.fn((error: unknown) => {
    const digest = (error as { digest?: unknown } | null)?.digest
    if (typeof digest === "string" && digest.startsWith("NEXT_REDIRECT")) {
      throw error
    }
  }),
}))

import { sdk } from "@lib/config"
import { placeOrderAction } from "@lib/data/checkout-actions"
import { setCartId } from "@lib/data/cookies"
import { decideReturn, paymentStepPath } from "@lib/util/payment-return"
import { NextRequest } from "next/server"
import { GET } from "./route"

type Mock = ReturnType<typeof vi.fn>
const fetchMock = sdk.client.fetch as unknown as Mock
const placeMock = placeOrderAction as unknown as Mock

const ORIGIN = "http://shop.test"
const SECRET = "pi_1_secret_abc"

const request = (status: string | null) => {
  const params = new URLSearchParams({
    cart_id: "cart_1",
    payment_intent: "pi_1",
    payment_intent_client_secret: SECRET,
  })
  if (status !== null) {
    params.set("redirect_status", status)
  }
  return new NextRequest(`${ORIGIN}/api/payment-return?${params}`)
}

const location = (res: Response) => res.headers.get("location") ?? ""

describe("decideReturn", () => {
  it.each([
    ["succeeded", "complete"],
    ["processing", "processing"],
    ["failed", "failed"],
    ["requires_payment_method", "failed"],
    ["", "failed"],
    [null, "failed"],
  ])("maps %j to %s", (status, decision) => {
    expect(decideReturn(status)).toBe(decision)
  })

  it("builds a payment-step path with only the status", () => {
    expect(paymentStepPath("processing")).toBe(
      "/checkout?step=payment&redirect_status=processing"
    )
  })
})

describe("GET /api/payment-return", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    fetchMock.mockResolvedValue({
      cart: {
        payment_collection: {
          payment_sessions: [{ data: { id: "pi_1", client_secret: SECRET } }],
        },
      },
    })
  })

  it("completes the verified cart only when the payment succeeded", async () => {
    placeMock.mockImplementation(async () => {
      throw Object.assign(new Error("NEXT_REDIRECT"), {
        digest: "NEXT_REDIRECT;replace;/order/order_1/confirmed;307;",
      })
    })
    await expect(GET(request("succeeded"))).rejects.toMatchObject({
      digest: expect.stringContaining("/order/order_1/confirmed"),
    })
    expect(setCartId).toHaveBeenCalledWith("cart_1")
    expect(placeMock).toHaveBeenCalledWith("cart_1")
  })

  it("sends a succeeded return that placed no order to the cart error", async () => {
    placeMock.mockResolvedValue({ ok: false, code: "order_failed", error: "x" })
    const res = await GET(request("succeeded"))
    expect(location(res)).toBe(`${ORIGIN}/cart?error=order_failed`)
  })

  it("returns a processing payment to the payment step without completing", async () => {
    const res = await GET(request("processing"))
    expect(placeMock).not.toHaveBeenCalled()
    expect(location(res)).toBe(
      `${ORIGIN}/checkout?step=payment&redirect_status=processing`
    )
  })

  it.each(["failed", "requires_payment_method", null])(
    "returns %j to the payment step as failed without completing",
    async (status) => {
      const res = await GET(request(status))
      expect(placeMock).not.toHaveBeenCalled()
      expect(location(res)).toBe(
        `${ORIGIN}/checkout?step=payment&redirect_status=failed`
      )
    }
  )

  it("never forwards the client secret or the intent id", async () => {
    for (const status of ["failed", "processing"]) {
      const target = location(await GET(request(status)))
      expect(target).not.toContain("secret")
      expect(target).not.toContain("pi_1")
    }
  })

  it("rejects a client secret that does not match the session", async () => {
    fetchMock.mockResolvedValue({
      cart: {
        payment_collection: {
          payment_sessions: [{ data: { id: "pi_1", client_secret: "other" } }],
        },
      },
    })
    const res = await GET(request("succeeded"))
    expect(location(res)).toBe(`${ORIGIN}/cart?error=payment_failed`)
    expect(setCartId).not.toHaveBeenCalled()
    expect(placeMock).not.toHaveBeenCalled()
  })
})
